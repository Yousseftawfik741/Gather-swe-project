import assert from "node:assert/strict";
import { createHmac, randomInt, randomUUID } from "node:crypto";
import { prisma } from "../config/database";
import { createBooking, respondToBooking } from "../services/booking.service";
import {
  initiateBookingPayment,
  PaymentServiceError,
  getBookingPaymentStatus,
} from "../services/payment.service";
import { processPaymobWebhook } from "../services/payment-webhook.service";

async function runTests() {
  const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

  if (
    databaseUrl.hostname !== "localhost" ||
    databaseUrl.pathname !== "/gather_pr16_test"
  ) {
    throw new Error("Tests must use gather_pr16_test");
  }

  const customerId = randomUUID();
  const otherCustomerId = randomUUID();
  const providerUserId = randomUUID();
  const providerId = randomUUID();
  const venueId = randomUUID();

  const eventIds: string[] = [];
  const bookingIds: string[] = [];

  const originalFetch = globalThis.fetch;

  const originalEnv = {
    PAYMOB_SECRET_KEY: process.env.PAYMOB_SECRET_KEY,
    PAYMOB_PUBLIC_KEY: process.env.PAYMOB_PUBLIC_KEY,
    PAYMOB_INTEGRATION_ID: process.env.PAYMOB_INTEGRATION_ID,
    PAYMOB_HMAC_SECRET: process.env.PAYMOB_HMAC_SECRET,
    PAYMOB_BASE_URL: process.env.PAYMOB_BASE_URL,
  };

  process.env.PAYMOB_SECRET_KEY = "test-secret";
  process.env.PAYMOB_PUBLIC_KEY = "test-public";
  process.env.PAYMOB_INTEGRATION_ID = "12345";
  process.env.PAYMOB_BASE_URL = "https://accept.paymob.com";

  const hmacSecret = "payment-initiation-test-hmac";

  process.env.PAYMOB_HMAC_SECRET = hmacSecret;

  async function createConfirmedBooking(ownerId: string) {
    const eventId = randomUUID();
    const eventDay = 20 + eventIds.length * 2;

    const startDate = new Date(Date.UTC(2027, 2, eventDay, 10, 0, 0));

    const endDate = new Date(Date.UTC(2027, 2, eventDay, 14, 0, 0));

    eventIds.push(eventId);

    await prisma.event.create({
      data: {
        id: eventId,
        ownerId,
        title: "Payment Test Event",
        type: "WEDDING",
        startDate,
        endDate,
        timeZone: "Africa/Cairo",
        city: "Cairo",
      },
    });

    const booking = await createBooking(ownerId, {
      eventId,
      venueId,
      scheduledAt: startDate.toISOString(),
    });

    bookingIds.push(booking.id);

    const confirmed = await respondToBooking(
      booking.id,
      providerId,
      "CONFIRMED",
    );

    assert.equal(confirmed.status, "CONFIRMED");

    return booking.id;
  }

  function mockPaymobSuccess(
    amount = 500000,
    orderId = 987654321,
    intentionId = "test-intention-id",
  ) {
    globalThis.fetch = async (_url, init) => {
      const payload = JSON.parse(String(init?.body));

      assert.equal(payload.amount, amount);
      assert.equal(payload.currency, "EGP");

      return new Response(
        JSON.stringify({
          id: intentionId,
          client_secret: "test-client-secret",
          intention_order_id: orderId,
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json",
          },
        },
      );
    };
  }

  async function confirmPayment(orderId: string, amount: number) {
    const tx = {
      amount_cents: amount,
      created_at: "2026-12-19T10:00:00Z",
      currency: "EGP",
      error_occured: false,
      has_parent_transaction: false,
      id: randomInt(100000000, 999999999),
      integration_id: 12345,
      is_3d_secure: true,
      is_auth: false,
      is_capture: false,
      is_refunded: false,
      is_standalone_payment: true,
      is_voided: false,
      order: {
        id: Number(orderId),
      },
      owner: 12345,
      pending: false,
      source_data: {
        pan: "2346",
        sub_type: "MasterCard",
        type: "card",
      },
      success: true,
    };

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
      tx.success,
    ];

    const hmac = createHmac("sha512", hmacSecret)
      .update(values.map(String).join(""))
      .digest("hex");

    const result = await processPaymobWebhook(tx, hmac);

    assert.equal(result.status, "SUCCEEDED");
  }

  function pay(bookingId: string, type: "FULL" | "DEPOSIT") {
    return initiateBookingPayment({
      customerId,
      bookingId,
      type,
      phoneNumber: "+201001234567",
    });
  }

  function expectedError(statusCode: number) {
    return (error: unknown) =>
      error instanceof PaymentServiceError && error.statusCode === statusCode;
  }

  try {
    await prisma.user.createMany({
      data: [
        {
          id: customerId,
          firstName: "Payment",
          lastName: "Customer",
          email: `${customerId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH",
        },
        {
          id: otherCustomerId,
          firstName: "Other",
          lastName: "Customer",
          email: `${otherCustomerId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH",
        },
        {
          id: providerUserId,
          firstName: "Payment",
          lastName: "Provider",
          email: `${providerUserId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH",
          role: "PROVIDER",
        },
      ],
    });

    await prisma.provider.create({
      data: {
        id: providerId,
        userId: providerUserId,
        businessName: "Payment Test Provider",
        status: "APPROVED",
      },
    });

    await prisma.venue.create({
      data: {
        id: venueId,
        providerId,
        name: "Payment Test Venue",
        description: "Payment integration test",
        type: "WEDDING_HALL",
        supportedEventTypes: ["WEDDING"],
        address: "Test Address",
        city: "Cairo",
        capacity: 200,
        price: 5000,
        currency: "EGP",
      },
    });

    await assert.rejects(
      () =>
        initiateBookingPayment({
          customerId,
          bookingId: randomUUID(),
          type: "FULL",
          phoneNumber: "12345",
        }),
      (error: unknown) =>
        error instanceof PaymentServiceError && error.statusCode === 400,
    );

    console.log("PASS: Reject invalid phone number");

    await assert.rejects(
      () =>
        initiateBookingPayment({
          customerId: randomUUID(),
          bookingId: randomUUID(),
          type: "FULL",
          phoneNumber: "+201001234567",
        }),
      (error: unknown) =>
        error instanceof PaymentServiceError && error.statusCode === 401,
    );

    console.log("PASS: Reject unavailable customer");

    const otherBookingId = await createConfirmedBooking(otherCustomerId);

    await assert.rejects(
      () =>
        initiateBookingPayment({
          customerId,
          bookingId: otherBookingId,
          type: "FULL",
          phoneNumber: "+201001234567",
        }),
      (error: unknown) =>
        error instanceof PaymentServiceError && error.statusCode === 404,
    );

    console.log("PASS: Prevent unauthorized booking payment");

    const unconfirmedEventId = randomUUID();

    eventIds.push(unconfirmedEventId);

    const unconfirmedStart = new Date("2027-03-12T10:00:00.000Z");

    await prisma.event.create({
      data: {
        id: unconfirmedEventId,
        ownerId: customerId,
        title: "Unconfirmed Payment Test",
        type: "WEDDING",
        startDate: unconfirmedStart,
        endDate: new Date("2027-03-12T14:00:00.000Z"),
        timeZone: "Africa/Cairo",
        city: "Cairo",
      },
    });

    const unconfirmedBooking = await createBooking(customerId, {
      eventId: unconfirmedEventId,
      venueId,
      scheduledAt: unconfirmedStart.toISOString(),
    });

    bookingIds.push(unconfirmedBooking.id);

    await assert.rejects(
      () =>
        initiateBookingPayment({
          customerId,
          bookingId: unconfirmedBooking.id,
          type: "FULL",
          phoneNumber: "+201001234567",
        }),
      (error: unknown) =>
        error instanceof PaymentServiceError && error.statusCode === 409,
    );

    console.log("PASS: Reject unconfirmed booking");

    const successfulBookingId = await createConfirmedBooking(customerId);

    mockPaymobSuccess();

    const result = await initiateBookingPayment({
      customerId,
      bookingId: successfulBookingId,
      type: "FULL",
      phoneNumber: "+201001234567",
    });

    assert.equal(result.payment.status, "PENDING");
    assert.equal(result.payment.type, "FULL");
    assert.equal(result.payment.currency, "EGP");
    assert.equal(Number(result.payment.amount), 5000);

    assert.equal(result.payment.providerIntentionId, "test-intention-id");

    assert.equal(result.payment.providerOrderId, "987654321");

    assert.ok(result.checkoutUrl.includes("unifiedcheckout"));
    assert.ok(result.checkoutUrl.includes("test-public"));

    console.log("PASS: Initiate successful Paymob payment");

    await assert.rejects(
      () =>
        initiateBookingPayment({
          customerId,
          bookingId: successfulBookingId,
          type: "FULL",
          phoneNumber: "+201001234567",
        }),
      (error: unknown) =>
        error instanceof PaymentServiceError && error.statusCode === 409,
    );

    console.log("PASS: Prevent duplicate pending payment");

    const failedBookingId = await createConfirmedBooking(customerId);

    globalThis.fetch = async () => {
      return new Response(
        JSON.stringify({
          message: "Payment unavailable",
        }),
        {
          status: 400,
        },
      );
    };

    await assert.rejects(
      () =>
        initiateBookingPayment({
          customerId,
          bookingId: failedBookingId,
          type: "FULL",
          phoneNumber: "+201001234567",
        }),
      (error: unknown) =>
        error instanceof PaymentServiceError && error.statusCode === 502,
    );

    const failedPayment = await prisma.payment.findFirstOrThrow({
      where: {
        bookingId: failedBookingId,
      },
    });

    assert.equal(failedPayment.status, "FAILED");
    assert.ok(failedPayment.failureReason);

    console.log("PASS: Handle Paymob API failure");

    await confirmPayment(result.payment.providerOrderId!, 500000);

    const fullStatus = await getBookingPaymentStatus(
      customerId,
      successfulBookingId,
    );

    assert.equal(fullStatus.paymentStatus, "PAID");
    assert.equal(fullStatus.remainingAmount, "0.00");

    await assert.rejects(
      () => pay(successfulBookingId, "DEPOSIT"),
      expectedError(409),
    );

    console.log("PASS: Full payment prevents further payments");

    const depositBooking = await createConfirmedBooking(customerId);

    const unpaid = await getBookingPaymentStatus(customerId, depositBooking);

    assert.equal(unpaid.depositAmount, "1250.00");
    assert.equal(unpaid.canPayDeposit, true);

    mockPaymobSuccess(125000, 987654322, "deposit-intention");

    const deposit = await pay(depositBooking, "DEPOSIT");

    assert.equal(deposit.payment.amount.toFixed(2), "1250.00");

    await assert.rejects(() => pay(depositBooking, "FULL"), expectedError(409));

    const pending = await getBookingPaymentStatus(customerId, depositBooking);

    assert.equal(pending.pendingAmount, "1250.00");
    assert.equal(pending.paidAmount, "0.00");
    assert.equal(pending.paymentInProgress, true);

    await confirmPayment(deposit.payment.providerOrderId!, 125000);

    const partial = await getBookingPaymentStatus(customerId, depositBooking);

    assert.equal(partial.paymentStatus, "PARTIALLY_PAID");
    assert.equal(partial.paidAmount, "1250.00");
    assert.equal(partial.remainingAmount, "3750.00");
    assert.equal(partial.canPayDeposit, false);
    assert.equal(partial.canPayFull, true);

    await assert.rejects(
      () => pay(depositBooking, "DEPOSIT"),
      expectedError(409),
    );

    console.log("PASS: Deposit is 25% and cannot be duplicated");

    mockPaymobSuccess(375000, 987654323, "balance-intention");

    const balance = await pay(depositBooking, "FULL");

    assert.equal(balance.payment.amount.toFixed(2), "3750.00");

    await confirmPayment(balance.payment.providerOrderId!, 375000);

    const settled = await getBookingPaymentStatus(customerId, depositBooking);

    assert.equal(settled.paymentStatus, "PAID");
    assert.equal(settled.paidAmount, "5000.00");
    assert.equal(settled.remainingAmount, "0.00");
    assert.equal(settled.payments.length, 2);

    await assert.rejects(() => pay(depositBooking, "FULL"), expectedError(409));

    console.log("PASS: Remaining 75% completes payment without overpayment");

    await assert.rejects(
      () => getBookingPaymentStatus(otherCustomerId, depositBooking),
      expectedError(404),
    );

    await assert.rejects(
      () => getBookingPaymentStatus(providerUserId, depositBooking),
      expectedError(403),
    );

    console.log("PASS: Payment status requires customer ownership");

    await prisma.venue.update({
      where: {
        id: venueId,
      },
      data: {
        price: "10.02",
      },
    });

    const roundingBooking = await createConfirmedBooking(customerId);

    await prisma.venue.update({
      where: {
        id: venueId,
      },
      data: {
        price: "5000.00",
      },
    });

    mockPaymobSuccess(251, 987654324, "rounding-deposit");

    const roundedDeposit = await pay(roundingBooking, "DEPOSIT");

    await confirmPayment(roundedDeposit.payment.providerOrderId!, 251);

    mockPaymobSuccess(751, 987654325, "rounding-balance");

    const roundedBalance = await pay(roundingBooking, "FULL");

    await confirmPayment(roundedBalance.payment.providerOrderId!, 751);

    assert.equal(
      (await getBookingPaymentStatus(customerId, roundingBooking)).paidAmount,
      "10.02",
    );

    console.log("PASS: Minor-unit rounding preserves the exact booking total");

    const concurrentBooking = await createConfirmedBooking(customerId);

    let requests = 0;

    globalThis.fetch = async () => {
      requests++;

      return new Response(
        JSON.stringify({
          id: "concurrent-intention",
          client_secret: "test-client-secret",
          intention_order_id: 987654326,
        }),
        {
          status: 200,
        },
      );
    };

    const attempts = await Promise.allSettled([
      pay(concurrentBooking, "DEPOSIT"),
      pay(concurrentBooking, "FULL"),
    ]);

    assert.equal(
      attempts.filter((attempt) => attempt.status === "fulfilled").length,
      1,
    );

    const rejected = attempts.find((attempt) => attempt.status === "rejected");

    assert.ok(
      rejected &&
        rejected.status === "rejected" &&
        expectedError(409)(rejected.reason),
    );

    assert.equal(requests, 1);

    console.log("PASS: Concurrent requests create only one payment intention");

    const uncertainBooking = await createConfirmedBooking(customerId);

    globalThis.fetch = async () => {
      throw new Error("Mock network timeout");
    };

    await assert.rejects(
      () => pay(uncertainBooking, "DEPOSIT"),
      expectedError(502),
    );

    const uncertain = await getBookingPaymentStatus(
      customerId,
      uncertainBooking,
    );

    assert.equal(uncertain.paymentInProgress, true);
    assert.ok(uncertain.payments[0].failureReason);

    await assert.rejects(
      () => pay(uncertainBooking, "FULL"),
      expectedError(409),
    );

    console.log("PASS: Network uncertainty blocks a second charge");

    const serverErrorBooking = await createConfirmedBooking(customerId);

    globalThis.fetch = async () =>
      new Response("Server unavailable", {
        status: 500,
      });

    await assert.rejects(
      () => pay(serverErrorBooking, "FULL"),
      expectedError(502),
    );

    assert.equal(
      (await getBookingPaymentStatus(customerId, serverErrorBooking))
        .paymentInProgress,
      true,
    );

    console.log("PASS: Remote server error preserves a pending reservation");

    console.log("All payment initiation scenarios completed.");
  } finally {
    globalThis.fetch = originalFetch;

    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }

    try {
      await prisma.notification.deleteMany({
        where: {
          OR: [
            {
              bookingId: {
                in: bookingIds,
              },
            },
            {
              userId: {
                in: [customerId, otherCustomerId, providerUserId],
              },
            },
          ],
        },
      });

      await prisma.payment.deleteMany({
        where: {
          bookingId: {
            in: bookingIds,
          },
        },
      });

      await prisma.booking.deleteMany({
        where: {
          id: {
            in: bookingIds,
          },
        },
      });

      await prisma.event.deleteMany({
        where: {
          id: {
            in: eventIds,
          },
        },
      });

      await prisma.venue.deleteMany({
        where: {
          id: venueId,
        },
      });

      await prisma.provider.deleteMany({
        where: {
          id: providerId,
        },
      });

      await prisma.user.deleteMany({
        where: {
          id: {
            in: [customerId, otherCustomerId, providerUserId],
          },
        },
      });
    } finally {
      await prisma.$disconnect();
    }
  }
}

runTests().catch((error) => {
  console.error("Payment initiation test failed:", error);
  process.exitCode = 1;
});
