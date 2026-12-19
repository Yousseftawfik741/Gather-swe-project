import type { Prisma } from "../generated/prisma/client";
import type {
  CreateExpenseInput,
  UpdateExpenseInput,
  VoidExpenseInput
} from "../validators/event-expense.validator";
import {
  calculateManualPaymentBalance,
  EventFinanceError,
  getOwnedFinanceEvent,
  money,
  withFinanceTransaction
} from "./event-finance.service";

const expenseInclude = {
  payments: {
    select: {
      amount: true,
      adjustments: { select: { amountDelta: true } },
      refunds: { select: { amount: true, status: true } }
    }
  }
} satisfies Prisma.ExpenseInclude;

type ExpenseRecord = Prisma.ExpenseGetPayload<{ include: typeof expenseInclude }>;

function getExpenseBalances(expense: ExpenseRecord) {
  let paid = money();
  let pendingRefunds = money();

  for (const payment of expense.payments) {
    const balance = calculateManualPaymentBalance(payment);
    if (balance.paid.lt(0) || balance.pendingRefunds.gt(balance.paid)) {
      throw new EventFinanceError("Expense payment history requires reconciliation", 409);
    }
    paid = paid.plus(balance.paid);
    pendingRefunds = pendingRefunds.plus(balance.pendingRefunds);
  }

  return { paid, pendingRefunds };
}

function serializeExpense(expense: ExpenseRecord) {
  const { payments, ...record } = expense;
  const { paid, pendingRefunds } = getExpenseBalances(expense);

  return {
    ...record,
    amount: record.amount.toFixed(2),
    paid: paid.toFixed(2),
    pendingRefunds: pendingRefunds.toFixed(2),
    outstandingAmount: record.status === "ACTIVE"
      ? record.amount.minus(paid).toFixed(2) : "0.00",
    paymentCount: payments.length
  };
}

async function findOwnedExpense(
  tx: Prisma.TransactionClient,
  eventId: string,
  expenseId: string,
  ownerId: string
) {
  const event = await getOwnedFinanceEvent(tx, eventId, ownerId);
  const expense = await tx.expense.findFirst({
    where: { id: expenseId, eventId },
    include: expenseInclude
  });
  if (!expense) throw new EventFinanceError("Expense not found", 404);
  if (expense.currency !== event.currency) {
    throw new EventFinanceError("Expense currency mismatch requires reconciliation", 409);
  }
  return expense;
}

export async function listEventExpenses(eventId: string, ownerId: string) {
  return withFinanceTransaction(async tx => {
    const event = await getOwnedFinanceEvent(tx, eventId, ownerId);
    const expenses = await tx.expense.findMany({
      where: { eventId },
      include: expenseInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }]
    });
    return expenses.map(expense => {
      if (expense.currency !== event.currency) {
        throw new EventFinanceError("Expense currency mismatch requires reconciliation", 409);
      }
      return serializeExpense(expense);
    });
  });
}

export async function getEventExpense(eventId: string, expenseId: string, ownerId: string) {
  return withFinanceTransaction(async tx =>
    serializeExpense(await findOwnedExpense(tx, eventId, expenseId, ownerId))
  );
}

export async function createEventExpense(eventId: string, ownerId: string, input: CreateExpenseInput) {
  return withFinanceTransaction(async tx => {
    const event = await getOwnedFinanceEvent(tx, eventId, ownerId);
    const expense = await tx.expense.create({
      data: {
        eventId,
        createdById: ownerId,
        currency: event.currency,
        category: input.category,
        description: input.description,
        amount: money(input.amount),
        incurredAt: input.incurredAt ? new Date(input.incurredAt) : null
      },
      include: expenseInclude
    });
    return serializeExpense(expense);
  });
}

export async function updateEventExpense(
  eventId: string,
  expenseId: string,
  ownerId: string,
  input: UpdateExpenseInput
) {
  return withFinanceTransaction(async tx => {
    const expense = await findOwnedExpense(tx, eventId, expenseId, ownerId);
    if (expense.status !== "ACTIVE") {
      throw new EventFinanceError("Voided expenses cannot be changed", 409);
    }
    const { paid } = getExpenseBalances(expense);
    if (input.amount !== undefined && money(input.amount).lt(paid)) {
      throw new EventFinanceError("Expense amount cannot be less than effective payments", 409);
    }

    const updated = await tx.expense.update({
      where: { id: expense.id },
      data: {
        ...(input.category === undefined ? {} : { category: input.category }),
        ...(input.description === undefined ? {} : { description: input.description }),
        ...(input.amount === undefined ? {} : { amount: money(input.amount) }),
        ...(input.incurredAt === undefined ? {} : {
          incurredAt: input.incurredAt === null ? null : new Date(input.incurredAt)
        })
      },
      include: expenseInclude
    });
    return serializeExpense(updated);
  });
}

export async function voidEventExpense(
  eventId: string,
  expenseId: string,
  ownerId: string,
  input: VoidExpenseInput
) {
  return withFinanceTransaction(async tx => {
    const expense = await findOwnedExpense(tx, eventId, expenseId, ownerId);
    if (expense.status === "VOIDED") {
      if (expense.voidReason === input.reason) return serializeExpense(expense);
      throw new EventFinanceError("Expense has already been voided with a different reason", 409);
    }
    const { paid, pendingRefunds } = getExpenseBalances(expense);
    if (!paid.eq(0) || !pendingRefunds.eq(0)) {
      throw new EventFinanceError("Resolve payments and pending refunds before voiding the expense", 409);
    }
    const voided = await tx.expense.update({
      where: { id: expense.id },
      data: {
        status: "VOIDED",
        voidedAt: new Date(),
        voidedById: ownerId,
        voidReason: input.reason
      },
      include: expenseInclude
    });
    return serializeExpense(voided);
  });
}
