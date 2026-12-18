import { prisma } from "../config/database";
import { Prisma } from "../generated/prisma/client";

export class EventFinanceError extends Error {
  constructor(message: string, public statusCode: number) {
    super(message);
    this.name = "EventFinanceError";
  }
}

export async function withFinanceTransaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      return await prisma.$transaction(operation, { isolationLevel: "Serializable" });
    } catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error
        ? error.code : undefined;
      const conflict = code === "P2034" || (
        error instanceof Error && error.name === "DriverAdapterError" &&
        error.message === "TransactionWriteConflict"
      );
      if (!conflict) throw error;
      if (attempt === 5) break;
      await new Promise(resolve => setTimeout(resolve, attempt * 50));
    }
  }
  throw new EventFinanceError("Concurrent financial change. Please retry", 409);
}

export async function getOwnedFinanceEvent(
  tx: Prisma.TransactionClient,
  eventId: string,
  ownerId: string
) {
  const event = await tx.event.findFirst({
    where: { id: eventId, ownerId },
    select: { id: true, status: true, currency: true, plannedBudget: true }
  });
  if (!event) throw new EventFinanceError("Event not found", 404);
  return event;
}

export function money(value: Prisma.Decimal | string | number = 0): Prisma.Decimal {
  return new Prisma.Decimal(value);
}

type PaymentLedger = {
  amount: Prisma.Decimal;
  adjustments: Array<{ amountDelta: Prisma.Decimal }>;
  refunds: Array<{ amount: Prisma.Decimal; status: string }>;
};

export function calculateManualPaymentBalance(payment: PaymentLedger) {
  let adjustedAmount = money(payment.amount);
  let succeededRefunds = money();
  let pendingRefunds = money();

  for (const adjustment of payment.adjustments) {
    adjustedAmount = adjustedAmount.plus(adjustment.amountDelta);
  }
  for (const refund of payment.refunds) {
    if (refund.status === "SUCCEEDED") succeededRefunds = succeededRefunds.plus(refund.amount);
    if (refund.status === "PENDING") pendingRefunds = pendingRefunds.plus(refund.amount);
  }
  const paid = adjustedAmount.minus(succeededRefunds);
  return { adjustedAmount, succeededRefunds, pendingRefunds, paid };
}
