import { randomUUID } from "node:crypto";
import { prisma } from "../config/database";
import { Prisma } from "../generated/prisma/client";
import {
  createPaymobIntention,
  PaymobServiceError
} from "./paymob.service";

export class PaymentServiceError extends Error {
  constructor(message: string, public statusCode: number) {
    super(message);
    this.name = "PaymentServiceError";
  }
}

type PaymentType = "FULL" | "DEPOSIT";

interface InitiatePaymentInput {
  customerId: string;
  bookingId: string;
  type: PaymentType;
  phoneNumber: string;
}

function normalizePhoneNumber(phoneNumber: string): string {
  const normalized = phoneNumber.trim().replace(/[\s()-]/g, "");

  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
    throw new PaymentServiceError(
      "Enter a valid international phone number in E.164 format.",
      400
    );
  }

  return normalized;
}

function toMinorUnits(amount: string): bigint {
  if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
    throw new PaymentServiceError("Invalid booking payment amount.", 409);
  }

  const [whole, fraction = ""] = amount.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

function fromMinorUnits(amount: bigint): string {
  return `${amount / 100n}.${String(amount % 100n).padStart(2, "0")}`;
}

function isConflict(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2034" || error.code === "P2002");
}

async function getCustomer(customerId: string, tx: Prisma.TransactionClient) {
  const user = await tx.user.findUnique({
    where: { id: customerId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      isActive: true,
      role: true
    }
  });

  if (!user || !user.isActive) {
    throw new PaymentServiceError("Customer account is unavailable.", 401);
  }

  if (user.role !== "CUSTOMER") {
    throw new PaymentServiceError("Customer access required.", 403);
  }

  return user;
}

async function getOwnedBooking(
  customerId: string,
  bookingId: string,
  tx: Prisma.TransactionClient
) {
  const booking = await tx.booking.findFirst({
    where: {
      id: bookingId,
      event: { is: { ownerId: customerId } }
    },
    select: {
      id: true,
      status: true,
      totalPrice: true,
      currency: true,
      payments: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: {
          id: true,
          type: true,
          status: true,
          amount: true,
          currency: true,
          createdAt: true,
          paidAt: true,
          failureReason: true
        }
      }
    }
  });

  if (!booking) {
    throw new PaymentServiceError("Booking not found.", 404);
  }

  return booking;
}

type OwnedBooking = Awaited<ReturnType<typeof getOwnedBooking>>;

function summarizePaymentAmounts(booking: OwnedBooking) {
  const total = toMinorUnits(booking.totalPrice.toFixed(2));

  if (total <= 0n) {
    throw new PaymentServiceError("Invalid booking payment amount.", 409);
  }

  let paid = 0n;
  let pending = 0n;

  for (const payment of booking.payments) {
    if (payment.status !== "SUCCEEDED" && payment.status !== "PENDING") {
      continue;
    }

    const amount = toMinorUnits(payment.amount.toFixed(2));

    if (payment.currency !== booking.currency || amount <= 0n) {
      throw new PaymentServiceError("Payment history requires reconciliation.", 409);
    }

    if (payment.status === "SUCCEEDED") {
      paid += amount;
    } else {
      pending += amount;
    }
  }

  if (paid + pending > total) {
    throw new PaymentServiceError("Payment history requires reconciliation.", 409);
  }

  const remaining = total - paid;
  const deposit = (total + 2n) / 4n;
  const hasDeposit = booking.payments.some(
    payment => payment.type === "DEPOSIT" && payment.status === "SUCCEEDED"
  );
  const hasFull = booking.payments.some(
    payment => payment.type === "FULL" && payment.status === "SUCCEEDED"
  );
  const hasPending = booking.payments.some(payment => payment.status === "PENDING");

  if (hasFull && remaining !== 0n) {
    throw new PaymentServiceError("Payment history requires reconciliation.", 409);
  }

  return { total, paid, pending, remaining, deposit, hasDeposit, hasFull, hasPending };
}

