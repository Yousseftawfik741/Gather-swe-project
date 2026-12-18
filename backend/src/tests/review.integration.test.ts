
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "../config/database";
import {
  createBookingReview,
  deleteCustomerReview,
  getVenueRatingStatistics,
  listCustomerReviews,
  ReviewServiceError,
  updateCustomerReview,
} from "../services/review.service";

describe("Reviews integration", () => {
  const suffix = randomUUID();
  const customerId = randomUUID();
  const otherCustomerId = randomUUID();
  const providerUserId = randomUUID();
  const providerId = randomUUID();
  const venueId = randomUUID();
  const eventId = randomUUID();
  const bookingId = randomUUID();
  const incompleteEventId = randomUUID();
  const incompleteBookingId = randomUUID();

  before(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

    if (databaseUrl.pathname !== "/gather_pr16_test") {
      throw new Error("Reviews tests must use gather_pr16_test");
    }

    await prisma.user.createMany({
      data: [
        {
          id: customerId,
          firstName: "Review",
          lastName: "Customer",
          email: `review-customer-${suffix}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH",
        },
        {
          id: otherCustomerId,
          firstName: "Other",
          lastName: "Customer",
          email: `review-other-${suffix}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH",
        },
        {
          id: providerUserId,
          firstName: "Review",
          lastName: "Provider",
          email: `review-provider-${suffix}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH",
          role: "PROVIDER",
        },
      ],
    });

    await prisma.provider.create({
      data: {
        id: providerId,
        userId: providerUserId,
        businessName: "Review Integration Provider",
        status: "APPROVED",
      },
    });

    await prisma.venue.create({
      data: {
        id: venueId,
        providerId,
        name: "Review Integration Venue",
        description: "Venue for review integration tests",
        type: "WEDDING_HALL",
        address: "Review Test Address",
        city: "Cairo",
        capacity: 100,
        price: 10000,
        currency: "EGP",
      },
    });

    await prisma.event.createMany({
      data: [
        {
          id: eventId,
          ownerId: customerId,
          title: "Completed Review Event",
          type: "WEDDING",
          startDate: new Date("2027-02-01T10:00:00.000Z"),
          timeZone: "Africa/Cairo",
          city: "Cairo",
        },
        {
          id: incompleteEventId,
          ownerId: customerId,
          title: "Incomplete Review Event",
          type: "WEDDING",
          startDate: new Date("2027-02-02T10:00:00.000Z"),
          timeZone: "Africa/Cairo",
          city: "Cairo",
        },
      ],
    });

    await prisma.booking.createMany({
      data: [
        {
          id: bookingId,
          eventId,
          venueId,
          status: "COMPLETED",
          totalPrice: 10000,
          currency: "EGP",
          scheduledAt: new Date("2027-02-01T10:00:00.000Z"),
        },
        {
          id: incompleteBookingId,
          eventId: incompleteEventId,
          venueId,
          status: "CONFIRMED",
          totalPrice: 10000,
          currency: "EGP",
          scheduledAt: new Date("2027-02-02T10:00:00.000Z"),
        },
      ],
    });
  });

  after(async () => {
    await prisma.review.deleteMany({
      where: { bookingId: { in: [bookingId, incompleteBookingId] } },
    });

    await prisma.booking.deleteMany({
      where: { id: { in: [bookingId, incompleteBookingId] } },
    });

    await prisma.event.deleteMany({
      where: { id: { in: [eventId, incompleteEventId] } },
    });

    await prisma.venue.deleteMany({ where: { id: venueId } });
    await prisma.provider.deleteMany({ where: { id: providerId } });

    await prisma.user.deleteMany({
      where: {
        id: { in: [customerId, otherCustomerId, providerUserId] },
      },
    });
  });

  it("creates a review for an owned completed booking", async () => {
    const review = await createBookingReview(customerId, bookingId, {
      rating: 5,
      comment: "Excellent venue",
    });

    assert.equal(review.bookingId, bookingId);
    assert.equal(review.userId, customerId);
    assert.equal(review.rating, 5);
  });

  it("rejects reviews for bookings that are not completed", async () => {
    await assert.rejects(
      () =>
        createBookingReview(customerId, incompleteBookingId, {
          rating: 4,
        }),
      (error: unknown) =>
        error instanceof ReviewServiceError && error.statusCode === 409,
    );
  });

  it("prevents another customer from reviewing the booking", async () => {
    await assert.rejects(
      () =>
        createBookingReview(otherCustomerId, bookingId, {
          rating: 4,
        }),
      (error: unknown) =>
        error instanceof ReviewServiceError && error.statusCode === 404,
    );
  });

  it("prevents a second review for the same booking", async () => {
    await assert.rejects(
      () =>
        createBookingReview(customerId, bookingId, {
          rating: 3,
        }),
      (error: unknown) =>
        error instanceof ReviewServiceError && error.statusCode === 409,
    );
  });

  it("allows the owner to update a review", async () => {
    const existing = await prisma.review.findUniqueOrThrow({
      where: { bookingId },
    });

    const updated = await updateCustomerReview(customerId, existing.id, {
      rating: 4,
      comment: "Updated review",
    });

    assert.equal(updated.rating, 4);
    assert.equal(updated.comment, "Updated review");
  });

  it("does not allow another customer to update the review", async () => {
    const existing = await prisma.review.findUniqueOrThrow({
      where: { bookingId },
    });

    await assert.rejects(
      () =>
        updateCustomerReview(otherCustomerId, existing.id, {
          rating: 1,
        }),
      (error: unknown) =>
        error instanceof ReviewServiceError && error.statusCode === 404,
    );
  });

  it("returns paginated customer reviews", async () => {
    const result = await listCustomerReviews(customerId, {
      page: 1,
      limit: 10,
    });

    assert.equal(result.pagination.total, 1);
    assert.equal(result.reviews[0].bookingId, bookingId);
  });

  it("updates venue rating statistics", async () => {
    const stats = await getVenueRatingStatistics(venueId);

    assert.equal(stats.averageRating, 4);
    assert.equal(stats.reviewCount, 1);
  });

  it("deletes only the customer's review and preserves the booking", async () => {
    const existing = await prisma.review.findUniqueOrThrow({
      where: { bookingId },
    });

    const result = await deleteCustomerReview(customerId, existing.id);

    assert.equal(result.deleted, true);

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { payments: true },
    });

    assert.ok(booking);
    assert.equal(booking.status, "COMPLETED");
  });
});
