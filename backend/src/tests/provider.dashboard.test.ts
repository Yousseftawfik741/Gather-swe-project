import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import request from "supertest";
import app from "../app";
import { prisma } from "../config/database";
import { generateAccessToken } from "../utils/token";

describe("Provider dashboard statistics", () => {
  const ownerId = randomUUID();
  const otherOwnerId = randomUUID();
  const customerId = randomUUID();

  const providerId = randomUUID();
  const otherProviderId = randomUUID();

  const venueId = randomUUID();
  const otherVenueId = randomUUID();

  const activeServiceId = randomUUID();
  const inactiveServiceId = randomUUID();
  const otherServiceId = randomUUID();

  const packageId = randomUUID();
  const otherPackageId = randomUUID();

  const eventIds: string[] = [];
  const bookingIds: string[] = [];

  const userIds = [ownerId, otherOwnerId, customerId];

  const providerIds = [providerId, otherProviderId];

  const serviceIds = [activeServiceId, inactiveServiceId, otherServiceId];

  const packageIds = [packageId, otherPackageId];

  const venueIds = [venueId, otherVenueId];

  const statuses = [
    "PENDING",
    "CONFIRMED",
    "REJECTED",
    "CANCELLATION_REQUESTED",
    "CANCELLED",
    "COMPLETED",
  ] as const;

  let databaseVerified = false;

  function dashboard(userId: string) {
    return request(app)
      .get("/api/providers/me/dashboard")
      .set("Cookie", `accessToken=${generateAccessToken(userId)}`);
  }

  async function createUser(id: string, role: "CUSTOMER" | "PROVIDER") {
    return prisma.user.create({
      data: {
        id,
        firstName: "Dashboard",
        lastName: "Test",
        email: `dashboard-${id}@example.com`,
        passwordHash: "test-hash",
        role,
        isActive: true,
      },
    });
  }

  async function createVenue(id: string, ownerProviderId: string) {
    return prisma.venue.create({
      data: {
        id,
        providerId: ownerProviderId,
        name: `Dashboard Venue ${id}`,
        description: "Dashboard integration test venue",
        type: "WEDDING_HALL",
        supportedEventTypes: ["WEDDING"],
        address: "Test Street",
        city: "Cairo",
        capacity: 300,
        price: 25000,
        currency: "EGP",
        isActive: true,
      },
    });
  }

  async function createService(
    id: string,
    ownerProviderId: string,
    isActive: boolean,
  ) {
    return prisma.service.create({
      data: {
        id,
        providerId: ownerProviderId,
        name: `Dashboard Service ${id}`,
        description: "Dashboard integration test service",
        category: "PHOTOGRAPHY",
        price: 5000,
        currency: "EGP",
        isActive,
      },
    });
  }

  async function createBooking(
    status: (typeof statuses)[number],
    resource: { venueId: string } | { servicePackageId: string },
    dayOffset: number,
  ) {
    const id = randomUUID();
    const eventId = randomUUID();

    eventIds.push(eventId);
    bookingIds.push(id);

    const scheduledAt = new Date(Date.UTC(2030, 0, 10 + dayOffset, 12));

    await prisma.event.create({
      data: {
        id: eventId,
        ownerId: customerId,
        title: `Provider Dashboard Test Event ${eventId}`,
        type: "WEDDING",
        startDate: new Date(scheduledAt.getTime() - 2 * 60 * 60 * 1000),
        endDate: new Date(scheduledAt.getTime() + 6 * 60 * 60 * 1000),
        timeZone: "Africa/Cairo",
        status: "PLANNING",
      },
    });

    return prisma.booking.create({
      data: {
        id,
        eventId,
        ...resource,
        status,
        totalPrice: 5000,
        currency: "EGP",
        scheduledAt,
      },
    });
  }

  before(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

    assert.equal(databaseUrl.hostname, "localhost");

    assert.equal(databaseUrl.pathname, "/gather_pr16_test");

    databaseVerified = true;

    process.env.JWT_SECRET = "GatherDevelopmentTestSecret123456789!";

    await createUser(ownerId, "PROVIDER");
    await createUser(otherOwnerId, "PROVIDER");
    await createUser(customerId, "CUSTOMER");

    await prisma.provider.create({
      data: {
        id: providerId,
        userId: ownerId,
        businessName: `Dashboard Provider ${providerId}`,
        status: "APPROVED",
      },
    });

    await prisma.provider.create({
      data: {
        id: otherProviderId,
        userId: otherOwnerId,
        businessName: `Other Provider ${otherProviderId}`,
        status: "APPROVED",
      },
    });

    await createVenue(venueId, providerId);

    await createVenue(otherVenueId, otherProviderId);

    await createService(activeServiceId, providerId, true);

    await createService(inactiveServiceId, providerId, false);

    await createService(otherServiceId, otherProviderId, true);

    await prisma.servicePackage.create({
      data: {
        id: packageId,
        serviceId: activeServiceId,
        name: "Dashboard Photography Package",
        description: "Test photography package",
        price: 5000,
        currency: "EGP",
        durationMinutes: 120,
        isActive: true,
      },
    });

    await prisma.servicePackage.create({
      data: {
        id: otherPackageId,
        serviceId: otherServiceId,
        name: "Other Photography Package",
        description: "Other provider test package",
        price: 5000,
        currency: "EGP",
        durationMinutes: 120,
        isActive: true,
      },
    });

    for (let index = 0; index < statuses.length; index++) {
      await createBooking(statuses[index], { venueId }, index);

      await createBooking(
        statuses[index],
        { servicePackageId: packageId },
        index + 6,
      );
    }

    await createBooking("PENDING", { venueId: otherVenueId }, 12);

    await createBooking("CONFIRMED", { servicePackageId: otherPackageId }, 13);
  });

  after(async () => {
    try {
      if (databaseVerified) {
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

        await prisma.servicePackage.deleteMany({
          where: {
            id: {
              in: packageIds,
            },
          },
        });

        await prisma.service.deleteMany({
          where: {
            id: {
              in: serviceIds,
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

        await prisma.provider.deleteMany({
          where: {
            id: {
              in: providerIds,
            },
          },
        });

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

  it("returns the authenticated provider dashboard", async () => {
    const response = await dashboard(ownerId);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    assert.equal(response.body.data.provider.id, providerId);
  });

  it("returns accurate venue statistics", async () => {
    const response = await dashboard(ownerId);

    assert.equal(response.status, 200);

    assert.deepEqual(response.body.data.summary.venues, {
      total: 1,
      active: 1,
      inactive: 0,
    });
  });

  it("returns accurate active and inactive service statistics", async () => {
    const response = await dashboard(ownerId);

    assert.equal(response.status, 200);

    assert.deepEqual(response.body.data.summary.services, {
      total: 2,
      active: 1,
      inactive: 1,
    });
  });

  it("counts venue and service package bookings together", async () => {
    const response = await dashboard(ownerId);

    assert.equal(response.status, 200);

    assert.equal(response.body.data.summary.bookings.total, 12);
  });

  for (const status of statuses) {
    it(`returns the correct ${status} booking count`, async () => {
      const response = await dashboard(ownerId);

      assert.equal(response.status, 200);

      assert.equal(response.body.data.summary.bookings[status], 2);
    });
  }

  it("returns consistent booking totals across all statuses", async () => {
    const response = await dashboard(ownerId);

    assert.equal(response.status, 200);

    const bookings = response.body.data.summary.bookings;

    const calculatedTotal = statuses.reduce(
      (total, status) => total + bookings[status],
      0,
    );

    assert.equal(calculatedTotal, 12);

    assert.equal(bookings.total, calculatedTotal);
  });

  it("excludes bookings belonging to another provider", async () => {
    const response = await dashboard(otherOwnerId);

    assert.equal(response.status, 200);

    assert.equal(response.body.data.provider.id, otherProviderId);

    assert.deepEqual(response.body.data.summary.bookings, {
      total: 2,
      PENDING: 1,
      CONFIRMED: 1,
      REJECTED: 0,
      CANCELLATION_REQUESTED: 0,
      CANCELLED: 0,
      COMPLETED: 0,
    });
  });

  it("isolates service statistics between providers", async () => {
    const response = await dashboard(otherOwnerId);

    assert.equal(response.status, 200);

    assert.deepEqual(response.body.data.summary.services, {
      total: 1,
      active: 1,
      inactive: 0,
    });
  });

  it("reflects service deactivation in dashboard statistics", async () => {
    await prisma.service.update({
      where: {
        id: activeServiceId,
      },
      data: {
        isActive: false,
      },
    });

    try {
      const response = await dashboard(ownerId);

      assert.equal(response.status, 200);

      assert.deepEqual(response.body.data.summary.services, {
        total: 2,
        active: 0,
        inactive: 2,
      });

      assert.equal(response.body.data.summary.bookings.total, 12);
    } finally {
      await prisma.service.update({
        where: {
          id: activeServiceId,
        },
        data: {
          isActive: true,
        },
      });
    }
  });

  it("reflects booking status changes in dashboard statistics", async () => {
    const booking = await prisma.booking.findFirstOrThrow({
      where: {
        id: {
          in: bookingIds,
        },
        venueId,
        status: "PENDING",
      },
    });

    await prisma.booking.update({
      where: {
        id: booking.id,
      },
      data: {
        status: "CONFIRMED",
      },
    });

    try {
      const response = await dashboard(ownerId);

      assert.equal(response.status, 200);

      const bookings = response.body.data.summary.bookings;

      assert.equal(bookings.PENDING, 1);
      assert.equal(bookings.CONFIRMED, 3);
      assert.equal(bookings.total, 12);
    } finally {
      await prisma.booking.update({
        where: {
          id: booking.id,
        },
        data: {
          status: "PENDING",
        },
      });
    }
  });

  it("preserves historical bookings when a service package is inactive", async () => {
    await prisma.servicePackage.update({
      where: {
        id: packageId,
      },
      data: {
        isActive: false,
      },
    });

    try {
      const response = await dashboard(ownerId);

      assert.equal(response.status, 200);

      assert.equal(response.body.data.summary.bookings.total, 12);
    } finally {
      await prisma.servicePackage.update({
        where: {
          id: packageId,
        },
        data: {
          isActive: true,
        },
      });
    }
  });
});
