
import { createHmac, timingSafeEqual } from "node:crypto";

type HmacValue = string | number | boolean;

interface PaymobTransaction {
  amount_cents: HmacValue;
  created_at: HmacValue;
  currency: HmacValue;
  error_occured: HmacValue;
  has_parent_transaction: HmacValue;
  id: HmacValue;
  integration_id: HmacValue;
  is_3d_secure: HmacValue;
  is_auth: HmacValue;
  is_capture: HmacValue;
  is_refunded: HmacValue;
  is_standalone_payment: HmacValue;
  is_voided: HmacValue;
  order: {
    id: HmacValue;
  };
  owner: HmacValue;
  pending: HmacValue;
  source_data: {
    pan: HmacValue;
    sub_type: HmacValue;
    type: HmacValue;
  };
  success: HmacValue;
}

function isScalar(value: unknown): value is HmacValue {
  return (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}

function isPaymobTransaction(
  value: unknown
): value is PaymobTransaction {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const obj = value as Record<string, unknown>;

  const fields = [
    "amount_cents",
    "created_at",
    "currency",
    "error_occured",
    "has_parent_transaction",
    "id",
    "integration_id",
    "is_3d_secure",
    "is_auth",
    "is_capture",
    "is_refunded",
    "is_standalone_payment",
    "is_voided",
    "owner",
    "pending",
    "success"
  ];

  if (!fields.every((field) => isScalar(obj[field]))) {
    return false;
  }

  if (
    typeof obj.order !== "object" ||
    obj.order === null ||
    typeof obj.source_data !== "object" ||
    obj.source_data === null
  ) {
    return false;
  }

  const order = obj.order as Record<string, unknown>;
  const source = obj.source_data as Record<string, unknown>;

  return (
    isScalar(order.id) &&
    isScalar(source.pan) &&
    isScalar(source.sub_type) &&
    isScalar(source.type)
  );
}

export function verifyPaymobTransactionHmac(
  transaction: unknown,
  receivedHmac: string,
  secret: string
): boolean {
  if (
    !isPaymobTransaction(transaction) ||
    !secret ||
    !/^[a-fA-F0-9]{128}$/.test(receivedHmac)
  ) {
    return false;
  }

  const fields = [
    transaction.amount_cents,
    transaction.created_at,
    transaction.currency,
    transaction.error_occured,
    transaction.has_parent_transaction,
    transaction.id,
    transaction.integration_id,
    transaction.is_3d_secure,
    transaction.is_auth,
    transaction.is_capture,
    transaction.is_refunded,
    transaction.is_standalone_payment,
    transaction.is_voided,
    transaction.order.id,
    transaction.owner,
    transaction.pending,
    transaction.source_data.pan,
    transaction.source_data.sub_type,
    transaction.source_data.type,
    transaction.success
  ];

  const message = fields.map(String).join("");

  const calculatedHmac = createHmac("sha512", secret)
    .update(message)
    .digest();

  const receivedBuffer = Buffer.from(receivedHmac, "hex");

  if (calculatedHmac.length !== receivedBuffer.length) {
    return false;
  }

  return timingSafeEqual(calculatedHmac, receivedBuffer);
}
