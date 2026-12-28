import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import request from "supertest";
import app from "../app";
import { prisma } from "../config/database";
import { generateAccessToken } from "../utils/token";

describe("Provider management integration", () => {
  const suffix = randomUUID();
  const previousJwtSecret = process.env.JWT_SECRET;

  const registrationEmail = `partner-${suffix}@example.com`;
  const invalidRegistrationEmail = `invalid-partner-${suffix}@example.com`;

  const registrationEmails = [
    registrationEmail,
    invalidRegistrationEmail,
  ];

  const ownerId = randomUUID();
  const otherOwnerId = randomUUID();
  const adminId = randomUUID();
  const customerId = randomUUID();
  const applicantId = randomUUID();
  const missingProfileId = randomUUID();

  const providerId = randomUUID();
  const otherProviderId = randomUUID();
  const activeVenueId = randomUUID();
  const inactiveVenueId = randomUUID();
  const otherVenueId = randomUUID();

  const userIds = [
    ownerId,
    otherOwnerId,
    adminId,
    customerId,
    applicantId,
    missingProfileId,
  ];

  const venueIds = [
    activeVenueId,
    inactiveVenueId,
    otherVenueId,
  ];

  let databaseVerified = false;

  function registrationData(email: string, businessName: string) {
    return {
      firstName: "Provider",
      lastName: "Test",
      email,
      password: "ProviderTestPassword123!",
      accountType: "provider",
      businessName,
      phone: "01012345678",
      address: "123 Test Street, Cairo",
    };
  }

  function cookie(userId: string): string {
    return `accessToken=${generateAccessToken(userId)}`;
  }

  function getDashboard(userId: string) {
    return request(app)
      .get("/api/providers/me/dashboard")
      .set("Cookie", cookie(userId));
  }

  function getVenues(userId: string, query = "") {
    return request(app)
      .get(`/api/providers/me/venues${query}`)
      .set("Cookie", cookie(userId));
  }

  function changeStatus(
    id: string,
    status: string,
    userId = adminId,
  ) {
    return request(app)
      .patch(`/api/providers/${id}/status`)
      .set("Cookie", cookie(userId))
      .send({ status });
  }

  async function createUser(
    id: string,
    role: "CUSTOMER" | "PROVIDER" | "ADMIN",
  ) {
    return prisma.user.create({
      data: {
        id,
        firstName: "Provider",
        lastName: "Test",
        email: `${id}-${suffix}@example.com`,
        passwordHash: "test-hash",
        role,
        isActive: true,
      },
    });
  }

  async function createVenue(
    id: string,
    ownerProviderId: string,
    isActive: boolean,
  ) {
    return prisma.venue.create({
      data: {
        id,
        providerId: ownerProviderId,
        name: `Provider Test Venue ${id}`,
        description: "Provider integration test venue",
        type: "WEDDING_HALL",
        supportedEventTypes: ["WEDDING"],
        address: "123 Test Street",
        city: "Cairo",
        capacity: 300,
        price: 25000,
        currency: "EGP",
        isActive,
      },
    });
  }

  before(async () => {
    const databaseUrl = new URL(
      process.env.DATABASE_URL ?? "",
    );

    assert.equal(databaseUrl.hostname, "localhost");
    assert.equal(databaseUrl.pathname, "/gather_pr16_test");

    databaseVerified = true;

    process.env.JWT_SECRET = randomUUID() + randomUUID();

    await createUser(ownerId, "PROVIDER");
    await createUser(otherOwnerId, "PROVIDER");
    await createUser(adminId, "ADMIN");
    await createUser(customerId, "CUSTOMER");
    await createUser(applicantId, "PROVIDER");
    await createUser(missingProfileId, "PROVIDER");

    await prisma.provider.create({
      data: {
        userId: applicantId,
        businessName: `Pending Provider ${suffix}`,
        status: "PENDING",
      },
    });

    await prisma.provider.create({
      data: {
        id: providerId,
        userId: ownerId,
        businessName: `Provider Test ${suffix}`,
        status: "APPROVED",
      },
    });

    await prisma.provider.create({
      data: {
        id: otherProviderId,
        userId: otherOwnerId,
        businessName: `Other Provider ${suffix}`,
        status: "APPROVED",
      },
    });

    await createVenue(activeVenueId, providerId, true);

    await createVenue(inactiveVenueId, providerId, false);

    await createVenue(otherVenueId, otherProviderId, true);
  });

  after(async () => {
    try {
      if (databaseVerified) {
        const registeredUsers = await prisma.user.findMany({
          where: {
            email: {
              in: registrationEmails,
            },
          },
          select: {
            id: true,
          },
        });

        const cleanupUserIds = [
          ...userIds,
          ...registeredUsers.map((user) => user.id),
        ];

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

        await prisma.provider.deleteMany({
          where: {
            userId: {
              in: cleanupUserIds,
            },
          },
        });

        await prisma.notification.deleteMany({ where: { userId: { in: cleanupUserIds } } });
        await prisma.user.deleteMany({
          where: {
            id: {
              in: cleanupUserIds,
            },
          },
        });
      }
    } finally {
      if (previousJwtSecret === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = previousJwtSecret;
      }

      await prisma.$disconnect();
    }
  });

  it("rejects unauthenticated provider registration", async () => {
    const response = await request(app)
      .post("/api/providers")
      .send({
        businessName: "Unauthorized Provider",
      });

    assert.equal(response.status, 401);
  });

  it("rejects client-supplied approval status", async () => {
    const response = await request(app)
      .post("/api/auth/partner/register")
      .send({
        ...registrationData(
          invalidRegistrationEmail,
          "Invalid Provider",
        ),
        status: "APPROVED",
      });

    assert.equal(response.status, 400);

    const user = await prisma.user.findUnique({
      where: {
        email: invalidRegistrationEmail,
      },
    });

    assert.equal(user, null);
  });

  it("prevents concurrent duplicate provider registration", async () => {
    const responses = await Promise.all([
      request(app)
        .post("/api/auth/partner/register")
        .send(
          registrationData(
            registrationEmail,
            "Concurrent Provider One",
          ),
        ),

      request(app)
        .post("/api/auth/partner/register")
        .send(
          registrationData(
            registrationEmail,
            "Concurrent Provider Two",
          ),
        ),
    ]);

    const statuses = responses
      .map((response) => response.status)
      .sort((a, b) => a - b);

    assert.deepEqual(statuses, [201, 409]);

    const user = await prisma.user.findUniqueOrThrow({
      where: {
        email: registrationEmail,
      },
    });

    assert.equal(user.role, "PROVIDER");

    const count = await prisma.provider.count({
      where: {
        userId: user.id,
      },
    });

    assert.equal(count, 1);

    const provider = await prisma.provider.findUniqueOrThrow({
      where: {
        userId: user.id,
      },
    });

    assert.equal(provider.status, "PENDING");
  });

  it("rejects duplicate provider registration", async () => {
    const response = await request(app)
      .post("/api/auth/partner/register")
      .send(
        registrationData(
          registrationEmail,
          "Duplicate Provider",
        ),
      );

    assert.equal(response.status, 409);
  });

  it('prevents customer conversion through the retired provider endpoint', async () => {
    const response = await request(app).post('/api/providers').set('Cookie', cookie(customerId)).send({ businessName: 'Invalid Provider' });
    assert.equal(response.status, 403);
    assert.equal(await prisma.provider.findUnique({ where: { userId: customerId } }), null);
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: customerId } })).role, 'CUSTOMER');
  });

  it('authenticates registered providers through shared login without administrator portal access', async () => {
    const credentials = { email: registrationEmail, password: 'ProviderTestPassword123!' };
    const response = await request(app).post('/api/auth/login').send(credentials);
    assert.equal(response.status, 200);
    assert.equal(response.body.data.user.role, 'PROVIDER');
    assert.equal((await request(app).post('/api/auth/admin/login').send(credentials)).status, 401);
    assert.equal((await request(app).post('/api/auth/partner/login').send(credentials)).status, 200);
  });

  it("rejects provider registration by an administrator through the retired endpoint", async () => {
    const response = await request(app)
      .post("/api/providers")
      .set("Cookie", cookie(adminId))
      .send({
        businessName: "Administrator Provider",
      });

    assert.equal(response.status, 403);
  });

  it("rejects empty provider profile updates", async () => {
    const response = await request(app)
      .patch("/api/providers/me")
      .set("Cookie", cookie(ownerId))
      .send({});

    assert.equal(response.status, 400);
  });

  it("rejects unauthorized provider status changes through profile updates", async () => {
    const response = await request(app)
      .patch("/api/providers/me")
      .set("Cookie", cookie(ownerId))
      .send({
        status: "SUSPENDED",
      });

    assert.equal(response.status, 400);
  });

  it("returns 404 when updating a missing provider profile", async () => {
    const response = await request(app)
      .patch("/api/providers/me")
      .set("Cookie", cookie(missingProfileId))
      .send({
        businessName: "Missing Provider",
      });

    assert.equal(response.status, 404);
  });

  it("allows administrators to paginate pending providers", async () => {
    const response = await request(app)
      .get("/api/providers/pending?page=1&limit=1")
      .set("Cookie", cookie(adminId));

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const { providers, pagination } = response.body.data;

    assert.ok(Array.isArray(providers));
    assert.ok(providers.length <= 1);
    assert.equal(pagination.page, 1);
    assert.equal(pagination.limit, 1);
    assert.ok(pagination.total >= 1);

    assert.equal(
      pagination.totalPages,
      Math.ceil(pagination.total / pagination.limit),
    );
  });

  it("rejects invalid administrative pagination", async () => {
    const response = await request(app)
      .get("/api/providers/pending?page=0&limit=101")
      .set("Cookie", cookie(adminId));

    assert.equal(response.status, 400);
  });

  it("rejects repeated administrative pagination parameters", async () => {
    const response = await request(app)
      .get("/api/providers/pending?page=1&page=2")
      .set("Cookie", cookie(adminId));

    assert.equal(response.status, 400);
  });

  it("prevents providers from accessing administrative pagination", async () => {
    const response = await request(app)
      .get("/api/providers/pending")
      .set("Cookie", cookie(ownerId));

    assert.equal(response.status, 403);
  });

  it("rejects invalid public provider identifiers", async () => {
    const response = await request(app)
      .get("/api/providers/invalid-id");

    assert.equal(response.status, 400);
  });

  it("returns 404 for nonexistent public providers", async () => {
    const response = await request(app)
      .get(`/api/providers/${randomUUID()}`);

    assert.equal(response.status, 404);
  });

  it("rejects invalid provider status identifiers", async () => {
    const response = await changeStatus(
      "invalid-id",
      "APPROVED",
    );

    assert.equal(response.status, 400);
  });

  it("returns 404 when changing a nonexistent provider", async () => {
    const response = await changeStatus(
      randomUUID(),
      "APPROVED",
    );

    assert.equal(response.status, 404);
  });

  it("rejects invalid provider status values", async () => {
    const response = await changeStatus(
      providerId,
      "UNKNOWN",
    );

    assert.equal(response.status, 400);
  });

  it("prevents providers from changing their own approval status", async () => {
    const response = await changeStatus(
      providerId,
      "SUSPENDED",
      ownerId,
    );

    assert.equal(response.status, 403);
  });

  it("rejects invalid provider status transitions", async () => {
    const response = await changeStatus(
      providerId,
      "PENDING",
    );

    assert.equal(response.status, 409);

    const provider = await prisma.provider.findUniqueOrThrow({
      where: {
        id: providerId,
      },
    });

    assert.equal(provider.status, "APPROVED");
  });

  it("accepts repeated status updates without changing the status", async () => {
    const response = await changeStatus(
      providerId,
      "APPROVED",
    );

    assert.equal(response.status, 200);
    assert.equal(
      response.body.data.provider.status,
      "APPROVED",
    );
  });

  it("supports rejection and resubmission of pending providers", async () => {
    const applicant = await prisma.provider.findUniqueOrThrow({
      where: {
        userId: applicantId,
      },
    });

    const rejected = await changeStatus(
      applicant.id,
      "REJECTED",
    );

    assert.equal(rejected.status, 200);

    const invalidApproval = await changeStatus(
      applicant.id,
      "APPROVED",
    );

    assert.equal(invalidApproval.status, 409);

    const resubmitted = await changeStatus(
      applicant.id,
      "PENDING",
    );

    assert.equal(resubmitted.status, 200);
    assert.equal(
      resubmitted.body.data.provider.status,
      "PENDING",
    );
  });

  it("rejects approval of inactive provider accounts", async () => {
    const applicant = await prisma.provider.findUniqueOrThrow({
      where: {
        userId: applicantId,
      },
    });

    await prisma.user.update({
      where: {
        id: applicantId,
      },
      data: {
        isActive: false,
      },
    });

    try {
      const response = await changeStatus(
        applicant.id,
        "APPROVED",
      );

      assert.equal(response.status, 409);
    } finally {
      await prisma.user.update({
        where: {
          id: applicantId,
        },
        data: {
          isActive: true,
        },
      });
    }
  });

  it("rejects unauthenticated dashboard requests", async () => {
    const response = await request(app)
      .get("/api/providers/me/dashboard");

    assert.equal(response.status, 401);
  });

  it("prevents customers from accessing provider dashboards", async () => {
    const response = await getDashboard(customerId);

    assert.equal(response.status, 403);
  });

  it("prevents administrators from accessing provider dashboards", async () => {
    const response = await getDashboard(adminId);

    assert.equal(response.status, 403);
  });

  it("returns 404 for dashboards without provider profiles", async () => {
    const response = await getDashboard(missingProfileId);

    assert.equal(response.status, 404);
  });

  it("returns accurate provider dashboard statistics", async () => {
    const response = await getDashboard(ownerId);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const { provider, summary } = response.body.data;

    assert.equal(provider.id, providerId);

    assert.deepEqual(summary.venues, {
      total: 2,
      active: 1,
      inactive: 1,
    });

    assert.deepEqual(summary.services, {
      total: 0,
      active: 0,
      inactive: 0,
    });

    assert.deepEqual(summary.bookings, {
      total: 0,
      PENDING: 0,
      CONFIRMED: 0,
      REJECTED: 0,
      CANCELLATION_REQUESTED: 0,
      CANCELLED: 0,
      COMPLETED: 0,
    });
  });

  it("isolates dashboard statistics between providers", async () => {
    const response = await getDashboard(otherOwnerId);

    assert.equal(response.status, 200);

    assert.equal(
      response.body.data.provider.id,
      otherProviderId,
    );

    assert.deepEqual(
      response.body.data.summary.venues,
      {
        total: 1,
        active: 1,
        inactive: 0,
      },
    );
  });

  it("allows pending providers to retrieve their own dashboards", async () => {
    const response = await getDashboard(applicantId);

    assert.equal(response.status, 200);
    assert.equal(
      response.body.data.provider.status,
      "PENDING",
    );
  });

  it("rejects unauthenticated provider venue requests", async () => {
    const response = await request(app)
      .get("/api/providers/me/venues");

    assert.equal(response.status, 401);
  });

  it("prevents customers from accessing provider venue lists", async () => {
    const response = await getVenues(customerId);

    assert.equal(response.status, 403);
  });

  it("returns 404 for venue lists without provider profiles", async () => {
    const response = await getVenues(missingProfileId);

    assert.equal(response.status, 404);
  });

  it("returns only venues belonging to the authenticated provider", async () => {
    const response = await getVenues(ownerId);

    assert.equal(response.status, 200);

    const { venues, pagination } = response.body.data;

    const ids = venues
      .map((venue: { id: string }) => venue.id)
      .sort();

    assert.deepEqual(
      ids,
      [activeVenueId, inactiveVenueId].sort(),
    );

    assert.equal(pagination.total, 2);
  });

  it("filters active provider venues", async () => {
    const response = await getVenues(
      ownerId,
      "?isActive=true",
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.data.venues.length, 1);

    assert.equal(
      response.body.data.venues[0].id,
      activeVenueId,
    );

    assert.equal(
      response.body.data.pagination.total,
      1,
    );
  });

  it("filters inactive provider venues", async () => {
    const response = await getVenues(
      ownerId,
      "?isActive=false",
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.data.venues.length, 1);

    assert.equal(
      response.body.data.venues[0].id,
      inactiveVenueId,
    );
  });

  it("paginates provider-owned venues without duplicates", async () => {
    const first = await getVenues(
      ownerId,
      "?page=1&limit=1",
    );

    const second = await getVenues(
      ownerId,
      "?page=2&limit=1",
    );

    assert.equal(first.status, 200);
    assert.equal(second.status, 200);

    assert.equal(first.body.data.venues.length, 1);
    assert.equal(second.body.data.venues.length, 1);

    assert.notEqual(
      first.body.data.venues[0].id,
      second.body.data.venues[0].id,
    );

    assert.equal(
      first.body.data.pagination.total,
      2,
    );

    assert.equal(
      second.body.data.pagination.total,
      2,
    );
  });

  it("returns an empty venue list beyond the final page", async () => {
    const response = await getVenues(
      ownerId,
      "?page=3&limit=1",
    );

    assert.equal(response.status, 200);
    assert.deepEqual(response.body.data.venues, []);

    assert.equal(
      response.body.data.pagination.total,
      2,
    );
  });

  it("rejects invalid provider venue filters", async () => {
    const response = await getVenues(
      ownerId,
      "?isActive=invalid",
    );

    assert.equal(response.status, 400);
  });

  it("rejects attempts to override provider venue ownership", async () => {
    const response = await getVenues(
      ownerId,
      `?providerId=${otherProviderId}`,
    );

    assert.equal(response.status, 400);
  });

  it("allows the public to retrieve approved active providers", async () => {
    const response = await request(app)
      .get(`/api/providers/${providerId}`);

    assert.equal(response.status, 200);

    assert.equal(
      response.body.data.provider.id,
      providerId,
    );

    const venues = response.body.data.provider.venues;

    assert.equal(venues.length, 1);
    assert.equal(venues[0].id, activeVenueId);
  });

  it("hides pending providers from public access", async () => {
    const applicant = await prisma.provider.findUniqueOrThrow({
      where: {
        userId: applicantId,
      },
    });

    const response = await request(app)
      .get(`/api/providers/${applicant.id}`);

    assert.equal(response.status, 404);
  });

  it("hides suspended providers and their venues from public access", async () => {
    const suspended = await changeStatus(
      providerId,
      "SUSPENDED",
    );

    assert.equal(suspended.status, 200);

    try {
      const providerResponse = await request(app)
        .get(`/api/providers/${providerId}`);

      const venueResponse = await request(app)
        .get(`/api/venues/${activeVenueId}`);

      assert.equal(providerResponse.status, 404);
      assert.equal(venueResponse.status, 404);

      const dashboard = await getDashboard(ownerId);

      assert.equal(dashboard.status, 200);

      assert.equal(
        dashboard.body.data.provider.status,
        "SUSPENDED",
      );
    } finally {
      const restored = await changeStatus(
        providerId,
        "APPROVED",
      );

      assert.equal(restored.status, 200);
    }
  });

  it("hides inactive provider accounts and their public venues", async () => {
    await prisma.user.update({
      where: {
        id: ownerId,
      },
      data: {
        isActive: false,
      },
    });

    try {
      const providerResponse = await request(app)
        .get(`/api/providers/${providerId}`);

      const venueResponse = await request(app)
        .get(`/api/venues/${activeVenueId}`);

      const listResponse = await request(app)
        .get("/api/venues")
        .query({
          search: `Provider Test Venue ${activeVenueId}`,
        });

      assert.equal(providerResponse.status, 404);
      assert.equal(venueResponse.status, 404);
      assert.equal(listResponse.status, 200);

      assert.deepEqual(listResponse.body.data.venues, []);

      const dashboard = await getDashboard(ownerId);
      const venues = await getVenues(ownerId);

      assert.equal(dashboard.status, 401);
      assert.equal(venues.status, 401);
    } finally {
      await prisma.user.update({
        where: {
          id: ownerId,
        },
        data: {
          isActive: true,
        },
      });
    }
  });

  it("restores public access after provider account reactivation", async () => {
    const providerResponse = await request(app)
      .get(`/api/providers/${providerId}`);

    const venueResponse = await request(app)
      .get(`/api/venues/${activeVenueId}`);

    assert.equal(providerResponse.status, 200);
    assert.equal(venueResponse.status, 200);
  });
});