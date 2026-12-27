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
    assert.equal(databaseUrl.pathname, "/gather_pr16_test");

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
        await prisma.venuePackageService.deleteMany({ where: { venuePackage: { venueId: { in: venueIds } } } });
        await prisma.venuePackage.deleteMany({ where: { venueId: { in: venueIds } } });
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

        await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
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
  it("reviews new listings and both package types, prevents bypass and notifies providers", async () => {
    const owner = cookie(providerUserId);
    const admin = cookie(adminId);
    const venueResponse = await request(app).post("/api/venues").set("Cookie", owner).send({
      name: "New approval venue", description: "A new wedding venue for review",
      type: "WEDDING_HALL", supportedEventTypes: ["WEDDING"], address: "Test address",
      city: "Cairo", capacity: 50, price: 5000, currency: "EGP",
    });
    assert.equal(venueResponse.status, 201);
    const venue = venueResponse.body.data.venue;
    venueIds.push(venue.id);
    assert.equal(venue.approvalStatus, "PENDING");
    assert.equal((await request(app).get(`/api/venues/${venue.id}`)).status, 404);
    assert.equal((await request(app).patch(`/api/venues/${venue.id}/reactivate`).set("Cookie", owner)).status, 200);
    assert.equal((await request(app).get(`/api/venues/${venue.id}`)).status, 404);

    const serviceResponse = await request(app).post("/api/services").set("Cookie", owner).send({
      name: "New approval service", description: "A photography service for review",
      category: "PHOTOGRAPHY", supportedEventTypes: ["WEDDING"], price: 1000, currency: "EGP",
    });
    assert.equal(serviceResponse.status, 201);
    const service = serviceResponse.body.data.service;
    serviceIds.push(service.id);
    assert.equal(service.approvalStatus, "PENDING");

    const servicePackageResponse = await request(app).post(`/api/services/${service.id}/packages`).set("Cookie", owner).send({
      name: "Photography package for review", price: 1000, currency: "EGP", durationMinutes: 60,
    });
    assert.equal(servicePackageResponse.status, 201);
    const servicePackage = servicePackageResponse.body.data.package;
    assert.equal(servicePackage.approvalStatus, "PENDING");

    const venuePackageResponse = await request(app).post(`/api/venues/${venue.id}/packages`).set("Cookie", owner).send({
      name: "Venue package for review", price: "7000", servicePackageIds: [servicePackage.id],
    });
    assert.equal(venuePackageResponse.status, 201);
    const venuePackage = venuePackageResponse.body.data;
    assert.equal(venuePackage.approvalStatus, "PENDING");

    for (const [kind, id] of [["venues", venue.id], ["services", service.id], ["venue-packages", venuePackage.id], ["service-packages", servicePackage.id]]) {
      const path = `/api/admin/${kind}/${id}/status`;
      assert.equal((await request(app).patch(path).set("Cookie", owner).send({ status: "APPROVED" })).status, 403);
      const queue = await request(app).get(`/api/admin/${kind}?approvalStatus=PENDING`).set("Cookie", admin);
      assert.equal(queue.status, 200);
      assert.ok(queue.body.data[kind].some((item: { id: string }) => item.id === id));
      assert.equal((await request(app).patch(path).set("Cookie", admin).send({ status: "REJECTED" })).status, 400);
      assert.equal((await request(app).patch(path).set("Cookie", admin).send({ status: "REJECTED", reason: "Clarify listing details" })).status, 200);
      const rejected = await request(app).get(`/api/admin/${kind}?approvalStatus=REJECTED`).set("Cookie", admin);
      assert.ok(rejected.body.data[kind].some((item: { id: string; rejectionReason: string }) => item.id === id && item.rejectionReason === "Clarify listing details"));
      assert.equal((await request(app).patch(path).set("Cookie", admin).send({ status: "APPROVED" })).status, 200);
    }

    assert.equal((await request(app).get(`/api/venues/${venue.id}`)).status, 200);
    const services = await request(app).get("/api/services");
    assert.ok(services.body.data.services.find((row: { id: string }) => row.id === service.id).packages.some((pkg: { id: string }) => pkg.id === servicePackage.id));
    const packages = await request(app).get(`/api/venues/${venue.id}/packages`);
    assert.ok(packages.body.data.some((pkg: { id: string }) => pkg.id === venuePackage.id));

    const edited = await request(app).patch(`/api/services/${service.id}/packages/${servicePackage.id}`).set("Cookie", owner).send({ price: 1100 });
    assert.equal(edited.status, 200);
    assert.equal(edited.body.data.package.approvalStatus, "PENDING");
    assert.equal((await request(app).get(`/api/venues/${venue.id}/packages`)).body.data.length, 0);
    const visibleServices = await request(app).get("/api/services");
    assert.equal(visibleServices.body.data.services.find((row: { id: string }) => row.id === service.id).packages.length, 0);
    const image = await request(app).post(`/api/venues/${venue.id}/images`).set("Cookie", owner).send({ url: "https://example.com/review.jpg", isPrimary: true });
    assert.equal(image.status, 201);
    assert.equal((await request(app).get(`/api/venues/${venue.id}`)).status, 404);
    const notices = await prisma.notification.findMany({ where: { userId: providerUserId, type: "MODERATION_DECISION" } });
    assert.ok(notices.some(notice => notice.message.includes("Clarify listing details")));
  });

});
