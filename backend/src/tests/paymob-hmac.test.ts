
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";

import {
  verifyPaymobTransactionHmac
} from "../utils/paymob-hmac";

const secret = "test-paymob-hmac-secret";

const transaction = {
  amount_cents: 500000,
  created_at: "2026-12-12T10:00:00.000Z",
  currency: "EGP",
  error_occured: false,
  has_parent_transaction: false,
  id: 123456789,
  integration_id: 12345,
  is_3d_secure: true,
  is_auth: false,
  is_capture: false,
  is_refunded: false,
  is_standalone_payment: true,
  is_voided: false,
  order: {
    id: 987654321
  },
  owner: 12345,
  pending: false,
  source_data: {
    pan: "2346",
    sub_type: "MasterCard",
    type: "card"
  },
  success: true
};

function createValidHmac(): string {
  const values = [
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

  return createHmac("sha512", secret)
    .update(values.map(String).join(""))
    .digest("hex");
}

test("PASS: Accept a valid Paymob HMAC", () => {
  const hmac = createValidHmac();

  assert.equal(
    verifyPaymobTransactionHmac(
      transaction,
      hmac,
      secret
    ),
    true
  );
});

test("PASS: Reject an invalid HMAC", () => {
  assert.equal(
    verifyPaymobTransactionHmac(
      transaction,
      "a".repeat(128),
      secret
    ),
    false
  );
});

test("PASS: Reject a modified transaction", () => {
  const hmac = createValidHmac();

  const modified = {
    ...transaction,
    amount_cents: 100
  };

  assert.equal(
    verifyPaymobTransactionHmac(
      modified,
      hmac,
      secret
    ),
    false
  );
});

test("PASS: Reject a missing transaction", () => {
  assert.equal(
    verifyPaymobTransactionHmac(
      null,
      createValidHmac(),
      secret
    ),
    false
  );
});

test("PASS: Reject a malformed HMAC", () => {
  assert.equal(
    verifyPaymobTransactionHmac(
      transaction,
      "invalid",
      secret
    ),
    false
  );
});

test("PASS: Reject an incomplete transaction", () => {
  assert.equal(
    verifyPaymobTransactionHmac(
      { id: 123 },
      createValidHmac(),
      secret
    ),
    false
  );
});

test("PASS: Reject an empty secret", () => {
  assert.equal(
    verifyPaymobTransactionHmac(
      transaction,
      createValidHmac(),
      ""
    ),
    false
  );
});
