import type { Prisma } from "../generated/prisma/client";
import type {
  CreateExpensePaymentInput,
  CreateExpenseRefundInput,
  FinalizeExpenseRefundInput,
  CreateExpenseAdjustmentInput
} from "../validators/expense-payment.validator";
import {
  calculateManualPaymentBalance,
  EventFinanceError,
  getOwnedFinanceEvent,
  money,
  withFinanceTransaction
} from "./event-finance.service";

const paymentInclude = {
  refunds: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
  adjustments: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] }
} satisfies Prisma.ExpensePaymentInclude;

type Payment = Prisma.ExpensePaymentGetPayload<{ include: typeof paymentInclude }>;
type Refund = Payment["refunds"][number];
type Adjustment = Payment["adjustments"][number];

async function withLedgerTransaction<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await withFinanceTransaction(operation);
    } catch (error) {
      if (!(error && typeof error === "object" && "code" in error && error.code === "P2002")) throw error;
    }
  }
  throw new EventFinanceError("Concurrent financial change. Please retry", 409);
}

async function loadLedger(tx: Prisma.TransactionClient, eventId: string, expenseId: string, ownerId: string) {
  const event = await getOwnedFinanceEvent(tx, eventId, ownerId);
  const expense = await tx.expense.findFirst({ where: { id: expenseId, eventId } });
  if (!expense) throw new EventFinanceError("Expense not found", 404);
  if (expense.currency !== event.currency) {
    throw new EventFinanceError("Expense currency mismatch requires reconciliation", 409);
  }
  const payments = await tx.expensePayment.findMany({
    where: { expenseId },
    include: paymentInclude,
    orderBy: [{ paidAt: "asc" }, { id: "asc" }]
  });
  let totalPaid = money();
  let pendingRefunds = money();
  for (const payment of payments) {
    const balance = calculateManualPaymentBalance(payment);
    if (balance.paid.lt(0) || balance.pendingRefunds.gt(balance.paid)) {
      throw new EventFinanceError("Payment history requires reconciliation", 409);
    }
    totalPaid = totalPaid.plus(balance.paid);
    pendingRefunds = pendingRefunds.plus(balance.pendingRefunds);
  }
  if (totalPaid.gt(expense.amount) || (expense.status === "VOIDED" && (!totalPaid.eq(0) || !pendingRefunds.eq(0)))) {
    throw new EventFinanceError("Expense history requires reconciliation", 409);
  }
  return { expense, payments, totalPaid, pendingRefunds };
}

type Ledger = Awaited<ReturnType<typeof loadLedger>>;

function requireActive(ledger: Ledger) {
  if (ledger.expense.status !== "ACTIVE") throw new EventFinanceError("Voided expenses cannot be changed", 409);
}

function findPayment(ledger: Ledger, paymentId: string) {
  const payment = ledger.payments.find(item => item.id === paymentId);
  if (!payment) throw new EventFinanceError("Expense payment not found", 404);
  return payment;
}

function keyConflict(): never {
  throw new EventFinanceError("Idempotency key already used with different data", 409);
}

function serializeRefund(refund: Refund) {
  return { ...refund, amount: refund.amount.toFixed(2) };
}

function serializeAdjustment(adjustment: Adjustment) {
  return { ...adjustment, amountDelta: adjustment.amountDelta.toFixed(2) };
}

function serializePayment(payment: Payment, currency: string) {
  const balance = calculateManualPaymentBalance(payment);
  return {
    ...payment,
    currency,
    amount: payment.amount.toFixed(2),
    adjustedAmount: balance.adjustedAmount.toFixed(2),
    paid: balance.paid.toFixed(2),
    succeededRefunds: balance.succeededRefunds.toFixed(2),
    pendingRefunds: balance.pendingRefunds.toFixed(2),
    refundableAmount: balance.paid.minus(balance.pendingRefunds).toFixed(2),
    refunds: payment.refunds.map(serializeRefund),
    adjustments: payment.adjustments.map(serializeAdjustment)
  };
}

export async function listExpensePayments(eventId: string, expenseId: string, ownerId: string) {
  return withLedgerTransaction(async tx => {
    const ledger = await loadLedger(tx, eventId, expenseId, ownerId);
    return {
      expenseId,
      currency: ledger.expense.currency,
      expenseAmount: ledger.expense.amount.toFixed(2),
      status: ledger.expense.status,
      paid: ledger.totalPaid.toFixed(2),
      pendingRefunds: ledger.pendingRefunds.toFixed(2),
      outstandingAmount: ledger.expense.status === "ACTIVE" ? ledger.expense.amount.minus(ledger.totalPaid).toFixed(2) : "0.00",
      payments: ledger.payments.map(payment => serializePayment(payment, ledger.expense.currency))
    };
  });
}

