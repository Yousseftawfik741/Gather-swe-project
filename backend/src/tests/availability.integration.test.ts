
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import request from "supertest";
import app from "../app";
import { prisma } from "../config/database";
import { generateAccessToken } from "../utils/token";

describe("Advanced availability integration", () => {
  const suffix = randomUUID();
  const userIds: string[] = [];
  const providerIds: string[] = [];
  const venueIds: string[] = [];
  const serviceIds: string[] = [];

  const missingId = randomUUID();

  let ownerToken: string;
  let otherToken: string;
  let pendingToken: string;
  let customerToken: string;

  let venueId: string;
  let serviceId: string;

  let venueExceptionId: string;
  let serviceExceptionId: string;

  function cookie(token: string): string {
    return `accessToken=${token}`;
  }

  async function createUser(
    label: string,
    role: "CUSTOMER" | "PROVIDER",
  ) {
    const user = await prisma.user.create({
      data: {
        firstName: "Availability",
        lastName: label,
        email: `${label}-${suffix}@example.com`,
        passwordHash: "test-hash",
        role,
      },
    });

    userIds.push(user.id);
    return user;
  }

  async function createProvider(
    userId: string,
    label: string,
    status: "APPROVED" | "PENDING",
  ) {
    const provider = await prisma.provider.create({
      data: {
        userId,
        businessName: `${label} ${suffix}`,
        status,
      },
    });

    providerIds.push(provider.id);
    return provider;
  }

  before(async () => {
    const databaseUrl = process.env.DATABASE_URL;

    assert.ok(databaseUrl, "Test database URL is required");

    const url = new URL(databaseUrl);

    assert.equal(url.hostname, "localhost");
    assert.equal(url.pathname, "/gather_pr16_test");

    process.env.JWT_SECRET =
      "GatherDevelopmentTestSecret123456789!";

    const owner = await createUser("owner", "PROVIDER");
    const other = await createUser("other", "PROVIDER");
    const pending = await createUser("pending", "PROVIDER");
    const customer = await createUser("customer", "CUSTOMER");

    ownerToken = generateAccessToken(owner.id);
    otherToken = generateAccessToken(other.id);
    pendingToken = generateAccessToken(pending.id);
    customerToken = generateAccessToken(customer.id);

    const ownerProvider = await createProvider(
      owner.id,
      "Owner",
      "APPROVED",
    );

    const otherProvider = await createProvider(
      other.id,
      "Other",
      "APPROVED",
    );

    await createProvider(
      pending.id,
      "Pending",
      "PENDING",
    );

    const venue = await prisma.venue.create({
      data: {
        providerId: ownerProvider.id,
        name: `Availability Venue ${suffix}`,
        description: "Availability integration test venue",
        type: "WEDDING_HALL",
        supportedEventTypes: ["WEDDING", "BIRTHDAY"],
        address: "123 Test Street",
        city: "Cairo",
        capacity: 200,
        price: 15000,
        currency: "EGP",
      },
    });

    venueId = venue.id;
    venueIds.push(venue.id);

    const service = await prisma.service.create({
      data: {
        providerId: ownerProvider.id,
        name: `Availability Service ${suffix}`,
        description: "Availability integration test service",
        category: "PHOTOGRAPHY",
        supportedEventTypes: ["WEDDING", "BIRTHDAY"],
        price: 5000,
        currency: "EGP",
      },
    });

    serviceId = service.id;
    serviceIds.push(service.id);

    const otherVenue = await prisma.venue.create({
      data: {
        providerId: otherProvider.id,
        name: `Other Venue ${suffix}`,
        description: "Other provider test venue",
        type: "WEDDING_HALL",
        supportedEventTypes: ["WEDDING"],
        address: "456 Test Street",
        city: "Cairo",
        capacity: 100,
        price: 10000,
        currency: "EGP",
      },
    });

    venueIds.push(otherVenue.id);
  });

  after(async () => {
    if (venueIds.length > 0) {
      await prisma.venueAvailabilityException.deleteMany({
        where: { venueId: { in: venueIds } },
      });

      await prisma.venueAvailability.deleteMany({
        where: { venueId: { in: venueIds } },
      });

      await prisma.venue.deleteMany({
        where: { id: { in: venueIds } },
      });
    }

    if (serviceIds.length > 0) {
      await prisma.serviceAvailabilityException.deleteMany({
        where: { serviceId: { in: serviceIds } },
      });

      await prisma.serviceAvailability.deleteMany({
        where: { serviceId: { in: serviceIds } },
      });

      await prisma.service.deleteMany({
        where: { id: { in: serviceIds } },
      });
    }

    if (providerIds.length > 0) {
      await prisma.provider.deleteMany({
        where: { id: { in: providerIds } },
      });
    }

    if (userIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: userIds } },
      });
    }
  });

  it("returns public venue availability", async () => {
    const response = await request(app)
      .get(`/api/venues/${venueId}/availability`)
      .query({
        startAt: "2026-12-20T08:00:00+02:00",
        endAt: "2026-12-20T16:00:00+02:00",
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.timeZone, "Africa/Cairo");
    assert.equal(response.body.data.bookingConflictsIncluded, true);
    assert.ok(Array.isArray(response.body.data.intervals));
  });

  it("returns public service availability", async () => {
    const response = await request(app)
      .get(`/api/services/${serviceId}/availability`)
      .query({
        startAt: "2026-12-20T08:00:00+02:00",
        endAt: "2026-12-20T16:00:00+02:00",
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.timeZone, "Africa/Cairo");
    assert.ok(Array.isArray(response.body.data.intervals));
  });

  it("rejects invalid public availability queries", async () => {
    const response = await request(app)
      .get(`/api/venues/${venueId}/availability`)
      .query({
        startAt: "invalid",
        endAt: "invalid",
      });

    assert.equal(response.status, 400);
  });

  it("rejects availability periods exceeding 31 days", async () => {
    const response = await request(app)
      .get(`/api/services/${serviceId}/availability`)
      .query({
        startAt: "2026-12-01T00:00:00Z",
        endAt: "2027-01-05T00:00:00Z",
      });

    assert.equal(response.status, 400);
  });

  it("returns 404 for unavailable venue IDs", async () => {
    const response = await request(app)
      .get(`/api/venues/${missingId}/availability`)
      .query({
        startAt: "2026-12-20T08:00:00Z",
        endAt: "2026-12-20T16:00:00Z",
      });

    assert.equal(response.status, 404);
  });

  it("returns 404 for unavailable service IDs", async () => {
    const response = await request(app)
      .get(`/api/services/${missingId}/availability`)
      .query({
        startAt: "2026-12-20T08:00:00Z",
        endAt: "2026-12-20T16:00:00Z",
      });

    assert.equal(response.status, 404);
  });

  it("allows the owning provider to retrieve the venue schedule", async () => {
    const response = await request(app)
      .get(`/api/venues/${venueId}/availability/schedule`)
      .set("Cookie", cookie(ownerToken));

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.timeZone, "Africa/Cairo");
  });

  it("allows the owning provider to retrieve the service schedule", async () => {
    const response = await request(app)
      .get(`/api/services/${serviceId}/availability/schedule`)
      .set("Cookie", cookie(ownerToken));

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.timeZone, "Africa/Cairo");
  });

  it("rejects unauthenticated schedule access", async () => {
    const response = await request(app)
      .get(`/api/venues/${venueId}/availability/schedule`);

    assert.equal(response.status, 401);
  });

  it("prevents another provider from accessing the venue schedule", async () => {
    const response = await request(app)
      .get(`/api/venues/${venueId}/availability/schedule`)
      .set("Cookie", cookie(otherToken));

    assert.equal(response.status, 404);
  });

  it("rejects pending providers", async () => {
    const response = await request(app)
      .get(`/api/venues/${venueId}/availability/schedule`)
      .set("Cookie", cookie(pendingToken));

    assert.equal(response.status, 403);
  });

  it("rejects customers from provider schedule management", async () => {
    const response = await request(app)
      .get(`/api/services/${serviceId}/availability/schedule`)
      .set("Cookie", cookie(customerToken));

    assert.equal(response.status, 403);
  });

  it("allows an approved provider to update venue weekly availability", async () => {
    const response = await request(app)
      .put(`/api/venues/${venueId}/availability/schedule`)
      .set("Cookie", cookie(ownerToken))
      .send({
        timeZone: "Africa/Cairo",
        windows: [
          {
            dayOfWeek: 0,
            startMinute: 540,
            endMinute: 1020,
          },
          {
            dayOfWeek: 1,
            startMinute: 600,
            endMinute: 1080,
          },
        ],
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const saved = await prisma.venueAvailability.findMany({
      where: { venueId },
      orderBy: { dayOfWeek: "asc" },
    });

    assert.equal(saved.length, 2);
    assert.equal(saved[0].startMinute, 540);
    assert.equal(saved[0].endMinute, 1020);
  });

  it("allows an approved provider to update service weekly availability", async () => {
    const response = await request(app)
      .put(`/api/services/${serviceId}/availability/schedule`)
      .set("Cookie", cookie(ownerToken))
      .send({
        timeZone: "Africa/Cairo",
        windows: [
          {
            dayOfWeek: 0,
            startMinute: 600,
            endMinute: 1080,
          },
        ],
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const saved = await prisma.serviceAvailability.findMany({
      where: { serviceId },
    });

    assert.equal(saved.length, 1);
    assert.equal(saved[0].startMinute, 600);
  });

  it("rejects overlapping weekly availability windows", async () => {
    const response = await request(app)
      .put(`/api/venues/${venueId}/availability/schedule`)
      .set("Cookie", cookie(ownerToken))
      .send({
        timeZone: "Africa/Cairo",
        windows: [
          {
            dayOfWeek: 0,
            startMinute: 540,
            endMinute: 900,
          },
          {
            dayOfWeek: 0,
            startMinute: 840,
            endMinute: 1020,
          },
        ],
      });

    assert.equal(response.status, 400);
  });

  it("rejects invalid timezones", async () => {
    const response = await request(app)
      .put(`/api/venues/${venueId}/availability/schedule`)
      .set("Cookie", cookie(ownerToken))
      .send({
        timeZone: "Invalid/Timezone",
        windows: [],
      });

    assert.equal(response.status, 400);
  });

  it("rejects invalid weekly time ranges", async () => {
    const response = await request(app)
      .put(`/api/services/${serviceId}/availability/schedule`)
      .set("Cookie", cookie(ownerToken))
      .send({
        timeZone: "Africa/Cairo",
        windows: [
          {
            dayOfWeek: 0,
            startMinute: 900,
            endMinute: 600,
          },
        ],
      });

    assert.equal(response.status, 400);
  });

  it("prevents another provider from updating venue availability", async () => {
    const response = await request(app)
      .put(`/api/venues/${venueId}/availability/schedule`)
      .set("Cookie", cookie(otherToken))
      .send({
        timeZone: "Africa/Cairo",
        windows: [],
      });

    assert.equal(response.status, 404);
  });

  it("creates a venue availability exception", async () => {
    const response = await request(app)
      .post(`/api/venues/${venueId}/availability/exceptions`)
      .set("Cookie", cookie(ownerToken))
      .send({
        startAt: "2026-12-20T10:00:00+02:00",
        endAt: "2026-12-20T12:00:00+02:00",
        isAvailable: false,
      });

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);

    const saved = await prisma.venueAvailabilityException.findFirst({
      where: {
        venueId,
        startAt: new Date("2026-12-20T10:00:00+02:00"),
      },
    });

    assert.ok(saved);
    venueExceptionId = saved.id;
  });

  it("creates a service availability exception", async () => {
    const response = await request(app)
      .post(`/api/services/${serviceId}/availability/exceptions`)
      .set("Cookie", cookie(ownerToken))
      .send({
        startAt: "2026-12-20T13:00:00+02:00",
        endAt: "2026-12-20T15:00:00+02:00",
        isAvailable: true,
      });

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);

    const saved = await prisma.serviceAvailabilityException.findFirst({
      where: {
        serviceId,
        startAt: new Date("2026-12-20T13:00:00+02:00"),
      },
    });

    assert.ok(saved);
    serviceExceptionId = saved.id;
  });

  it("rejects invalid availability exception periods", async () => {
    const response = await request(app)
      .post(`/api/venues/${venueId}/availability/exceptions`)
      .set("Cookie", cookie(ownerToken))
      .send({
        startAt: "2026-12-20T12:00:00+02:00",
        endAt: "2026-12-20T10:00:00+02:00",
        isAvailable: false,
      });

    assert.equal(response.status, 400);
  });

  it("updates a venue availability exception", async () => {
    const response = await request(app)
      .patch(
        `/api/venues/${venueId}/availability/exceptions/${venueExceptionId}`,
      )
      .set("Cookie", cookie(ownerToken))
      .send({
        startAt: "2026-12-20T10:00:00+02:00",
        endAt: "2026-12-20T12:00:00+02:00",
        isAvailable: true,
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const saved = await prisma.venueAvailabilityException.findUnique({
      where: { id: venueExceptionId },
    });

    assert.equal(saved?.isAvailable, true);
  });

  it("updates a service availability exception", async () => {
    const response = await request(app)
      .patch(
        `/api/services/${serviceId}/availability/exceptions/${serviceExceptionId}`,
      )
      .set("Cookie", cookie(ownerToken))
      .send({
        startAt: "2026-12-20T13:00:00+02:00",
        endAt: "2026-12-20T15:00:00+02:00",
        isAvailable: false,
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const saved = await prisma.serviceAvailabilityException.findUnique({
      where: { id: serviceExceptionId },
    });

    assert.equal(saved?.isAvailable, false);
  });

  it("deletes a venue availability exception", async () => {
    const response = await request(app)
      .delete(
        `/api/venues/${venueId}/availability/exceptions/${venueExceptionId}`,
      )
      .set("Cookie", cookie(ownerToken));

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const saved = await prisma.venueAvailabilityException.findUnique({
      where: { id: venueExceptionId },
    });

    assert.equal(saved, null);
  });

  it("deletes a service availability exception", async () => {
    const response = await request(app)
      .delete(
        `/api/services/${serviceId}/availability/exceptions/${serviceExceptionId}`,
      )
      .set("Cookie", cookie(ownerToken));

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const saved = await prisma.serviceAvailabilityException.findUnique({
      where: { id: serviceExceptionId },
    });

    assert.equal(saved, null);
  });

  it("rejects invalid exception IDs", async () => {
    const response = await request(app)
      .delete(
        `/api/venues/${venueId}/availability/exceptions/invalid-id`,
      )
      .set("Cookie", cookie(ownerToken));

    assert.equal(response.status, 400);
  });

  it("rejects unauthenticated exception creation", async () => {
    const response = await request(app)
      .post(`/api/services/${serviceId}/availability/exceptions`)
      .send({
        startAt: "2026-12-21T10:00:00+02:00",
        endAt: "2026-12-21T12:00:00+02:00",
        isAvailable: false,
      });

    assert.equal(response.status, 401);
  });
});
