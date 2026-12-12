
import { randomUUID } from "node:crypto";
import { prisma } from "../config/database";
import {
  createPaymobIntention,
  PaymobServiceError
} from "./paymob.service";

export class PaymentServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "PaymentServiceError";
  }
}

interface InitiatePaymentInput {
  customerId: string;
  bookingId: string;
  type: "FULL";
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

function convertToMinorUnits(amount: string): number {
  if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
    throw new PaymentServiceError(
      "Invalid booking payment amount.",
      400
    );
  }

  const [whole, fraction = ""] = amount.split(".");
  const minorUnits =
    BigInt(whole) * 100n +
    BigInt(fraction.padEnd(2, "0"));

  const result = Number(minorUnits);

  if (!Number.isSafeInteger(result) || result <= 0) {
    throw new PaymentServiceError(
      "Invalid payment amount.",
      400
    );
  }

  return result;
}

export async function initiateBookingPayment(
  input: InitiatePaymentInput
) {
  if (input.type !== "FULL") {
    throw new PaymentServiceError(
      "Only full payments are currently supported.",
      400
    );
  }

  const phoneNumber = normalizePhoneNumber(
    input.phoneNumber
  );

  const user = await prisma.user.findUnique({
    where: { id: input.customerId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      isActive: true
    }
  });

  if (!user || !user.isActive) {
    throw new PaymentServiceError(
      "Customer account is unavailable.",
      401
    );
  }

  // Reserve a pending payment before contacting Paymob.
  const payment = await prisma.$transaction(
    async (tx) => {
      const booking = await tx.booking.findFirst({
        where: {
          id: input.bookingId,
          event: {
            is: {
              ownerId: input.customerId
            }
          }
        },
        select: {
          id: true,
          status: true,
          totalPrice: true,
          currency: true,
          event: {
            select: {
              title: true
            }
          }
        }
      });

      if (!booking) {
        throw new PaymentServiceError(
          "Booking not found.",
          404
        );
      }

      if (booking.status !== "CONFIRMED") {
        throw new PaymentServiceError(
          "Booking must be confirmed before payment.",
          409
        );
      }

      const existingPayment = await tx.payment.findFirst({
        where: {
          bookingId: booking.id,
          status: {
            in: ["PENDING", "SUCCEEDED"]
          }
        }
      });

      if (existingPayment) {
        throw new PaymentServiceError(
          existingPayment.status === "SUCCEEDED"
            ? "This booking has already been paid."
            : "A payment is already pending for this booking.",
          409
        );
      }

      const amount = booking.totalPrice.toFixed(2);

      convertToMinorUnits(amount);

      return tx.payment.create({
        data: {
          bookingId: booking.id,
          type: "FULL",
          status: "PENDING",
          amount: booking.totalPrice,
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
    },
    {
      isolationLevel: "Serializable"
    }
  );

  try {
    const checkout = await createPaymobIntention({
      amount: convertToMinorUnits(payment.amount.toFixed(2)),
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

    // Save both Paymob identifiers for webhook matching.
    const updatedPayment = await prisma.payment.update({
      where: {
        id: payment.id
      },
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

    return {
      payment: updatedPayment,
      checkoutUrl: checkout.checkoutUrl
    };
  } catch (error) {
    if (error instanceof PaymobServiceError) {
      await prisma.payment.update({
        where: {
          id: payment.id
        },
        data: {
          status: "FAILED",
          failureReason: error.message
        }
      });

      throw new PaymentServiceError(
        error.message,
        error.statusCode
      );
    }

    // Preserve pending payment if the remote outcome is uncertain.
    throw error;
  }
}