export async function recordExpensePayment(eventId: string, expenseId: string, ownerId: string, input: CreateExpensePaymentInput) {
  return withLedgerTransaction(async tx => {
    const ledger = await loadLedger(tx, eventId, expenseId, ownerId);
    const amount = money(input.amount);
    const paidAt = new Date(input.paidAt);
    const existing = ledger.payments.find(payment => payment.idempotencyKey === input.idempotencyKey);
    if (existing) {
      if (!existing.amount.eq(amount) || existing.paidAt.getTime() !== paidAt.getTime()) keyConflict();
      return { created: false, data: serializePayment(existing, ledger.expense.currency) };
    }
    requireActive(ledger);
    if (ledger.totalPaid.plus(amount).gt(ledger.expense.amount)) {
      throw new EventFinanceError("Payment exceeds outstanding expense amount", 409);
    }
    const payment = await tx.expensePayment.create({
      data: { expenseId, recordedById: ownerId, amount, paidAt, idempotencyKey: input.idempotencyKey },
      include: paymentInclude
    });
    return { created: true, data: serializePayment(payment, ledger.expense.currency) };
  });
}

export async function recordExpenseRefund(eventId: string, expenseId: string, paymentId: string, ownerId: string, input: CreateExpenseRefundInput) {
  return withLedgerTransaction(async tx => {
    const ledger = await loadLedger(tx, eventId, expenseId, ownerId);
    const payment = findPayment(ledger, paymentId);
    const amount = money(input.amount);
    const existing = payment.refunds.find(refund => refund.idempotencyKey === input.idempotencyKey);
    if (existing) {
      if (!existing.amount.eq(amount) || existing.reason !== input.reason) keyConflict();
      return { created: false, data: serializeRefund(existing) };
    }
    requireActive(ledger);
    const balance = calculateManualPaymentBalance(payment);
    if (amount.gt(balance.paid.minus(balance.pendingRefunds))) {
      throw new EventFinanceError("Refund exceeds available payment balance", 409);
    }
    const refund = await tx.expenseRefund.create({
      data: {
        expensePaymentId: payment.id, recordedById: ownerId, amount,
        reason: input.reason, idempotencyKey: input.idempotencyKey, status: "PENDING"
      }
    });
    return { created: true, data: serializeRefund(refund) };
  });
}

export async function finalizeExpenseRefund(eventId: string, expenseId: string, paymentId: string, refundId: string, ownerId: string, input: FinalizeExpenseRefundInput) {
  return withLedgerTransaction(async tx => {
    const ledger = await loadLedger(tx, eventId, expenseId, ownerId);
    const payment = findPayment(ledger, paymentId);
    const refund = payment.refunds.find(item => item.id === refundId);
    if (!refund) throw new EventFinanceError("Expense refund not found", 404);
    const refundedAt = input.status === "SUCCEEDED" ? new Date(input.refundedAt) : null;
    if (refund.status !== "PENDING") {
      if (refund.status === input.status && (refund.refundedAt?.getTime() ?? null) === (refundedAt?.getTime() ?? null)) {
        return serializeRefund(refund);
      }
      throw new EventFinanceError("Finalized refunds cannot be changed", 409);
    }
    requireActive(ledger);
    if (refundedAt && refundedAt.getTime() < payment.paidAt.getTime()) {
      throw new EventFinanceError("Refund cannot precede payment", 409);
    }
    const updated = await tx.expenseRefund.update({
      where: { id: refund.id },
      data: { status: input.status, refundedAt }
    });
    return serializeRefund(updated);
  });
}

export async function recordExpenseAdjustment(eventId: string, expenseId: string, paymentId: string, ownerId: string, input: CreateExpenseAdjustmentInput) {
  return withLedgerTransaction(async tx => {
    const ledger = await loadLedger(tx, eventId, expenseId, ownerId);
    const payment = findPayment(ledger, paymentId);
    const delta = money(input.amountDelta);
    const existing = payment.adjustments.find(adjustment => adjustment.idempotencyKey === input.idempotencyKey);
    if (existing) {
      if (!existing.amountDelta.eq(delta) || existing.reason !== input.reason) keyConflict();
      return { created: false, data: serializeAdjustment(existing) };
    }
    requireActive(ledger);
    const balance = calculateManualPaymentBalance(payment);
    if (balance.paid.plus(delta).lt(balance.pendingRefunds)) {
      throw new EventFinanceError("Adjustment would invalidate settled or pending refunds", 409);
    }
    if (ledger.totalPaid.plus(delta).gt(ledger.expense.amount)) {
      throw new EventFinanceError("Adjustment exceeds expense amount", 409);
    }
    const adjustment = await tx.expensePaymentAdjustment.create({
      data: { expensePaymentId: payment.id, recordedById: ownerId, amountDelta: delta, reason: input.reason, idempotencyKey: input.idempotencyKey }
    });
    return { created: true, data: serializeAdjustment(adjustment) };
  });
}
