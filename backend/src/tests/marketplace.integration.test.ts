
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app";
import { prisma } from "../config/database";
import { generateAccessToken } from "../utils/token";

describe("Marketplace integration", () => {
  const suffix = crypto.randomUUID();

  const providerEmail = `provider-${suffix}@example.com`;
  const otherProviderEmail = `other-provider-${suffix}@example.com`;
  const pendingProviderEmail = `pending-provider-${suffix}@example.com`;
  const adminEmail = `admin-${suffix}@example.com`;

  let providerUserId: string;
  let otherProviderUserId: string;
  let pendingProviderUserId: string;
  let adminUserId: string;

  let providerId: string;
  let otherProviderId: string;
  let pendingProviderId: string;
  let venueId: string;
  let imageId: string;

  let providerToken: string;
  let otherProviderToken: string;
  let adminToken: string;

  const venueData = {
    name: "Gather Test Wedding Hall",
    description: "A test venue for marketplace integration",
    type: "WEDDING_HALL",
    supportedEventTypes: ["WEDDING"],
    address: "123 Test Street",
    city: "Cairo",
    capacity: 300,
    price: 25000,
    currency: "EGP",
  };

  let databaseVerified = false;

  before(async () => {
    const url = new URL(process.env.DATABASE_URL ?? '');
    assert.equal(url.hostname, 'localhost');
    assert.equal(url.pathname, '/gather_pr16_test');
    assert.ok(['5432', '5433'].includes(url.port || '5432'));
    databaseVerified = true;

    process.env.JWT_SECRET = "GatherDevelopmentTestSecret123456789!";

    const otherProviderUser = await prisma.user.create({
      data: {
        firstName: "Other",
        lastName: "Provider",
        email: otherProviderEmail,
        passwordHash: "test-hash",
        role: "PROVIDER",
        provider: {
          create: {
            businessName: "Other Test Business",
            status: "APPROVED",
          },
        },
      },
      include: {
        provider: true,
      },
    });

    const pendingProviderUser = await prisma.user.create({
      data: {
        firstName: "Pending",
        lastName: "Provider",
        email: pendingProviderEmail,
        passwordHash: "test-hash",
        role: "PROVIDER",
        provider: {
          create: {
            businessName: "Pending Test Business",
            status: "PENDING",
          },
        },
      },
      include: {
        provider: true,
      },
    });

    const adminUser = await prisma.user.create({
      data: {
        firstName: "Test",
        lastName: "Admin",
        email: adminEmail,
        passwordHash: "test-hash",
        role: "ADMIN",
      },
    });

    otherProviderUserId = otherProviderUser.id;
    otherProviderId = otherProviderUser.provider!.id;

    pendingProviderUserId = pendingProviderUser.id;
    pendingProviderId = pendingProviderUser.provider!.id;

    adminUserId = adminUser.id;

    otherProviderToken = generateAccessToken(otherProviderUserId);
    adminToken = generateAccessToken(adminUserId);
  });

  after(async () => {
    if (!databaseVerified) return;

    if (providerId) {
      await prisma.venueImage.deleteMany({
        where: { venue: { providerId } },
      });

      await prisma.venue.deleteMany({
        where: { providerId },
      });

      await prisma.provider.deleteMany({
        where: { id: providerId },
      });
    }

    if (otherProviderId) {
      await prisma.venueImage.deleteMany({
        where: { venue: { providerId: otherProviderId } },
      });

      await prisma.venue.deleteMany({
        where: { providerId: otherProviderId },
      });

      await prisma.provider.deleteMany({
        where: { id: otherProviderId },
      });
    }

    if (pendingProviderId) {
      await prisma.provider.deleteMany({
        where: { id: pendingProviderId },
      });
    }

    const userIds = [
      providerUserId,
      otherProviderUserId,
      pendingProviderUserId,
      adminUserId,
    ].filter((id): id is string => Boolean(id));

    await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({
      where: {
        id: {
          in: userIds,
        },
      },
    });
  });

  it("registers a provider through the partner registration endpoint", async () => {
    const response = await request(app)
      .post("/api/auth/partner/register")
      .send({
        firstName: "Test",
        lastName: "Provider",
        email: providerEmail,
        password: "GatherTestPassword123!",
        businessName: "Gather Test Business",
        phone: "+201000000000",
        address: "Cairo, Egypt",
      });

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.user.role, "PROVIDER");

    providerUserId = response.body.data.user.id;
    providerToken = generateAccessToken(providerUserId);

    const provider = await prisma.provider.findUnique({
      where: {
        userId: providerUserId,
      },
    });

    assert.ok(provider);

    providerId = provider.id;

    assert.equal(provider.status, "PENDING");
    assert.equal((await request(app).post("/api/venues").set("Cookie", `accessToken=${providerToken}`).send(venueData)).status, 403);
    assert.equal((await request(app).patch(`/api/providers/${providerId}/status`).set("Cookie", `accessToken=${adminToken}`).send({ status: "APPROVED" })).status, 200);
    assert.equal(provider.businessName, "Gather Test Business");
  });

  it("rejects duplicate provider registration", async () => {
    const response = await request(app)
      .post("/api/auth/partner/register")
      .send({
        firstName: "Duplicate",
        lastName: "Provider",
        email: providerEmail,
        password: "GatherTestPassword123!",
        businessName: "Duplicate Business",
        phone: "+201000000001",
        address: "Cairo, Egypt",
      });

    assert.equal(response.status, 409);
  });

  it("rejects provider profile creation without authentication", async () => {
    const response = await request(app)
      .post("/api/providers")
      .send({
        businessName: "Unauthorized Business",
      });

    assert.equal(response.status, 401);
  });

  it("rejects creating provider profiles through the old endpoint", async () => {
    const response = await request(app)
      .post("/api/providers")
      .set("Cookie", `accessToken=${providerToken}`)
      .send({
        businessName: "Duplicate Business",
      });

    assert.equal(response.status, 403);
  });

  it("allows the provider to retrieve their profile", async () => {
    const response = await request(app)
      .get("/api/providers/me")
      .set("Cookie", `accessToken=${providerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.provider.id, providerId);
  });

  it("allows the provider to update their profile", async () => {
    const response = await request(app)
      .patch("/api/providers/me")
      .set("Cookie", `accessToken=${providerToken}`)
      .send({
        businessName: "Updated Gather Test Business",
      });

    assert.equal(response.status, 200);

    assert.equal(
      response.body.data.provider.businessName,
      "Updated Gather Test Business",
    );
  });

  it("allows admins to list pending providers", async () => {
    const response = await request(app)
      .get("/api/providers/pending")
      .set("Cookie", `accessToken=${adminToken}`);

    assert.equal(response.status, 200);

    assert.ok(
      response.body.data.providers.some(
        (provider: { id: string }) => provider.id === pendingProviderId,
      ),
    );

    assert.ok(
      !response.body.data.providers.some(
        (provider: { id: string }) => provider.id === providerId,
      ),
    );
  });

  it("rejects non-admin users from listing pending providers", async () => {
    const response = await request(app)
      .get("/api/providers/pending")
      .set("Cookie", `accessToken=${providerToken}`);

    assert.equal(response.status, 403);
  });

  it("prevents pending providers from creating venues", async () => {
    const pendingToken = generateAccessToken(pendingProviderUserId);

    const response = await request(app)
      .post("/api/venues")
      .set("Cookie", `accessToken=${pendingToken}`)
      .send(venueData);

    assert.equal(response.status, 403);
  });

  it("allows an admin to approve a pending provider", async () => {
    const response = await request(app)
      .patch(`/api/providers/${pendingProviderId}/status`)
      .set("Cookie", `accessToken=${adminToken}`)
      .send({
        status: "APPROVED",
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.provider.status, "APPROVED");
  });

  it("rejects non-admin provider approval attempts", async () => {
    const response = await request(app)
      .patch(`/api/providers/${pendingProviderId}/status`)
      .set("Cookie", `accessToken=${providerToken}`)
      .send({
        status: "APPROVED",
      });

    assert.equal(response.status, 403);
  });

  it("allows approved providers to create venues", async () => {
    const response = await request(app)
      .post("/api/venues")
      .set("Cookie", `accessToken=${providerToken}`)
      .send(venueData);

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.venue.name, venueData.name);

    venueId = response.body.data.venue.id;
    assert.equal(response.body.data.venue.approvalStatus, "PENDING");
    assert.equal((await request(app).get(`/api/venues/${venueId}`)).status, 404);
    assert.equal((await request(app).patch(`/api/admin/venues/${venueId}/status`).set("Cookie", `accessToken=${adminToken}`).send({ status: "APPROVED" })).status, 200);
  });

  it("rejects invalid venue data", async () => {
    const response = await request(app)
      .post("/api/venues")
      .set("Cookie", `accessToken=${providerToken}`)
      .send({
        name: "A",
        capacity: -5,
        price: -100,
      });

    assert.equal(response.status, 400);
  });

  it("rejects duplicate supported event types", async () => {
    const response = await request(app)
      .post("/api/venues")
      .set("Cookie", `accessToken=${providerToken}`)
      .send({
        ...venueData,
        supportedEventTypes: ["WEDDING", "WEDDING"],
      });

    assert.equal(response.status, 400);
  });

  it("allows the public to retrieve a venue", async () => {
    const response = await request(app).get(`/api/venues/${venueId}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.venue.id, venueId);
  });

  it("allows public venue search and filtering", async () => {
    const response = await request(app)
      .get("/api/venues")
      .query({
        city: "Cairo",
        type: "WEDDING_HALL",
        page: 1,
        limit: 10,
      });

    assert.equal(response.status, 200);

    assert.ok(
      response.body.data.venues.some(
        (venue: { id: string }) => venue.id === venueId,
      ),
    );
  });

  it("rejects invalid venue type filters", async () => {
    const response = await request(app)
      .get("/api/venues")
      .query({
        type: "INVALID_TYPE",
      });

    assert.equal(response.status, 400);
  });

  it("filters venues by supported event type", async () => {
    const response = await request(app)
      .get("/api/venues")
      .query({
        supportedEventType: "WEDDING",
      });

    assert.equal(response.status, 200);

    assert.ok(
      response.body.data.venues.some(
        (venue: { id: string }) => venue.id === venueId,
      ),
    );

    const birthdayResponse = await request(app)
      .get("/api/venues")
      .query({
        supportedEventType: "BIRTHDAY",
      });

    assert.equal(birthdayResponse.status, 200);

    assert.ok(
      !birthdayResponse.body.data.venues.some(
        (venue: { id: string }) => venue.id === venueId,
      ),
    );
  });

  it("rejects invalid supported event type filters", async () => {
    const response = await request(app)
      .get("/api/venues")
      .query({
        supportedEventType: "INVALID_EVENT",
      });

    assert.equal(response.status, 400);
  });

  it("allows the owner to update their venue", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}`)
      .set("Cookie", `accessToken=${providerToken}`)
      .send({
        name: "Updated Gather Test Wedding Hall",
      });

    assert.equal(response.status, 200);

    assert.equal(
      response.body.data.venue.name,
      "Updated Gather Test Wedding Hall",
    );
  });

  it("prevents another provider from updating the venue", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}`)
      .set("Cookie", `accessToken=${otherProviderToken}`)
      .send({
        name: "Unauthorized Venue Update",
      });

    assert.equal(response.status, 404);
  });

  it("allows the owner to add venue images", async () => {
    const response = await request(app)
      .post(`/api/venues/${venueId}/images`)
      .set("Cookie", `accessToken=${providerToken}`)
      .send({
        url: "https://example.com/gather-test-venue.jpg",
        altText: "Test wedding hall",
        isPrimary: true,
        sortOrder: 0,
      });

    assert.equal(response.status, 201);

    imageId = response.body.data.image.id;
  });

  it("prevents another provider from deleting venue images", async () => {
    const response = await request(app)
      .delete(`/api/venues/${venueId}/images/${imageId}`)
      .set("Cookie", `accessToken=${otherProviderToken}`);

    assert.equal(response.status, 404);
  });

  it("allows the owner to delete venue images", async () => {
    const response = await request(app)
      .delete(`/api/venues/${venueId}/images/${imageId}`)
      .set("Cookie", `accessToken=${providerToken}`);

    assert.equal(response.status, 200);
  });

  it("allows the owner to deactivate a venue", async () => {
    const response = await request(app)
      .delete(`/api/venues/${venueId}`)
      .set("Cookie", `accessToken=${providerToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.venue.isActive, false);
  });

  it("hides deactivated venues from public browsing", async () => {
    const response = await request(app).get(`/api/venues/${venueId}`);

    assert.equal(response.status, 404);
  });

  it("rejects inactive provider accounts", async () => {
    await prisma.user.update({
      where: {
        id: providerUserId,
      },
      data: {
        isActive: false,
      },
    });

    const response = await request(app)
      .post("/api/venues")
      .set("Cookie", `accessToken=${providerToken}`)
      .send(venueData);

    assert.equal(response.status, 401);

    await prisma.user.update({
      where: {
        id: providerUserId,
      },
      data: {
        isActive: true,
      },
    });
  });
});
