import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "../config/database";
import {
  BookingServiceError,
  completeBooking,
  getCustomerBookingById
} from "../services/booking.service";
import { createBookingReview } from "../services/review.service";

const EVENT_START = new Date("2027-03-01T10:00:00.000Z");
const EVENT_END = new Date("2027-03-01T16:00:00.000Z");
const BEFORE_END = new Date("2027-03-01T15:59:00.000Z");
const AFTER_END = new Date("2027-03-01T16:01:00.000Z");

describe("Booking completion integration", () => {
  const customerId = randomUUID();
  const providerUserId = randomUUID();
  const otherProviderUserId = randomUUID();
  const providerId = randomUUID();
  const otherProviderId = randomUUID();
  const venueId = randomUUID();
  const serviceId = randomUUID();
  const packageId = randomUUID();
  const eventId = randomUUID();
  const pendingEventId = randomUUID();
  const venueBookingId = randomUUID();
  const pendingBookingId = randomUUID();
  const serviceBookingId = randomUUID();
  const bookingIds = [venueBookingId, pendingBookingId, serviceBookingId];
  const userIds = [customerId, providerUserId, otherProviderUserId];

  function rejectsWith(statusCode: number) {
    return (error: unknown) =>
      error instanceof BookingServiceError && error.statusCode === statusCode;
  }

  before(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

    if (databaseUrl.pathname !== "/gather_pr16_test") {
      throw new Error("Tests must use gather_pr16_test");
    }

    await prisma.user.createMany({
      data: userIds.map((id) => ({
        id,
        firstName: "Completion",
        lastName: "Test",
        email: `${id}@example.test`,
        passwordHash: "TEST_ONLY_INVALID_HASH",
        role: id === customerId ? ("CUSTOMER" as const) : ("PROVIDER" as const)
      }))
    });
    await prisma.provider.createMany({
      data: [
        { id: providerId, userId: providerUserId, businessName: "Owner", status: "APPROVED" },
        { id: otherProviderId, userId: otherProviderUserId, businessName: "Other", status: "APPROVED" }
      ]
    });
    await prisma.venue.create({
      data: {
        id: venueId,
        providerId,
        name: "Completion Venue",
        description: "Venue for completion tests",
        type: "WEDDING_HALL",
        address: "Test Address",
        city: "Cairo",
        capacity: 100,
        price: 10000,
        currency: "EGP"
      }
    });
    await prisma.service.create({
      data: {
        id: serviceId,
        providerId,
        name: "Completion Photography",
        description: "Service for completion tests",
        category: "PHOTOGRAPHY",
        price: 1500,
        currency: "EGP"
      }
    });
    await prisma.servicePackage.create({
      data: {
        id: packageId,
        serviceId,
        name: "Two hours",
        price: 2000,
        currency: "EGP",
        durationMinutes: 120
      }
    });
    await prisma.event.createMany({
      data: [eventId, pendingEventId].map((id) => ({
        id,
        ownerId: customerId,
        title: "Completion Event",
        type: "WEDDING" as const,
        startDate: EVENT_START,
        endDate: EVENT_END,
        timeZone: "Africa/Cairo",
        city: "Cairo"
      }))
    });
    await prisma.booking.createMany({
      data: [
        { id: venueBookingId, eventId, venueId, status: "CONFIRMED" as const },
        { id: pendingBookingId, eventId: pendingEventId, venueId, status: "PENDING" as const },
        {
          id: serviceBookingId,
          eventId,
          servicePackageId: packageId,
          serviceDurationMinutes: 120,
          status: "CONFIRMED" as const
        }
      ].map((booking) => ({
        ...booking,
        totalPrice: 2000,
        currency: "EGP",
        scheduledAt: EVENT_START
      }))
    });
  });

  after(async () => {
    await prisma.review.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    await prisma.event.deleteMany({
      where: { id: { in: [eventId, pendingEventId] } }
    });
    await prisma.servicePackage.deleteMany({ where: { id: packageId } });
    await prisma.service.deleteMany({ where: { id: serviceId } });
    await prisma.venue.deleteMany({ where: { id: venueId } });
    await prisma.provider.deleteMany({
      where: { id: { in: [providerId, otherProviderId] } }
    });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it("refuses completion before the event has ended", async () => {
    await assert.rejects(
      completeBooking(venueBookingId, providerId, BEFORE_END),
      rejectsWith(409)
    );
  });

  it("hides the booking from another provider", async () => {
    await assert.rejects(
      completeBooking(venueBookingId, otherProviderId, AFTER_END),
      rejectsWith(404)
    );
  });

  it("refuses to complete a booking that was not confirmed", async () => {
    await assert.rejects(
      completeBooking(pendingBookingId, providerId, AFTER_END),
      rejectsWith(409)
    );
  });

  it("completes a booking once, then lets the customer review it", async () => {
    const booking = await completeBooking(venueBookingId, providerId, AFTER_END);
    assert.equal(booking.status, "COMPLETED");

    await assert.rejects(
      completeBooking(venueBookingId, providerId, AFTER_END),
      rejectsWith(409)
    );

    await createBookingReview(customerId, venueBookingId, {
      rating: 5,
      comment: "Excellent"
    });

    const stored = await getCustomerBookingById(venueBookingId, customerId);
    assert.equal(stored?.review?.rating, 5);
    assert.equal(stored?.review?.comment, "Excellent");
  });

  it("uses the service duration for a service booking", async () => {
    await assert.rejects(
      completeBooking(serviceBookingId, providerId, new Date("2027-03-01T11:59:00.000Z")),
      rejectsWith(409)
    );

    const booking = await completeBooking(
      serviceBookingId,
      providerId,
      new Date("2027-03-01T12:00:00.000Z")
    );
    assert.equal(booking.status, "COMPLETED");
  });
});
