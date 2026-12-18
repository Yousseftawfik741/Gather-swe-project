
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../config/database";
import {
  createBooking,
  respondToBooking
} from "../services/booking.service";
import {
  initiateBookingPayment,
  PaymentServiceError
} from "../services/payment.service";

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
  const paymentIds: string[] = [];

  const originalFetch = globalThis.fetch;

  const originalEnv = {
    PAYMOB_SECRET_KEY: process.env.PAYMOB_SECRET_KEY,
    PAYMOB_PUBLIC_KEY: process.env.PAYMOB_PUBLIC_KEY,
    PAYMOB_INTEGRATION_ID: process.env.PAYMOB_INTEGRATION_ID,
    PAYMOB_BASE_URL: process.env.PAYMOB_BASE_URL
  };

  process.env.PAYMOB_SECRET_KEY = "test-secret";
  process.env.PAYMOB_PUBLIC_KEY = "test-public";
  process.env.PAYMOB_INTEGRATION_ID = "12345";
  process.env.PAYMOB_BASE_URL = "https://accept.paymob.com";

  async function createConfirmedBooking(ownerId: string) {
    const eventId = randomUUID();
    const eventDay = 20 + eventIds.length * 2;

    const startDate = new Date(
      Date.UTC(2027, 2, eventDay, 10, 0, 0)
    );

    const endDate = new Date(
      Date.UTC(2027, 2, eventDay, 14, 0, 0)
    );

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
        city: "Cairo"
      }
    });

    const booking = await createBooking(ownerId, {
      eventId,
      venueId,
      scheduledAt: startDate.toISOString()
    });

    bookingIds.push(booking.id);

    const confirmed = await respondToBooking(
      booking.id,
      providerId,
      "CONFIRMED"
    );

    assert.equal(confirmed.status, "CONFIRMED");

    return booking.id;
  }

  function mockPaymobSuccess() {
    globalThis.fetch = async () => {
      return new Response(
        JSON.stringify({
          id: "test-intention-id",
          client_secret: "test-client-secret",
          intention_order_id: 987654321
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json"
          }
        }
      );
    };
  }

  try {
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
          id: otherCustomerId,
          firstName: "Other",
          lastName: "Customer",
          email: `${otherCustomerId}@example.test`,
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
        description: "Payment integration test",
        type: "WEDDING_HALL",
        supportedEventTypes: ["WEDDING"],
        address: "Test Address",
        city: "Cairo",
        capacity: 200,
        price: 5000,
        currency: "EGP"
      }
    });

    await assert.rejects(
      () => initiateBookingPayment({
        customerId,
        bookingId: randomUUID(),
        type: "FULL",
        phoneNumber: "12345"
      }),
      (error: unknown) =>
        error instanceof PaymentServiceError &&
        error.statusCode === 400
    );

    console.log("PASS: Reject invalid phone number");

    await assert.rejects(
      () => initiateBookingPayment({
        customerId: randomUUID(),
        bookingId: randomUUID(),
        type: "FULL",
        phoneNumber: "+201001234567"
      }),
      (error: unknown) =>
        error instanceof PaymentServiceError &&
        error.statusCode === 401
    );

    console.log("PASS: Reject unavailable customer");

    const otherBookingId = await createConfirmedBooking(
      otherCustomerId
    );

    await assert.rejects(
      () => initiateBookingPayment({
        customerId,
        bookingId: otherBookingId,
        type: "FULL",
        phoneNumber: "+201001234567"
      }),
      (error: unknown) =>
        error instanceof PaymentServiceError &&
        error.statusCode === 404
    );

    console.log("PASS: Prevent unauthorized booking payment");

    const unconfirmedEventId = randomUUID();
    eventIds.push(unconfirmedEventId);

    const unconfirmedStart = new Date(
      "2027-03-12T10:00:00.000Z"
    );

    await prisma.event.create({
      data: {
        id: unconfirmedEventId,
        ownerId: customerId,
        title: "Unconfirmed Payment Test",
        type: "WEDDING",
        startDate: unconfirmedStart,
        endDate: new Date("2027-03-12T14:00:00.000Z"),
        timeZone: "Africa/Cairo",
        city: "Cairo"
      }
    });

    const unconfirmedBooking = await createBooking(
      customerId,
      {
        eventId: unconfirmedEventId,
        venueId,
        scheduledAt: unconfirmedStart.toISOString()
      }
    );

    bookingIds.push(unconfirmedBooking.id);

    await assert.rejects(
      () => initiateBookingPayment({
        customerId,
        bookingId: unconfirmedBooking.id,
        type: "FULL",
        phoneNumber: "+201001234567"
      }),
      (error: unknown) =>
        error instanceof PaymentServiceError &&
        error.statusCode === 409
    );

    console.log("PASS: Reject unconfirmed booking");

    const successfulBookingId =
      await createConfirmedBooking(customerId);

    mockPaymobSuccess();

    const result = await initiateBookingPayment({
      customerId,
      bookingId: successfulBookingId,
      type: "FULL",
      phoneNumber: "+201001234567"
    });

    paymentIds.push(result.payment.id);

    assert.equal(result.payment.status, "PENDING");
    assert.equal(result.payment.type, "FULL");
    assert.equal(result.payment.currency, "EGP");
    assert.equal(Number(result.payment.amount), 5000);
    assert.equal(
      result.payment.providerIntentionId,
      "test-intention-id"
    );
    assert.equal(
      result.payment.providerOrderId,
      "987654321"
    );

    assert.ok(result.checkoutUrl.includes("unifiedcheckout"));
    assert.ok(result.checkoutUrl.includes("test-public"));

    console.log("PASS: Initiate successful Paymob payment");

    await assert.rejects(
      () => initiateBookingPayment({
        customerId,
        bookingId: successfulBookingId,
        type: "FULL",
        phoneNumber: "+201001234567"
      }),
      (error: unknown) =>
        error instanceof PaymentServiceError &&
        error.statusCode === 409
    );

    console.log("PASS: Prevent duplicate pending payment");

    const failedBookingId =
      await createConfirmedBooking(customerId);

    globalThis.fetch = async () => {
      return new Response(
        JSON.stringify({
          message: "Payment unavailable"
        }),
        { status: 500 }
      );
    };

    await assert.rejects(
      () => initiateBookingPayment({
        customerId,
        bookingId: failedBookingId,
        type: "FULL",
        phoneNumber: "+201001234567"
      }),
      (error: unknown) =>
        error instanceof PaymentServiceError &&
        error.statusCode === 502
    );

    const failedPayment = await prisma.payment.findFirstOrThrow({
      where: {
        bookingId: failedBookingId
      }
    });

    paymentIds.push(failedPayment.id);

    assert.equal(failedPayment.status, "FAILED");
    assert.ok(failedPayment.failureReason);

    console.log("PASS: Handle Paymob API failure");

    console.log("7 payment initiation scenarios completed.");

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
            { bookingId: { in: bookingIds } },
            {
              userId: {
                in: [
                  customerId,
                  otherCustomerId,
                  providerUserId
                ]
              }
            }
          ]
        }
      });

      await prisma.payment.deleteMany({
        where: {
          id: { in: paymentIds }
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
            in: [
              customerId,
              otherCustomerId,
              providerUserId
            ]
          }
        }
      });
    } finally {
      await prisma.$disconnect();
    }
  }
}

runTests().catch(error => {
  console.error("Payment initiation test failed:", error);
  process.exitCode = 1;
});