export async function getBookingPaymentStatus(customerId: string, bookingId: string) {
  return prisma.$transaction(async tx => {
    await getCustomer(customerId, tx);
    const booking = await getOwnedBooking(customerId, bookingId, tx);
    const amounts = summarizePaymentAmounts(booking);
    const canPay =
      booking.status === "CONFIRMED" &&
      !amounts.hasPending &&
      amounts.remaining > 0n;

    return {
      bookingId: booking.id,
      bookingStatus: booking.status,
      currency: booking.currency,
      totalAmount: fromMinorUnits(amounts.total),
      paidAmount: fromMinorUnits(amounts.paid),
      pendingAmount: fromMinorUnits(amounts.pending),
      remainingAmount: fromMinorUnits(amounts.remaining),
      depositAmount: fromMinorUnits(amounts.deposit),
      depositPercentage: 25,
      paymentStatus: amounts.remaining === 0n
        ? "PAID"
        : amounts.paid > 0n
          ? "PARTIALLY_PAID"
          : "UNPAID",
      paymentInProgress: amounts.hasPending,
      canPayFull: canPay,
      canPayDeposit:
        canPay &&
        amounts.paid === 0n &&
        !amounts.hasDeposit &&
        amounts.deposit > 0n &&
        amounts.deposit < amounts.total,
      payments: booking.payments.map(payment => ({
        ...payment,
        amount: payment.amount.toFixed(2)
      }))
    };
  }, { isolationLevel: "RepeatableRead" });
}

export async function initiateBookingPayment(input: InitiatePaymentInput) {
  if (input.type !== "FULL" && input.type !== "DEPOSIT") {
    throw new PaymentServiceError("Invalid payment type.", 400);
  }

  const phoneNumber = normalizePhoneNumber(input.phoneNumber);

  const reservation = await prisma.$transaction(async tx => {
    const user = await getCustomer(input.customerId, tx);
    const booking = await getOwnedBooking(input.customerId, input.bookingId, tx);

    if (booking.status !== "CONFIRMED") {
      throw new PaymentServiceError("Booking must be confirmed before payment.", 409);
    }

    const amounts = summarizePaymentAmounts(booking);

    if (amounts.hasPending) {
      throw new PaymentServiceError("A payment is already pending for this booking.", 409);
    }

    if (amounts.remaining === 0n) {
      throw new PaymentServiceError("This booking has already been paid.", 409);
    }

    if (
      input.type === "DEPOSIT" &&
      (amounts.paid > 0n || amounts.hasDeposit)
    ) {
      throw new PaymentServiceError("A deposit cannot be paid again.", 409);
    }

    const amount = input.type === "DEPOSIT" ? amounts.deposit : amounts.remaining;

    if (amount <= 0n || (input.type === "DEPOSIT" && amount >= amounts.total)) {
      throw new PaymentServiceError("This booking requires a full payment.", 400);
    }

    const amountMinor = Number(amount);

    if (!Number.isSafeInteger(amountMinor)) {
      throw new PaymentServiceError("Invalid payment amount.", 400);
    }

    const payment = await tx.payment.create({
      data: {
        bookingId: booking.id,
        type: input.type,
        status: "PENDING",
        amount: fromMinorUnits(amount),
        currency: booking.currency,
        provider: "PAYMOB",
        idempotencyKey: randomUUID()
      },
      select: {
        id: true,
        bookingId: true,
        amount: true,
        currency: true,
        type: true,
        status: true
      }
    });

    return { user, payment, amountMinor };
  }, { isolationLevel: "Serializable" }).catch(error => {
    if (isConflict(error)) {
      throw new PaymentServiceError(
        "Another payment operation occurred. Refresh the booking payment status.",
        409
      );
    }
    throw error;
  });

  const { user, payment, amountMinor } = reservation;

  try {
    const checkout = await createPaymobIntention({
      amount: amountMinor,
      currency: payment.currency,
      specialReference: payment.id,
      description: `Gather booking payment ${payment.bookingId}`,
      billingData: {
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phoneNumber
      }
    });

    const updatedPayment = await prisma.payment.update({
      where: { id: payment.id },
      data: {
        providerIntentionId: checkout.intentionId,
        providerOrderId: String(checkout.orderId)
      },
      select: {
        id: true,
        bookingId: true,
        type: true,
        status: true,
        amount: true,
        currency: true,
        providerIntentionId: true,
        providerOrderId: true
      }
    });

    return { payment: updatedPayment, checkoutUrl: checkout.checkoutUrl };
  } catch (error) {
    if (error instanceof PaymobServiceError) {
      await prisma.payment.updateMany({
        where: { id: payment.id, status: "PENDING" },
        data: error.outcomeUncertain
          ? { failureReason: "Payment intention outcome unknown; reconciliation required." }
          : { status: "FAILED", failureReason: error.message }
      });

      throw new PaymentServiceError(
        error.outcomeUncertain
          ? "Payment initiation could not be confirmed. Do not retry until it is reconciled."
          : error.message,
        error.statusCode
      );
    }

    throw error;
  }
}
