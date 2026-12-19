import { prisma } from "../config/database";
import { verifyPaymobTransactionHmac } from "../utils/paymob-hmac";

interface PaymobWebhookTransaction {
  is_auth: boolean;
  is_capture: boolean;
  id: string | number;
  amount_cents: string | number;
  currency: string;
  integration_id: string | number;
  order: {
    id: string | number;
  };
  success: boolean;
  pending: boolean;
  error_occured: boolean;
  is_voided: boolean;
  is_refunded: boolean;
}

export class PaymentWebhookError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "PaymentWebhookError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isWebhookTransaction(
  value: unknown
): value is PaymobWebhookTransaction {
  if (!isRecord(value) || !isRecord(value.order)) {
    return false;
  }

  return (
    (typeof value.id === "number" || typeof value.id === "string") &&
    (typeof value.amount_cents === "number" ||
      typeof value.amount_cents === "string") &&
    typeof value.currency === "string" &&
    (typeof value.integration_id === "number" ||
      typeof value.integration_id === "string") &&
    (typeof value.order.id === "number" ||
      typeof value.order.id === "string") &&
    typeof value.is_auth === "boolean" &&
    typeof value.is_capture === "boolean" &&
    typeof value.success === "boolean" &&
    typeof value.pending === "boolean" &&
    typeof value.error_occured === "boolean" &&
    typeof value.is_voided === "boolean" &&
    typeof value.is_refunded === "boolean"
  );
}

function amountToMinorUnits(amount: string): bigint {
  const [whole, fraction = ""] = amount.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

export async function processPaymobWebhook(
  transactionInput: unknown,
  receivedHmac: string
) {
  const secret = process.env.PAYMOB_HMAC_SECRET;
  const integrationId = process.env.PAYMOB_INTEGRATION_ID;

  if (!secret) {
    throw new PaymentWebhookError(
      "Webhook configuration is incomplete.",
      503
    );
  }

  if (
    !verifyPaymobTransactionHmac(
      transactionInput,
      receivedHmac,
      secret
    )
  ) {
    throw new PaymentWebhookError(
      "Invalid Paymob HMAC.",
      401
    );
  }

  if (!isWebhookTransaction(transactionInput)) {
    throw new PaymentWebhookError(
      "Invalid transaction data.",
      400
    );
  }

  const transaction = transactionInput;

  if (!integrationId || String(transaction.integration_id) !== integrationId) {
    throw new PaymentWebhookError(
      "Unknown Paymob integration.",
      400
    );
  }

  if (
    !/^\d+$/.test(String(transaction.id)) ||
    !/^\d+$/.test(String(transaction.order.id)) ||
    !/^\d+$/.test(String(transaction.amount_cents)) ||
    !Number.isSafeInteger(Number(transaction.id)) ||
    Number(transaction.id) <= 0 ||
    !Number.isSafeInteger(Number(transaction.order.id)) ||
    Number(transaction.order.id) <= 0 ||
    !Number.isSafeInteger(Number(transaction.amount_cents)) ||
    Number(transaction.amount_cents) <= 0
  ) {
    throw new PaymentWebhookError(
      "Invalid transaction identifiers or amount.",
      400
    );
  }

  if (
    transaction.pending ||
    transaction.is_refunded ||
    transaction.is_voided ||
    (transaction.is_auth && !transaction.is_capture)
  ) {
    return {
      processed: false,
      message: "Transaction requires no payment-state update."
    };
  }

  const orderId = String(transaction.order.id);
  const transactionId = String(transaction.id);

  const payment = await prisma.payment.findUnique({
    where: {
      providerOrderId: orderId
    },
    select: {
      id: true,
      amount: true,
      currency: true,
      status: true,
      providerTransactionId: true
    }
  });

  if (!payment) {
    throw new PaymentWebhookError(
      "Payment record not found.",
      404
    );
  }

  if (payment.providerTransactionId === transactionId) {
    return {
      processed: false,
      duplicate: true,
      message: "Transaction already processed."
    };
  }

  if (payment.status !== "PENDING") {
    return {
      processed: false,
      message: "Payment is already finalized."
    };
  }

  const expectedAmount = amountToMinorUnits(
    payment.amount.toFixed(2)
  );

  if (
    BigInt(transaction.amount_cents) !== expectedAmount ||
    transaction.currency !== payment.currency
  ) {
    throw new PaymentWebhookError(
      "Transaction amount or currency mismatch.",
      400
    );
  }

  const succeeded =
    transaction.success && !transaction.error_occured;

  if (!succeeded) {
    const failureReason = "Paymob transaction failed; order remains pending until reconciliation or success.";
    const result = await prisma.payment.updateMany({
      where: {
        id: payment.id,
        status: "PENDING",
        OR: [{ failureReason: null }, { failureReason: { not: failureReason } }]
      },
      data: { failureReason }
    });

    return {
      processed: result.count > 0,
      status: "PENDING",
      paymentId: payment.id
    };
  }

  try {
    const result = await prisma.payment.updateMany({
      where: {
        id: payment.id,
        status: "PENDING",
        providerTransactionId: null
      },
      data: {
        status: "SUCCEEDED",
        providerTransactionId: transactionId,
        paidAt: new Date(),
        failureReason: null
      }
    });

    if (result.count === 0) {
      const latest = await prisma.payment.findUnique({
        where: { id: payment.id },
        select: {
          status: true,
          providerTransactionId: true
        }
      });

      return {
        processed: false,
        duplicate:
          latest?.providerTransactionId === transactionId,
        message: "Payment was already processed."
      };
    }

    return {
      processed: true,
      status: "SUCCEEDED",
      paymentId: payment.id
    };
  } catch (error) {
    if (
      isRecord(error) &&
      error.code === "P2002"
    ) {
      const existing = await prisma.payment.findUnique({
        where: {
          providerTransactionId: transactionId
        },
        select: { id: true }
      });

      if (existing?.id === payment.id) {
        return {
          processed: false,
          duplicate: true,
          message: "Transaction already processed."
        };
      }
    }

    throw error;
  }
}
