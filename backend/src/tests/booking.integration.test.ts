import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../config/database";
import {
  BookingServiceError,
  createBooking,
  getCustomerBookings,
  getCustomerBookingById,
  getProviderBookings,
  getProviderBookingById,
  respondToBooking,
  requestBookingCancellation,
  respondToCancellation
} from "../services/booking.service";

async function runTests() {
  const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

  if (databaseUrl.pathname !== "/gather_pr16_test") {
    throw new Error("Tests must use gather_pr16_test");
  }

  const customerId = randomUUID();
  const otherCustomerId = randomUUID();
  const providerUserId = randomUUID();
  const otherProviderUserId = randomUUID();
  const providerId = randomUUID();
  const otherProviderId = randomUUID();
  const venueId = randomUUID();
  const serviceId = randomUUID();
  const packageId = randomUUID();

  const eventIds = [
    randomUUID(),
    randomUUID(),
    randomUUID(),
    randomUUID(),
    randomUUID()
  ];

  try {
    await prisma.user.createMany({
      data: [
        {
          id: customerId,
          firstName: "Test",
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
          firstName: "Test",
          lastName: "Provider",
          email: `${providerUserId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH",
          role: "PROVIDER"
        },
        {
          id: otherProviderUserId,
          firstName: "Other",
          lastName: "Provider",
          email: `${otherProviderUserId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH",
          role: "PROVIDER"
        }
      ]
    });

    await prisma.provider.createMany({
      data: [
        {
          id: providerId,
          userId: providerUserId,
          businessName: "Test Provider",
          status: "APPROVED"
        },
        {
          id: otherProviderId,
          userId: otherProviderUserId,
          businessName: "Other Provider",
          status: "APPROVED"
        }
      ]
    });

    await prisma.venue.create({
      data: {
        id: venueId,
        providerId,
        name: "Test Wedding Hall",
        description: "Integration test venue",
        type: "WEDDING_HALL",
        supportedEventTypes: ["WEDDING"],
        address: "Test Address",
        city: "Cairo",
        capacity: 200,
        price: 5000,
        currency: "EGP"
      }
    });

    await prisma.service.create({
      data: {
        id: serviceId,
        providerId,
        name: "Test Photography",
        description: "Integration test service",
        category: "PHOTOGRAPHY",
        price: 1500,
        currency: "EGP"
      }
    });

    await prisma.servicePackage.create({
      data: {
        id: packageId,
        serviceId,
        name: "Photography Package",
        price: 2000,
        currency: "EGP",
        durationMinutes: 120
      }
    });

    const eventDates = [
      [`${new Date().getUTCFullYear() + 1}-01-10T10:00:00.000Z`, `${new Date().getUTCFullYear() + 1}-01-10T14:00:00.000Z`],
      [`${new Date().getUTCFullYear() + 1}-01-10T12:00:00.000Z`, `${new Date().getUTCFullYear() + 1}-01-10T16:00:00.000Z`],
      [`${new Date().getUTCFullYear() + 1}-01-12T10:00:00.000Z`, `${new Date().getUTCFullYear() + 1}-01-12T14:00:00.000Z`],
      [`${new Date().getUTCFullYear() + 1}-01-12T11:00:00.000Z`, `${new Date().getUTCFullYear() + 1}-01-12T15:00:00.000Z`],
      [`${new Date().getUTCFullYear() + 1}-01-14T10:00:00.000Z`, `${new Date().getUTCFullYear() + 1}-01-14T14:00:00.000Z`]
    ];

    await prisma.event.createMany({
      data: eventIds.map((id, index) => ({
        id,
        ownerId: index === 4 ? otherCustomerId : customerId,
        title: `Test Wedding ${index + 1}`,
        type: "WEDDING",
        startDate: new Date(eventDates[index][0]),
        endDate: new Date(eventDates[index][1]),
        timeZone: "Africa/Cairo",
        city: "Cairo"
      }))
    });

    const venueInput = { eventId: eventIds[0], venueId, scheduledAt: eventDates[0][0] };
    await assert.rejects(() => createBooking(customerId, {
      ...venueInput, scheduledAt: "2020-01-01T00:00:00.000Z"
    }), /future/);
    await prisma.event.update({ where: { id: eventIds[0] }, data: { guestCount: 201 } });
    await assert.rejects(() => createBooking(customerId, venueInput), /capacity/);
    await prisma.event.update({ where: { id: eventIds[0] }, data: { guestCount: 200 } });

    const venueBooking = await createBooking(customerId, {
      eventId: eventIds[0],
      venueId,
      scheduledAt: `${new Date().getUTCFullYear() + 1}-01-10T10:00:00.000Z`
    });

    assert.equal(venueBooking.status, "PENDING");
    assert.equal(Number(venueBooking.totalPrice), 5000);
    assert.equal(venueBooking.currency, "EGP");

const venueBookingNotification =
  await prisma.notification.findFirst({
    where: {
      userId: providerUserId,
      bookingId: venueBooking.id,
      type: "BOOKING_REQUESTED"
    }
  });

assert.ok(venueBookingNotification);
assert.equal(venueBookingNotification.isRead, false);

console.log("PASS: Create venue booking notification");

    console.log("PASS: Create venue booking with database price");

    await assert.rejects(
      () => createBooking(customerId, {
        eventId: eventIds[1],
        venueId,
        scheduledAt: `${new Date().getUTCFullYear() + 1}-01-10T12:00:00.000Z`
      }),
      (error: unknown) =>
        error instanceof BookingServiceError &&
        error.statusCode === 409
    );

    console.log("PASS: Prevent overlapping venue bookings");

    const customerBookings = await getCustomerBookings(customerId);

    assert.equal(customerBookings.length, 1);
    assert.equal(customerBookings[0].id, venueBooking.id);

    console.log("PASS: Retrieve customer bookings");

    const customerBooking = await getCustomerBookingById(
      venueBooking.id,
      customerId
    );

    assert.equal(customerBooking?.id, venueBooking.id);

    console.log("PASS: Retrieve individual customer booking");

    const unauthorizedBooking = await getCustomerBookingById(
      venueBooking.id,
      otherCustomerId
    );

    assert.equal(unauthorizedBooking, null);

    console.log("PASS: Prevent unauthorized customer access");

    const providerBookings = await getProviderBookings(providerId);

    assert.equal(providerBookings.length, 1);

    console.log("PASS: Retrieve provider bookings");

    const providerBooking = await getProviderBookingById(
      venueBooking.id,
      otherProviderId
    );

    assert.equal(providerBooking, null);

    console.log("PASS: Prevent unauthorized provider access");

    await assert.rejects(
      () => respondToBooking(
        venueBooking.id,
        otherProviderId,
        "CONFIRMED"
      ),
      (error: unknown) =>
        error instanceof BookingServiceError &&
        error.statusCode === 404
    );

    console.log("PASS: Prevent unauthorized provider decision");

    await prisma.venue.update({ where: { id: venueId }, data: { capacity: 199 } });
    await assert.rejects(() => respondToBooking(venueBooking.id, providerId, "CONFIRMED"), /capacity/);
    await prisma.venue.update({ where: { id: venueId }, data: { capacity: 200 } });

    const confirmedBooking = await respondToBooking(
      venueBooking.id,
      providerId,
      "CONFIRMED"
    );

    assert.equal(confirmedBooking.status, "CONFIRMED");

const confirmedNotification =
  await prisma.notification.findFirst({
    where: {
      userId: customerId,
      bookingId: venueBooking.id,
      type: "BOOKING_CONFIRMED"
    }
  });

assert.ok(confirmedNotification);

console.log("PASS: Notify customer when booking is confirmed");

    console.log("PASS: Provider confirms booking");

    await assert.rejects(
      () => respondToBooking(
        venueBooking.id,
        providerId,
        "REJECTED"
      ),
      (error: unknown) =>
        error instanceof BookingServiceError &&
        error.statusCode === 409
    );

    console.log("PASS: Prevent repeated booking decisions");

    await assert.rejects(() => createBooking(customerId, {
      eventId: eventIds[2], servicePackageId: packageId, scheduledAt: eventDates[2][1]
    }), /within the event schedule/);

    const serviceBooking = await createBooking(customerId, {
      eventId: eventIds[2],
      servicePackageId: packageId,
      scheduledAt: `${new Date().getUTCFullYear() + 1}-01-12T10:00:00.000Z`
    });

    assert.equal(serviceBooking.status, "PENDING");
    assert.equal(Number(serviceBooking.totalPrice), 2000);
    assert.equal(serviceBooking.currency, "EGP");

    console.log("PASS: Create service package booking");

    await assert.rejects(
      () => createBooking(customerId, {
        eventId: eventIds[3],
        servicePackageId: packageId,
        scheduledAt: `${new Date().getUTCFullYear() + 1}-01-12T11:00:00.000Z`
      }),
      (error: unknown) =>
        error instanceof BookingServiceError &&
        error.statusCode === 409
    );

    console.log("PASS: Prevent overlapping service bookings");

    const rejectedBooking = await respondToBooking(
      serviceBooking.id,
      providerId,
      "REJECTED"
    );

    assert.equal(rejectedBooking.status, "REJECTED");

const rejectedNotification =
  await prisma.notification.findFirst({
    where: {
      userId: customerId,
      bookingId: serviceBooking.id,
      type: "BOOKING_REJECTED"
    }
  });

assert.ok(rejectedNotification);

console.log("PASS: Notify customer when booking is rejected");

    console.log("PASS: Provider rejects booking");

    const cancellation = await requestBookingCancellation(
      venueBooking.id,
      customerId,
      "Change of plans"
    );

    assert.equal(cancellation.status, "REQUESTED");

const cancellationRequestedNotification =
  await prisma.notification.findFirst({
    where: {
      userId: providerUserId,
      bookingId: venueBooking.id,
      type: "CANCELLATION_REQUESTED"
    }
  });

assert.ok(cancellationRequestedNotification);

console.log("PASS: Notify provider when cancellation is requested");

    console.log("PASS: Customer requests booking cancellation");

    const updatedBooking = await getCustomerBookingById(
      venueBooking.id,
      customerId
    );

    assert.equal(updatedBooking?.status, "CANCELLATION_REQUESTED");

    console.log("PASS: Update booking cancellation status");

    await assert.rejects(
      () => requestBookingCancellation(
        venueBooking.id,
        customerId,
        "Duplicate request"
      ),
      (error: unknown) =>
        error instanceof BookingServiceError &&
        error.statusCode === 409
    );

    console.log("PASS: Prevent duplicate pending cancellations");

    await assert.rejects(
      () => respondToCancellation(
        cancellation.id,
        otherProviderId,
        "COMPLETED"
      ),
      (error: unknown) =>
        error instanceof BookingServiceError &&
        error.statusCode === 404
    );

    console.log("PASS: Prevent unauthorized cancellation decisions");

    const rejectedCancellation = await respondToCancellation(
      cancellation.id,
      providerId,
      "PROVIDER_REJECTED",
      "Cancellation rejected"
    );

    assert.equal(rejectedCancellation.status, "PROVIDER_REJECTED");

const cancellationRejectedNotification =
  await prisma.notification.findFirst({
    where: {
      userId: customerId,
      bookingId: venueBooking.id,
      type: "CANCELLATION_REJECTED"
    }
  });

assert.ok(cancellationRejectedNotification);
console.log("PASS: Cancellation rejection notification");

    console.log("PASS: Provider rejects cancellation");

    const restoredBooking = await getCustomerBookingById(
      venueBooking.id,
      customerId
    );

    assert.equal(restoredBooking?.status, "CONFIRMED");

    console.log("PASS: Restore previous booking status");

    const secondCancellation = await requestBookingCancellation(
      venueBooking.id,
      customerId,
      "Final cancellation request"
    );

    const completedCancellation = await respondToCancellation(
      secondCancellation.id,
      providerId,
      "COMPLETED",
      "Cancellation approved"
    );

    assert.equal(completedCancellation.status, "COMPLETED");

const cancellationApprovedNotification =
  await prisma.notification.findFirst({
    where: {
      userId: customerId,
      bookingId: venueBooking.id,
      type: "CANCELLATION_APPROVED"
    }
  });

assert.ok(cancellationApprovedNotification);
console.log("PASS: Cancellation approval notification");

    assert.ok(completedCancellation.completedAt);

    console.log("PASS: Complete booking cancellation");

    const cancelledBooking = await getCustomerBookingById(
      venueBooking.id,
      customerId
    );

    assert.equal(cancelledBooking?.status, "CANCELLED");

    console.log("PASS: Update booking to cancelled");

    await assert.rejects(
      () => respondToCancellation(
        secondCancellation.id,
        providerId,
        "COMPLETED"
      ),
      (error: unknown) =>
        error instanceof BookingServiceError &&
        error.statusCode === 409
    );

    console.log("PASS: Prevent repeated cancellation decisions");

    const otherCustomerBookings = await getCustomerBookings(otherCustomerId);

    assert.equal(otherCustomerBookings.length, 0);

    console.log("PASS: Isolate customer booking records");

    const concurrentEventIds = [randomUUID(), randomUUID()];

    eventIds.push(...concurrentEventIds);

    await prisma.event.createMany({
      data: concurrentEventIds.map((id, index) => ({
        id,
        ownerId: index === 0 ? customerId : otherCustomerId,
        title: `Concurrent Test Wedding ${index + 1}`,
        type: "WEDDING",
        startDate: new Date(`${new Date().getUTCFullYear() + 1}-02-10T10:00:00.000Z`),
        endDate: new Date(`${new Date().getUTCFullYear() + 1}-02-10T14:00:00.000Z`),
        timeZone: "Africa/Cairo",
        city: "Cairo"
      }))
    });

    function getSuccessfulResult<T>(
      results: PromiseSettledResult<T>[]
    ): T {
      const successful = results.filter(
        (result): result is PromiseFulfilledResult<T> =>
          result.status === "fulfilled"
      );

      const failed = results.filter(
        (result): result is PromiseRejectedResult =>
          result.status === "rejected"
      );

      assert.equal(successful.length, 1);
      assert.equal(failed.length, 1);

      assert.ok(
  failed[0].reason instanceof BookingServiceError,
  String(failed[0].reason)
);

      assert.equal(failed[0].reason.statusCode, 409);

      return successful[0].value;
    }

    const concurrentBookings = await Promise.allSettled([
      createBooking(customerId, {
        eventId: concurrentEventIds[0],
        venueId,
        scheduledAt: `${new Date().getUTCFullYear() + 1}-02-10T10:00:00.000Z`
      }),
      createBooking(otherCustomerId, {
        eventId: concurrentEventIds[1],
        venueId,
        scheduledAt: `${new Date().getUTCFullYear() + 1}-02-10T10:00:00.000Z`
      })
    ]);

    const winningBooking =
      getSuccessfulResult(concurrentBookings);

    const bookingCount = await prisma.booking.count({
      where: {
        eventId: {
          in: concurrentEventIds
        },
        venueId
      }
    });

    assert.equal(bookingCount, 1);

    console.log("PASS: Prevent simultaneous venue bookings");

    const concurrentDecisions = await Promise.allSettled([
      respondToBooking(
        winningBooking.id,
        providerId,
        "CONFIRMED"
      ),
      respondToBooking(
        winningBooking.id,
        providerId,
        "CONFIRMED"
      )
    ]);

const concurrentConfirmedBooking =
  getSuccessfulResult(concurrentDecisions);

assert.equal(concurrentConfirmedBooking.status, "CONFIRMED");
    const storedConfirmedBooking =
      await prisma.booking.findUniqueOrThrow({
        where: {
          id: winningBooking.id
        }
      });

    assert.equal(
      storedConfirmedBooking.status,
      "CONFIRMED"
    );

    console.log("PASS: Prevent simultaneous booking decisions");

    const winningCustomerId =
      winningBooking.eventId === concurrentEventIds[0]
        ? customerId
        : otherCustomerId;

    const concurrentCancellations = await Promise.allSettled([
      requestBookingCancellation(
        winningBooking.id,
        winningCustomerId,
        "First cancellation request"
      ),
      requestBookingCancellation(
        winningBooking.id,
        winningCustomerId,
        "Second cancellation request"
      )
    ]);

    const winningCancellation =
      getSuccessfulResult(concurrentCancellations);

    const cancellationCount =
      await prisma.bookingCancellation.count({
        where: {
          bookingId: winningBooking.id,
          status: "REQUESTED"
        }
      });

    assert.equal(cancellationCount, 1);

    const pendingCancellationBooking =
      await prisma.booking.findUniqueOrThrow({
        where: {
          id: winningBooking.id
        }
      });

    assert.equal(
      pendingCancellationBooking.status,
      "CANCELLATION_REQUESTED"
    );

    console.log("PASS: Prevent simultaneous cancellation requests");

    const concurrentCancellationDecisions =
      await Promise.allSettled([
        respondToCancellation(
          winningCancellation.id,
          providerId,
          "COMPLETED"
        ),
        respondToCancellation(
          winningCancellation.id,
          providerId,
          "PROVIDER_REJECTED"
        )
      ]);

    const finalCancellation =
      getSuccessfulResult(concurrentCancellationDecisions);

    const finalBooking =
      await prisma.booking.findUniqueOrThrow({
        where: {
          id: winningBooking.id
        }
      });

    const storedCancellation =
      await prisma.bookingCancellation.findUniqueOrThrow({
        where: {
          id: winningCancellation.id
        }
      });

    assert.equal(
      storedCancellation.status,
      finalCancellation.status
    );

    assert.equal(
      finalBooking.status,
      finalCancellation.status === "COMPLETED"
        ? "CANCELLED"
        : "CONFIRMED"
    );

    console.log("PASS: Prevent simultaneous cancellation decisions");

    console.log("All 26 booking integration tests passed!");

  } finally {
    await prisma.bookingCancellation.deleteMany({
      where: {
        booking: {
          eventId: {
            in: eventIds
          }
        }
      }
    });

await prisma.notification.deleteMany({
  where: {
    userId: {
      in: [
        customerId,
        otherCustomerId,
        providerUserId,
        otherProviderUserId
      ]
    }
  }
});

    await prisma.booking.deleteMany({
      where: {
        eventId: {
          in: eventIds
        }
      }
    });

    await prisma.event.deleteMany({
      where: {
        id: {
          in: eventIds
        }
      }
    });

    await prisma.servicePackage.deleteMany({
      where: { id: packageId }
    });

    await prisma.service.deleteMany({
      where: { id: serviceId }
    });

    await prisma.venue.deleteMany({
      where: { id: venueId }
    });

    await prisma.provider.deleteMany({
      where: {
        id: {
          in: [providerId, otherProviderId]
        }
      }
    });

    await prisma.user.deleteMany({
      where: {
        id: {
          in: [
            customerId,
            otherCustomerId,
            providerUserId,
            otherProviderUserId
          ]
        }
      }
    });
  }
}

runTests()
  .catch((error) => {
    console.error("Booking integration test failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
