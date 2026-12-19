import "dotenv/config";
import assert from "node:assert/strict";
import { createHmac, randomUUID, randomInt } from "node:crypto";
import { test, before, after } from "node:test";
import { prisma } from "../config/database";
import {
  processPaymobWebhook,
  PaymentWebhookError
} from "../services/payment-webhook.service";

const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

if (
  databaseUrl.hostname !== "localhost" ||
  databaseUrl.pathname !== "/gather_pr16_test"
) {
  throw new Error(
    "Tests must use the local gather_pr16_test database."
  );
}

const secret = "gather-payment-webhook-test-secret";
const integrationId = 12345;

process.env.PAYMOB_HMAC_SECRET = secret;
process.env.PAYMOB_INTEGRATION_ID = String(integrationId);

const customerId = randomUUID();
const providerUserId = randomUUID();
const providerId = randomUUID();
const venueId = randomUUID();

const eventIds: string[] = [];
const bookingIds: string[] = [];

function transaction(orderId: string) {
  return {
    amount_cents: 500000,
    created_at: "2026-12-12T10:00:00.000Z",
    currency: "EGP",
    error_occured: false,
    has_parent_transaction: false,
    id: randomInt(100000000, 999999999),
    integration_id: integrationId,
    is_3d_secure: true,
    is_auth: false,
    is_capture: false,
    is_refunded: false,
    is_standalone_payment: true,
    is_voided: false,
    order: {
      id: Number(orderId)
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
}

type Transaction = ReturnType<typeof transaction>;

function sign(tx: Transaction): string {
  const values = [
    tx.amount_cents,
    tx.created_at,
    tx.currency,
    tx.error_occured,
    tx.has_parent_transaction,
    tx.id,
    tx.integration_id,
    tx.is_3d_secure,
    tx.is_auth,
    tx.is_capture,
    tx.is_refunded,
    tx.is_standalone_payment,
    tx.is_voided,
    tx.order.id,
    tx.owner,
    tx.pending,
    tx.source_data.pan,
    tx.source_data.sub_type,
    tx.source_data.type,
    tx.success
  ];

  return createHmac("sha512", secret)
    .update(values.map(String).join(""))
    .digest("hex");
}

async function createPayment() {
  const eventId = randomUUID();
  const bookingId = randomUUID();

  await prisma.event.create({
    data: {
      id: eventId,
      ownerId: customerId,
      title: "Payment Integration Test",
      type: "WEDDING",
      startDate: new Date("2027-03-10T10:00:00Z"),
      endDate: new Date("2027-03-10T14:00:00Z"),
      timeZone: "Africa/Cairo",
      city: "Cairo"
    }
  });

  eventIds.push(eventId);

  await prisma.booking.create({
    data: {
      id: bookingId,
      eventId,
      venueId,
      status: "CONFIRMED",
      totalPrice: 5000,
      currency: "EGP",
      scheduledAt: new Date("2027-03-10T10:00:00Z")
    }
  });

  bookingIds.push(bookingId);

  const orderId = String(
    randomInt(100000000, 999999999)
  );

  const payment = await prisma.payment.create({
    data: {
      bookingId,
      type: "FULL",
      status: "PENDING",
      amount: 5000,
      currency: "EGP",
      provider: "PAYMOB",
      providerOrderId: orderId,
      providerIntentionId: randomUUID(),
      idempotencyKey: randomUUID()
    }
  });

  return {
    payment,
    tx: transaction(orderId)
  };
}

async function storedPayment(id: string) {
  return prisma.payment.findUniqueOrThrow({
    where: { id }
  });
}

function expectedError(statusCode: number) {
  return (error: unknown) =>
    error instanceof PaymentWebhookError &&
    error.statusCode === statusCode;
}

before(async () => {
  await prisma.user.createMany({
    data: [
      {
        id: customerId,
        firstName: "Payment",
        lastName: "Customer",
        email: `${customerId}@example.test`,
        passwordHash: "TEST_ONLY_INVALID_HASH"
      },
      {
        id: providerUserId,
        firstName: "Payment",
        lastName: "Provider",
        email: `${providerUserId}@example.test`,
        passwordHash: "TEST_ONLY_INVALID_HASH",
        role: "PROVIDER"
      }
    ]
  });

  await prisma.provider.create({
    data: {
      id: providerId,
      userId: providerUserId,
      businessName: "Payment Test Provider",
      status: "APPROVED"
    }
  });

  await prisma.venue.create({
    data: {
      id: venueId,
      providerId,
      name: "Payment Test Venue",
      description: "Webhook integration test venue",
      type: "WEDDING_HALL",
      supportedEventTypes: ["WEDDING"],
      address: "Test Address",
      city: "Cairo",
      capacity: 200,
      price: 5000,
      currency: "EGP"
    }
  });
});

after(async () => {
  try {
    await prisma.payment.deleteMany({
      where: {
        bookingId: { in: bookingIds }
      }
    });

    await prisma.booking.deleteMany({
      where: {
        id: { in: bookingIds }
      }
    });

    await prisma.event.deleteMany({
      where: {
        id: { in: eventIds }
      }
    });

    await prisma.venue.deleteMany({
      where: { id: venueId }
    });

    await prisma.provider.deleteMany({
      where: { id: providerId }
    });

    await prisma.user.deleteMany({
      where: {
        id: {
          in: [customerId, providerUserId]
        }
      }
    });
  } finally {
    await prisma.$disconnect();
  }
});

test("Accept successful payment webhook", async () => {
  const { payment, tx } = await createPayment();

  const result = await processPaymobWebhook(tx, sign(tx));

  assert.equal(result.processed, true);
  assert.equal(result.status, "SUCCEEDED");

  const stored = await storedPayment(payment.id);

  assert.equal(stored.status, "SUCCEEDED");
  assert.equal(stored.providerTransactionId, String(tx.id));
  assert.ok(stored.paidAt);
  assert.equal(stored.failureReason, null);
});

test("Record failed transaction without releasing pending order", async () => {
  const { payment, tx } = await createPayment();

  tx.success = false;
  tx.error_occured = true;

  const result = await processPaymobWebhook(tx, sign(tx));

  assert.equal(result.processed, true);
  assert.equal(result.status, "PENDING");

  const stored = await storedPayment(payment.id);

  assert.equal(stored.status, "PENDING");
  assert.equal(stored.paidAt, null);
  assert.ok(stored.failureReason);
});

test("Reject invalid HMAC", async () => {
  const { payment, tx } = await createPayment();

  await assert.rejects(
    () => processPaymobWebhook(tx, "0".repeat(128)),
    expectedError(401)
  );

  assert.equal(
    (await storedPayment(payment.id)).status,
    "PENDING"
  );
});

test("Reject incorrect payment amount", async () => {
  const { payment, tx } = await createPayment();

  tx.amount_cents = 100;

  await assert.rejects(
    () => processPaymobWebhook(tx, sign(tx)),
    expectedError(400)
  );

  assert.equal(
    (await storedPayment(payment.id)).status,
    "PENDING"
  );
});

test("Reject incorrect currency", async () => {
  const { payment, tx } = await createPayment();

  tx.currency = "USD";

  await assert.rejects(
    () => processPaymobWebhook(tx, sign(tx)),
    expectedError(400)
  );

  assert.equal(
    (await storedPayment(payment.id)).status,
    "PENDING"
  );
});

test("Reject unknown integration ID", async () => {
  const { payment, tx } = await createPayment();

  tx.integration_id = 99999;

  await assert.rejects(
    () => processPaymobWebhook(tx, sign(tx)),
    expectedError(400)
  );

  assert.equal(
    (await storedPayment(payment.id)).status,
    "PENDING"
  );
});

test("Reject unknown payment order", async () => {
  const tx = transaction("999999999");

  await assert.rejects(
    () => processPaymobWebhook(tx, sign(tx)),
    expectedError(404)
  );
});

test("Prevent duplicate webhook processing", async () => {
  const { payment, tx } = await createPayment();

  await processPaymobWebhook(tx, sign(tx));

  const first = await storedPayment(payment.id);

  const result = await processPaymobWebhook(tx, sign(tx));

  assert.equal(result.processed, false);
  assert.equal(result.duplicate, true);

  const second = await storedPayment(payment.id);

  assert.equal(second.status, "SUCCEEDED");
  assert.deepEqual(second.paidAt, first.paidAt);
});

test("Prevent concurrent webhook processing", async () => {
  const { payment, tx } = await createPayment();

  const hmac = sign(tx);

  const results = await Promise.all([
    processPaymobWebhook(tx, hmac),
    processPaymobWebhook(tx, hmac),
    processPaymobWebhook(tx, hmac)
  ]);

  assert.equal(
    results.filter(result => result.processed).length,
    1
  );

  assert.equal(
    (await storedPayment(payment.id)).status,
    "SUCCEEDED"
  );
});

test("Prevent overwriting successful payment", async () => {
  const { payment, tx } = await createPayment();

  await processPaymobWebhook(tx, sign(tx));

  tx.id = randomInt(100000000, 999999999);
  tx.success = false;
  tx.error_occured = true;

  const result = await processPaymobWebhook(tx, sign(tx));

  assert.equal(result.processed, false);

  assert.equal(
    (await storedPayment(payment.id)).status,
    "SUCCEEDED"
  );
});

test("Ignore pending transactions", async () => {
  const { payment, tx } = await createPayment();

  tx.pending = true;

  const result = await processPaymobWebhook(tx, sign(tx));

  assert.equal(result.processed, false);

  assert.equal(
    (await storedPayment(payment.id)).status,
    "PENDING"
  );
});

test("Ignore refunded transactions", async () => {
  const { payment, tx } = await createPayment();

  tx.is_refunded = true;

  const result = await processPaymobWebhook(tx, sign(tx));

  assert.equal(result.processed, false);

  assert.equal(
    (await storedPayment(payment.id)).status,
    "PENDING"
  );
});

test("Ignore voided transactions", async () => {
  const { payment, tx } = await createPayment();

  tx.is_voided = true;

  const result = await processPaymobWebhook(tx, sign(tx));

  assert.equal(result.processed, false);

  assert.equal(
    (await storedPayment(payment.id)).status,
    "PENDING"
  );
});

test("Reject incomplete transaction", async () => {
  await assert.rejects(
    () => processPaymobWebhook(
      { id: 123 },
      "0".repeat(128)
    ),
    expectedError(401)
  );
});

test("Reject missing transaction", async () => {
  await assert.rejects(
    () => processPaymobWebhook(
      null,
      "0".repeat(128)
    ),
    expectedError(401)
  );
});

test("Accept a later successful transaction on the same pending order", async () => {
  const { payment, tx } = await createPayment();
  tx.success = false;
  tx.error_occured = true;
  await processPaymobWebhook(tx, sign(tx));
  const duplicate = await processPaymobWebhook(tx, sign(tx));
  assert.equal(duplicate.processed, false);
  tx.id = randomInt(100000000, 999999999);
  tx.success = true;
  tx.error_occured = false;
  const result = await processPaymobWebhook(tx, sign(tx));
  assert.equal(result.status, "SUCCEEDED");
  const stored = await storedPayment(payment.id);
  assert.equal(stored.status, "SUCCEEDED");
  assert.equal(stored.failureReason, null);
  assert.equal(stored.providerTransactionId, String(tx.id));
});

test("Ignore authorization-only callbacks", async () => {
  const { payment, tx } = await createPayment();
  tx.is_auth = true;
  tx.is_capture = false;
  const result = await processPaymobWebhook(tx, sign(tx));
  assert.equal(result.processed, false);
  assert.equal((await storedPayment(payment.id)).status, "PENDING");
});

test("Reject malformed signed minor-unit amount", async () => {
  const { payment, tx } = await createPayment();
  const invalid = { ...tx, amount_cents: "5e5" };
  const signed = sign(invalid as unknown as Transaction);
  await assert.rejects(() => processPaymobWebhook(invalid, signed), expectedError(400));
  assert.equal((await storedPayment(payment.id)).status, "PENDING");
});
