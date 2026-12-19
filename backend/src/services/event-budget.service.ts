import type { Prisma } from "../generated/prisma/client";
import type { UpdateEventBudgetInput } from "../validators/event-budget.validator";
import {
  calculateManualPaymentBalance,
  EventFinanceError,
  getOwnedFinanceEvent,
  money,
  withFinanceTransaction
} from "./event-finance.service";

export async function calculateBudget(
  tx: Prisma.TransactionClient,
  eventId: string,
  ownerId: string
) {
  const event = await getOwnedFinanceEvent(tx, eventId, ownerId);
  const selected = await tx.eventSelection.aggregate({
    where: { eventId, status: "SELECTED", supersededAt: null, bookingId: null },
    _sum: { estimatedPrice: true }
  });
  const bookings = await tx.booking.findMany({
    where: { eventId },
    select: {
      status: true, totalPrice: true, currency: true,
      cancellations: {
        where: { status: "COMPLETED" },
        select: { finalCancellationFee: true }
      },
      payments: {
        where: { status: "SUCCEEDED" },
        select: { amount: true, currency: true }
      }
    }
  });
  const expenses = await tx.expense.findMany({
    where: { eventId },
    select: {
      status: true, amount: true, currency: true, incurredAt: true,
      payments: {
        select: {
          amount: true,
          adjustments: { select: { amountDelta: true } },
          refunds: { select: { amount: true, status: true } }
        }
      }
    }
  });

  const unsubmittedEstimatedCost = money(selected._sum.estimatedPrice ?? 0);
  let committedBookingCost = money();
  let completedBookingCost = money();
  let cancellationFees = money();
  let activeManualExpenseCost = money();
  let incurredManualExpenseCost = money();
  let plannedManualExpenseCost = money();
  let manualPaid = money();
  let pendingManualRefunds = money();
  let onlinePaid = money();

  for (const booking of bookings) {
    if (booking.currency !== event.currency) {
      throw new EventFinanceError("Booking currency mismatch requires reconciliation", 409);
    }
    if (booking.status === "PENDING" || booking.status === "CONFIRMED" ||
        booking.status === "CANCELLATION_REQUESTED") {
      committedBookingCost = committedBookingCost.plus(booking.totalPrice);
    }
    if (booking.status === "COMPLETED") {
      completedBookingCost = completedBookingCost.plus(booking.totalPrice);
    }
    if (booking.status === "CANCELLED") {
      if (booking.cancellations.length > 1) {
        throw new EventFinanceError("Multiple completed cancellations require reconciliation", 409);
      }
      cancellationFees = cancellationFees.plus(booking.cancellations[0]?.finalCancellationFee ?? 0);
    }
    for (const payment of booking.payments) {
      if (payment.currency !== event.currency) {
        throw new EventFinanceError("Payment currency mismatch requires reconciliation", 409);
      }
      onlinePaid = onlinePaid.plus(payment.amount);
    }
  }

  for (const expense of expenses) {
    if (expense.currency !== event.currency) {
      throw new EventFinanceError("Expense currency mismatch requires reconciliation", 409);
    }
    if (expense.status === "ACTIVE") {
      activeManualExpenseCost = activeManualExpenseCost.plus(expense.amount);
      if (expense.incurredAt) {
        incurredManualExpenseCost = incurredManualExpenseCost.plus(expense.amount);
      } else {
        plannedManualExpenseCost = plannedManualExpenseCost.plus(expense.amount);
      }
    }
    for (const payment of expense.payments) {
      const balance = calculateManualPaymentBalance(payment);
      manualPaid = manualPaid.plus(balance.paid);
      pendingManualRefunds = pendingManualRefunds.plus(balance.pendingRefunds);
    }
  }

  const actualRecordedCost = completedBookingCost.plus(cancellationFees).plus(incurredManualExpenseCost);
  const forecastCost = committedBookingCost.plus(completedBookingCost)
    .plus(cancellationFees).plus(activeManualExpenseCost).plus(unsubmittedEstimatedCost);
  const remainingBudget = event.plannedBudget?.minus(forecastCost) ?? null;

  return {
    eventId: event.id,
    currency: event.currency,
    plannedBudget: event.plannedBudget?.toFixed(2) ?? null,
    unsubmittedEstimatedCost: unsubmittedEstimatedCost.toFixed(2),
    committedBookingCost: committedBookingCost.toFixed(2),
    completedBookingCost: completedBookingCost.toFixed(2),
    cancellationFees: cancellationFees.toFixed(2),
    activeManualExpenseCost: activeManualExpenseCost.toFixed(2),
    incurredManualExpenseCost: incurredManualExpenseCost.toFixed(2),
    plannedManualExpenseCost: plannedManualExpenseCost.toFixed(2),
    actualRecordedCost: actualRecordedCost.toFixed(2),
    forecastCost: forecastCost.toFixed(2),
    remainingBudget: remainingBudget?.toFixed(2) ?? null,
    overBudget: remainingBudget === null ? null : remainingBudget.lt(0),
    manualPaid: manualPaid.toFixed(2),
    pendingManualRefunds: pendingManualRefunds.toFixed(2),
    onlinePaid: onlinePaid.toFixed(2),
    totalPaid: manualPaid.plus(onlinePaid).toFixed(2)
  };
}

export async function getEventBudget(eventId: string, ownerId: string) {
  return withFinanceTransaction(tx => calculateBudget(tx, eventId, ownerId));
}

export async function updateEventBudget(
  eventId: string,
  ownerId: string,
  input: UpdateEventBudgetInput
) {
  return withFinanceTransaction(async tx => {
    const event = await getOwnedFinanceEvent(tx, eventId, ownerId);
    if (event.status === "COMPLETED" || event.status === "CANCELLED") {
      throw new EventFinanceError("Planned budget cannot be changed for a completed or cancelled event", 409);
    }
    await tx.event.update({
      where: { id: eventId },
      data: { plannedBudget: input.plannedBudget }
    });
    return calculateBudget(tx, eventId, ownerId);
  });
}
