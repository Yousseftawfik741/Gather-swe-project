import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import request from "supertest";
import app from "../app";
import { prisma } from "../config/database";
import { generateAccessToken } from "../utils/token";

describe("Venue management edge cases", () => {
  const suffix = randomUUID();
  const city = `Venue Edge ${suffix}`;

  const userIds: string[] = [];
  const providerIds: string[] = [];
  const venueIds: string[] = [];
  const eventIds: string[] = [];
  const bookingIds: string[] = [];

  let providerId: string;
  let ownerToken: string;
  let customerId: string;
  let firstVenueId: string;
  let secondVenueId: string;
  let thirdVenueId: string;
  let bookingVenueId: string;

  const bookingStatuses = [
    "PENDING",
    "CONFIRMED",
    "REJECTED",
    "CANCELLATION_REQUESTED",
    "CANCELLED",
    "COMPLETED",
  ] as const;

  function cookie(token: string): string {
    return `accessToken=${token}`;
  }

  async function createVenue(name: string, currency = "USD") {
    const venue = await prisma.venue.create({
      data: {
        providerId,
        name,
        description: "Venue edge-case test fixture",
        type: "WEDDING_HALL",
        supportedEventTypes: ["WEDDING", "BIRTHDAY"],
        address: "123 Edge Test Street",
        city,
        capacity: 300,
        price: 25000,
        currency,
        createdAt: new Date("2026-01-01T10:00:00Z"),
      },
    });

    venueIds.push(venue.id);

    return venue;
  }

  async function listVenues(query: Record<string, string> = {}) {
    return request(app)
      .get("/api/venues")
      .query({
        city,
        ...query,
      });
  }

  async function getBookingSnapshot() {
    return prisma.booking.findMany({
      where: {
        id: {
          in: bookingIds,
        },
      },
      orderBy: {
        id: "asc",
      },
    });
  }

  before(async () => {
    const databaseUrl = process.env.DATABASE_URL;

    assert.ok(databaseUrl, "Test database URL is required");

    const url = new URL(databaseUrl);

    assert.equal(url.hostname, "localhost");
    assert.equal(url.pathname, "/gather_pr16_test");

    process.env.JWT_SECRET = "GatherDevelopmentTestSecret123456789!";

    const owner = await prisma.user.create({
      data: {
        firstName: "Venue",
        lastName: "EdgeOwner",
        email: `venue-edge-owner-${suffix}@example.com`,
        passwordHash: "test-hash",
        role: "PROVIDER",
      },
    });

    userIds.push(owner.id);

    ownerToken = generateAccessToken(owner.id);

    const customer = await prisma.user.create({
      data: {
        firstName: "Venue",
        lastName: "EdgeCustomer",
        email: `venue-edge-customer-${suffix}@example.com`,
        passwordHash: "test-hash",
        role: "CUSTOMER",
      },
    });

    userIds.push(customer.id);

    customerId = customer.id;

    const provider = await prisma.provider.create({
      data: {
        userId: owner.id,
        businessName: `Edge Provider ${suffix}`,
        status: "APPROVED",
      },
    });

    providerIds.push(provider.id);

    providerId = provider.id;

    const firstVenue = await createVenue(`Equal Price Hall ${suffix}`);

    firstVenueId = firstVenue.id;

    const secondVenue = await createVenue(`Equal Price Hall ${suffix}`);

    secondVenueId = secondVenue.id;

    const thirdVenue = await createVenue(`Equal Price Hall ${suffix}`);

    thirdVenueId = thirdVenue.id;

    const bookingVenue = await createVenue(
      `Booking History Hall ${suffix}`,
      "EGP",
    );

    bookingVenueId = bookingVenue.id;

    for (const [index, status] of bookingStatuses.entries()) {
      const startDate = new Date(
        Date.now() + (index + 10) * 24 * 60 * 60 * 1000,
      );

      const endDate = new Date(startDate.getTime() + 4 * 60 * 60 * 1000);

      const event = await prisma.event.create({
        data: {
          ownerId: customerId,
          title: `Venue Edge Event ${status} ${suffix}`,
          type: "WEDDING",
          startDate,
          endDate,
          timeZone: "Africa/Cairo",
          city,
          status: "PLANNING",
        },
      });

      eventIds.push(event.id);

      const booking = await prisma.booking.create({
        data: {
          eventId: event.id,
          venueId: bookingVenueId,
          status,
          totalPrice: 25000,
          currency: "EGP",
          scheduledAt: startDate,
        },
      });

      bookingIds.push(booking.id);
    }
  });

  after(async () => {
    try {
      if (bookingIds.length > 0) {
        await prisma.booking.deleteMany({
          where: {
            id: {
              in: bookingIds,
            },
          },
        });
      }

      if (eventIds.length > 0) {
        await prisma.event.deleteMany({
          where: {
            id: {
              in: eventIds,
            },
          },
        });
      }

      if (venueIds.length > 0) {
        await prisma.venueImage.deleteMany({
          where: {
            venueId: {
              in: venueIds,
            },
          },
        });

        await prisma.venue.deleteMany({
          where: {
            id: {
              in: venueIds,
            },
          },
        });
      }

      if (providerIds.length > 0) {
        await prisma.provider.deleteMany({
          where: {
            id: {
              in: providerIds,
            },
          },
        });
      }

      if (userIds.length > 0) {
        await prisma.user.deleteMany({
          where: {
            id: {
              in: userIds,
            },
          },
        });
      }
    } finally {
      await prisma.$disconnect();
    }
  });

  it("sorts equal prices using a deterministic identifier order", async () => {
    const response = await listVenues({
      search: "Equal Price Hall",
      sort: "price_asc",
    });

    assert.equal(response.status, 200);

    const expected = [firstVenueId, secondVenueId, thirdVenueId].sort();

    const actual = response.body.data.venues.map(
      (venue: { id: string }) => venue.id,
    );

    assert.deepEqual(actual, expected);
  });

  it("preserves deterministic ordering for equal descending prices", async () => {
    const response = await listVenues({
      search: "Equal Price Hall",
      sort: "price_desc",
    });

    assert.equal(response.status, 200);

    const expected = [firstVenueId, secondVenueId, thirdVenueId].sort();

    assert.deepEqual(
      response.body.data.venues.map((venue: { id: string }) => venue.id),
      expected,
    );
  });

  it("sorts equal capacities deterministically", async () => {
    const response = await listVenues({
      search: "Equal Price Hall",
      sort: "capacity_asc",
    });

    assert.equal(response.status, 200);

    assert.deepEqual(
      response.body.data.venues.map((venue: { id: string }) => venue.id),
      [firstVenueId, secondVenueId, thirdVenueId].sort(),
    );
  });

  it("sorts equal venue names deterministically", async () => {
    const response = await listVenues({
      search: "Equal Price Hall",
      sort: "name_asc",
    });

    assert.equal(response.status, 200);

    assert.deepEqual(
      response.body.data.venues.map((venue: { id: string }) => venue.id),
      [firstVenueId, secondVenueId, thirdVenueId].sort(),
    );
  });

  it("sorts identical creation timestamps deterministically", async () => {
    const response = await listVenues({
      search: "Equal Price Hall",
      sort: "newest",
    });

    assert.equal(response.status, 200);

    assert.deepEqual(
      response.body.data.venues.map((venue: { id: string }) => venue.id),
      [firstVenueId, secondVenueId, thirdVenueId].sort().reverse(),
    );
  });

  it("paginates equal-price venues without duplicates", async () => {
    const responses = await Promise.all(
      ["1", "2", "3"].map((page) =>
        listVenues({
          search: "Equal Price Hall",
          sort: "price_asc",
          page,
          limit: "1",
        }),
      ),
    );

    for (const response of responses) {
      assert.equal(response.status, 200);

      assert.equal(response.body.data.venues.length, 1);

      assert.equal(response.body.data.pagination.total, 3);

      assert.equal(response.body.data.pagination.totalPages, 3);
    }

    const actual = responses.map((response) => response.body.data.venues[0].id);

    assert.deepEqual(
      actual,
      [firstVenueId, secondVenueId, thirdVenueId].sort(),
    );

    assert.equal(new Set(actual).size, 3);
  });

  it("returns consistent ordering across repeated requests", async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        listVenues({
          search: "Equal Price Hall",
          sort: "price_asc",
        }),
      ),
    );

    const expected = [firstVenueId, secondVenueId, thirdVenueId].sort();

    for (const response of responses) {
      assert.equal(response.status, 200);

      assert.deepEqual(
        response.body.data.venues.map((venue: { id: string }) => venue.id),
        expected,
      );
    }
  });

  it("preserves non-default currency during a partial update", async () => {
    const response = await request(app)
      .patch(`/api/venues/${firstVenueId}`)
      .set("Cookie", cookie(ownerToken))
      .send({
        capacity: 450,
      });

    assert.equal(response.status, 200);

    assert.equal(response.body.data.venue.currency, "USD");

    const venue = await prisma.venue.findUnique({
      where: {
        id: firstVenueId,
      },
    });

    assert.ok(venue);
    assert.equal(venue.currency, "USD");
    assert.equal(venue.capacity, 450);

    assert.deepEqual(venue.supportedEventTypes, ["WEDDING", "BIRTHDAY"]);

    assert.equal(Number(venue.price), 25000);
  });

  it("normalizes explicitly updated currency", async () => {
    const response = await request(app)
      .patch(`/api/venues/${secondVenueId}`)
      .set("Cookie", cookie(ownerToken))
      .send({
        currency: " eur ",
      });

    assert.equal(response.status, 200);

    assert.equal(response.body.data.venue.currency, "EUR");

    const venue = await prisma.venue.findUnique({
      where: {
        id: secondVenueId,
      },
    });

    assert.ok(venue);
    assert.equal(venue.currency, "EUR");
  });

  it("allows explicit clearing of supported event types", async () => {
    const response = await request(app)
      .patch(`/api/venues/${thirdVenueId}`)
      .set("Cookie", cookie(ownerToken))
      .send({
        supportedEventTypes: [],
      });

    assert.equal(response.status, 200);

    assert.deepEqual(response.body.data.venue.supportedEventTypes, []);

    const venue = await prisma.venue.findUnique({
      where: {
        id: thirdVenueId,
      },
    });

    assert.ok(venue);

    assert.deepEqual(venue.supportedEventTypes, []);

    assert.equal(venue.currency, "USD");
  });

  it("preserves all six booking statuses during venue deactivation and reactivation", async () => {
    const before = await getBookingSnapshot();

    assert.equal(before.length, 6);

    assert.deepEqual(
      before.map((booking) => booking.status).sort(),
      [...bookingStatuses].sort(),
    );

    const deactivation = await request(app)
      .delete(`/api/venues/${bookingVenueId}`)
      .set("Cookie", cookie(ownerToken));

    assert.equal(deactivation.status, 200);

    assert.equal(deactivation.body.data.venue.isActive, false);

    const hidden = await request(app).get(`/api/venues/${bookingVenueId}`);

    assert.equal(hidden.status, 404);

    const afterDeactivation = await getBookingSnapshot();

    assert.deepEqual(afterDeactivation, before);

    const inactiveVenue = await prisma.venue.findUnique({
      where: {
        id: bookingVenueId,
      },
      include: {
        bookings: true,
      },
    });

    assert.ok(inactiveVenue);
    assert.equal(inactiveVenue.isActive, false);
    assert.equal(inactiveVenue.bookings.length, 6);

    const reactivation = await request(app)
      .patch(`/api/venues/${bookingVenueId}/reactivate`)
      .set("Cookie", cookie(ownerToken));

    assert.equal(reactivation.status, 200);

    assert.equal(reactivation.body.data.venue.isActive, true);

    const visible = await request(app).get(`/api/venues/${bookingVenueId}`);

    assert.equal(visible.status, 200);

    const afterReactivation = await getBookingSnapshot();

    assert.deepEqual(afterReactivation, before);

    const activeVenue = await prisma.venue.findUnique({
      where: {
        id: bookingVenueId,
      },
      include: {
        bookings: true,
      },
    });

    assert.ok(activeVenue);
    assert.equal(activeVenue.isActive, true);
    assert.equal(activeVenue.bookings.length, 6);
  });

  it("preserves linked events after venue status changes", async () => {
    const events = await prisma.event.findMany({
      where: {
        id: {
          in: eventIds,
        },
      },
      include: {
        bookings: true,
      },
    });

    assert.equal(events.length, 6);

    for (const event of events) {
      assert.equal(event.ownerId, customerId);
      assert.equal(event.status, "PLANNING");
      assert.equal(event.bookings.length, 1);

      assert.equal(event.bookings[0].venueId, bookingVenueId);
    }
  });
});
