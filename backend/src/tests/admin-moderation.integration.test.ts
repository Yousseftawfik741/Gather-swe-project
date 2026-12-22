import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import request from "supertest";
import app from "../app";
import { prisma } from "../config/database";
import { generateAccessToken } from "../utils/token";

describe("Admin moderation integration", () => {
  const suffix = randomUUID();

  const adminId = randomUUID();
  const providerUserId = randomUUID();
  const customerId = randomUUID();

  const providerId = randomUUID();

  const activeVenueId = randomUUID();
  const inactiveVenueId = randomUUID();

  const activeServiceId = randomUUID();
  const inactiveServiceId = randomUUID();

  const venueIds = [activeVenueId, inactiveVenueId];
  const serviceIds = [activeServiceId, inactiveServiceId];
  const userIds = [adminId, providerUserId, customerId];

  let databaseVerified = false;

  function cookie(userId: string): string {
    return `accessToken=${generateAccessToken(userId)}`;
  }

  function adminRequest() {
    return request(app);
  }

  async function createUser(
    id: string,
    role: "ADMIN" | "PROVIDER" | "CUSTOMER",
  ) {
    return prisma.user.create({
      data: {
        id,
        firstName: "Admin",
        lastName: "Moderation Test",
        email: `${id}-${suffix}@example.com`,
        passwordHash: "test-hash",
        role,
        isActive: true,
      },
    });
  }

  before(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

    assert.equal(databaseUrl.hostname, "localhost");
    assert.equal(databaseUrl.pathname, "/gather_event_builder_test");

    databaseVerified = true;

    process.env.JWT_SECRET = "GatherDevelopmentTestSecret123456789!";

    await createUser(adminId, "ADMIN");
    await createUser(providerUserId, "PROVIDER");
    await createUser(customerId, "CUSTOMER");

    await prisma.provider.create({
      data: {
        id: providerId,
        userId: providerUserId,
        businessName: `Admin Moderation Test ${suffix}`,
        status: "APPROVED",
      },
    });

    await prisma.venue.createMany({
      data: [
        {
          id: activeVenueId,
          providerId,
          name: `Active Moderation Venue ${suffix}`,
          description: "Active moderation integration test venue",
          type: "WEDDING_HALL",
          supportedEventTypes: ["WEDDING"],
          address: "123 Test Street",
          city: "Cairo",
          capacity: 300,
          price: 25000,
          currency: "EGP",
          isActive: true,
          isModerationActive: true,
        },
        {
          id: inactiveVenueId,
          providerId,
          name: `Inactive Moderation Venue ${suffix}`,
          description: "Inactive moderation integration test venue",
          type: "WEDDING_HALL",
          supportedEventTypes: ["WEDDING"],
          address: "124 Test Street",
          city: "Cairo",
          capacity: 200,
          price: 20000,
          currency: "EGP",
          isActive: false,
          isModerationActive: false,
        },
      ],
    });

    await prisma.service.createMany({
      data: [
        {
          id: activeServiceId,
          providerId,
          name: `Active Moderation Service ${suffix}`,
          description: "Active moderation integration test service",
          category: "PHOTOGRAPHY",
          supportedEventTypes: ["WEDDING"],
          price: 5000,
          currency: "EGP",
          isActive: true,
          isModerationActive: true,
        },
        {
          id: inactiveServiceId,
          providerId,
          name: `Inactive Moderation Service ${suffix}`,
          description: "Inactive moderation integration test service",
          category: "CATERING",
          supportedEventTypes: ["WEDDING"],
          price: 7000,
          currency: "EGP",
          isActive: true,
          isModerationActive: false,
        },
      ],
    });
  });

  after(async () => {
    try {
      if (databaseVerified) {
        await prisma.servicePackage.deleteMany({
          where: { serviceId: { in: serviceIds } },
        });

        await prisma.service.deleteMany({
          where: { id: { in: serviceIds } },
        });

        await prisma.venueImage.deleteMany({
          where: { venueId: { in: venueIds } },
        });

        await prisma.venue.deleteMany({
          where: { id: { in: venueIds } },
        });

        await prisma.provider.deleteMany({
          where: { id: providerId },
        });

        await prisma.user.deleteMany({
          where: { id: { in: userIds } },
        });
      }
    } finally {
      await prisma.$disconnect();
    }
  });

  describe("Authorization", () => {
    it("rejects unauthenticated venue listing", async () => {
      const response = await request(app).get("/api/admin/venues");
      assert.equal(response.status, 401);
    });

    it("rejects unauthenticated service listing", async () => {
      const response = await request(app).get("/api/admin/services");
      assert.equal(response.status, 401);
    });

    it("rejects provider access to venue moderation", async () => {
      const response = await request(app)
        .get("/api/admin/venues")
        .set("Cookie", cookie(providerUserId));

      assert.equal(response.status, 403);
    });

    it("rejects customer access to service moderation", async () => {
      const response = await request(app)
        .get("/api/admin/services")
        .set("Cookie", cookie(customerId));

      assert.equal(response.status, 403);
    });

    it("rejects non-admin venue status changes", async () => {
      const response = await request(app)
        .patch(`/api/admin/venues/${activeVenueId}/status`)
        .set("Cookie", cookie(providerUserId))
        .send({ isActive: false });

      assert.equal(response.status, 403);
    });

    it("rejects non-admin service status changes", async () => {
      const response = await request(app)
        .patch(`/api/admin/services/${activeServiceId}/status`)
        .set("Cookie", cookie(customerId))
        .send({ isActive: false });

      assert.equal(response.status, 403);
    });
  });

  describe("Venue moderation", () => {
    it("allows admins to list venues", async () => {
      const response = await adminRequest()
        .get("/api/admin/venues")
        .set("Cookie", cookie(adminId));

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);
      assert.ok(
        response.body.data.venues.some(
          (venue: { id: string }) => venue.id === activeVenueId,
        ),
      );
      assert.ok(
        response.body.data.venues.some(
          (venue: { id: string }) => venue.id === inactiveVenueId,
        ),
      );
    });

    it("filters active venues", async () => {
      const response = await adminRequest()
        .get("/api/admin/venues?isActive=true")
        .set("Cookie", cookie(adminId));

      assert.equal(response.status, 200);
      assert.ok(
        response.body.data.venues.some(
          (venue: { id: string }) => venue.id === activeVenueId,
        ),
      );
      assert.ok(
        !response.body.data.venues.some(
          (venue: { id: string }) => venue.id === inactiveVenueId,
        ),
      );
    });

    it("filters inactive venues", async () => {
      const response = await adminRequest()
        .get("/api/admin/venues?isActive=false")
        .set("Cookie", cookie(adminId));

      assert.equal(response.status, 200);
      assert.ok(
        response.body.data.venues.some(
          (venue: { id: string }) => venue.id === inactiveVenueId,
        ),
      );
      assert.ok(
        !response.body.data.venues.some(
          (venue: { id: string }) => venue.id === activeVenueId,
        ),
      );
    });

    it("paginates venue results", async () => {
      const response = await adminRequest()
        .get("/api/admin/venues?page=1&limit=1")
        .set("Cookie", cookie(adminId));

      assert.equal(response.status, 200);
      const { venues, pagination } = response.body.data;
      assert.ok(venues.length <= 1);
      assert.equal(pagination.page, 1);
      assert.equal(pagination.limit, 1);
      assert.ok(pagination.total >= 2);
    });

    it("rejects invalid venue pagination filters", async () => {
      const response = await adminRequest()
        .get("/api/admin/venues?page=0&limit=100")
        .set("Cookie", cookie(adminId));

      assert.equal(response.status, 400);
    });

    it("rejects invalid venue active filters", async () => {
      const response = await adminRequest()
        .get("/api/admin/venues?isActive=invalid")
        .set("Cookie", cookie(adminId));

      assert.equal(response.status, 400);
    });

    it("rejects repeated venue query parameters", async () => {
      const response = await adminRequest()
        .get("/api/admin/venues?page=1&page=2")
        .set("Cookie", cookie(adminId));

      assert.equal(response.status, 400);
    });

    it("allows admins to deactivate a venue", async () => {
      const response = await adminRequest()
        .patch(`/api/admin/venues/${activeVenueId}/status`)
        .set("Cookie", cookie(adminId))
        .send({ isActive: false });

      assert.equal(response.status, 200);
      assert.equal(response.body.data.venue.isModerationActive, false);
    });

    it("allows admins to reactivate a venue", async () => {
      const response = await adminRequest()
        .patch(`/api/admin/venues/${activeVenueId}/status`)
        .set("Cookie", cookie(adminId))
        .send({ isActive: true });

      assert.equal(response.status, 200);
      assert.equal(response.body.data.venue.isModerationActive, true);
    });

    it("rejects invalid venue identifiers", async () => {
      const response = await adminRequest()
        .patch("/api/admin/venues/invalid-id/status")
        .set("Cookie", cookie(adminId))
        .send({ isActive: false });

      assert.equal(response.status, 400);
    });

    it("rejects invalid venue moderation bodies", async () => {
      const response = await adminRequest()
        .patch(`/api/admin/venues/${activeVenueId}/status`)
        .set("Cookie", cookie(adminId))
        .send({ isActive: "false" });

      assert.equal(response.status, 400);
    });

    it("rejects additional venue moderation body fields", async () => {
      const response = await adminRequest()
        .patch(`/api/admin/venues/${activeVenueId}/status`)
        .set("Cookie", cookie(adminId))
        .send({ isActive: false, providerId });

      assert.equal(response.status, 400);
    });

    it("returns 404 for nonexistent venues", async () => {
      const response = await adminRequest()
        .patch(`/api/admin/venues/${randomUUID()}/status`)
        .set("Cookie", cookie(adminId))
        .send({ isActive: false });

      assert.equal(response.status, 404);
    });
  });

  describe("Service moderation", () => {
    it("allows admins to list services", async () => {
      const response = await adminRequest()
        .get("/api/admin/services")
        .set("Cookie", cookie(adminId));

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);
      assert.ok(
        response.body.data.services.some(
          (service: { id: string }) => service.id === activeServiceId,
        ),
      );
      assert.ok(
        response.body.data.services.some(
          (service: { id: string }) => service.id === inactiveServiceId,
        ),
      );
    });

    it("filters active services", async () => {
      const response = await adminRequest()
        .get("/api/admin/services?isActive=true")
        .set("Cookie", cookie(adminId));

      assert.equal(response.status, 200);
      assert.ok(
        response.body.data.services.some(
          (service: { id: string }) => service.id === activeServiceId,
        ),
      );
      assert.ok(
        !response.body.data.services.some(
          (service: { id: string }) => service.id === inactiveServiceId,
        ),
      );
    });

    it("filters inactive services", async () => {
      const response = await adminRequest()
        .get("/api/admin/services?isActive=false")
        .set("Cookie", cookie(adminId));

      assert.equal(response.status, 200);
      assert.ok(
        response.body.data.services.some(
          (service: { id: string }) => service.id === inactiveServiceId,
        ),
      );
      assert.ok(
        !response.body.data.services.some(
          (service: { id: string }) => service.id === activeServiceId,
        ),
      );
    });

    it("paginates service results", async () => {
      const response = await adminRequest()
        .get("/api/admin/services?page=1&limit=1")
        .set("Cookie", cookie(adminId));

      assert.equal(response.status, 200);
      const { services, pagination } = response.body.data;
      assert.ok(services.length <= 1);
      assert.equal(pagination.page, 1);
      assert.equal(pagination.limit, 1);
      assert.ok(pagination.total >= 2);
    });

    it("rejects invalid service pagination filters", async () => {
      const response = await adminRequest()
        .get("/api/admin/services?page=0&limit=100")
        .set("Cookie", cookie(adminId));

      assert.equal(response.status, 400);
    });

    it("rejects invalid service active filters", async () => {
      const response = await adminRequest()
        .get("/api/admin/services?isActive=invalid")
        .set("Cookie", cookie(adminId));

      assert.equal(response.status, 400);
    });

    it("rejects repeated service query parameters", async () => {
      const response = await adminRequest()
        .get("/api/admin/services?page=1&page=2")
        .set("Cookie", cookie(adminId));

      assert.equal(response.status, 400);
    });

    it("allows admins to deactivate a service", async () => {
      const response = await adminRequest()
        .patch(`/api/admin/services/${activeServiceId}/status`)
        .set("Cookie", cookie(adminId))
        .send({ isActive: false });

      assert.equal(response.status, 200);
      assert.equal(response.body.data.service.isModerationActive, false);
    });

    it("allows admins to reactivate a service", async () => {
      const response = await adminRequest()
        .patch(`/api/admin/services/${activeServiceId}/status`)
        .set("Cookie", cookie(adminId))
        .send({ isActive: true });

      assert.equal(response.status, 200);
      assert.equal(response.body.data.service.isModerationActive, true);
    });

    it("rejects invalid service identifiers", async () => {
      const response = await adminRequest()
        .patch("/api/admin/services/invalid-id/status")
        .set("Cookie", cookie(adminId))
        .send({ isActive: false });

      assert.equal(response.status, 400);
    });

    it("rejects invalid service moderation bodies", async () => {
      const response = await adminRequest()
        .patch(`/api/admin/services/${activeServiceId}/status`)
        .set("Cookie", cookie(adminId))
        .send({ isActive: "false" });

      assert.equal(response.status, 400);
    });

    it("rejects additional service moderation body fields", async () => {
      const response = await adminRequest()
        .patch(`/api/admin/services/${activeServiceId}/status`)
        .set("Cookie", cookie(adminId))
        .send({ isActive: false, providerId });

      assert.equal(response.status, 400);
    });

    it("returns 404 for nonexistent services", async () => {
      const response = await adminRequest()
        .patch(`/api/admin/services/${randomUUID()}/status`)
        .set("Cookie", cookie(adminId))
        .send({ isActive: false });

      assert.equal(response.status, 404);
    });
  });
});
