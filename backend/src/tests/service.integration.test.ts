
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import request from "supertest";
import app from "../app";
import { prisma } from "../config/database";
import { generateAccessToken } from "../utils/token";

describe("Service occasion compatibility integration", () => {
  const suffix = randomUUID();
  const userIds: string[] = [];
  const providerIds: string[] = [];
  const serviceIds: string[] = [];

  let ownerToken: string;
  let pendingToken: string;
  let customerToken: string;

  let ownerProviderId: string;
  let ownerServiceId: string;
  let weddingServiceId: string;
  let businessServiceId: string;
  let inactiveServiceId: string;
  let otherServiceId: string;
  let pendingServiceId: string;

  function cookie(token: string): string {
    return `accessToken=${token}`;
  }

  async function createUser(
    label: string,
    role: "CUSTOMER" | "PROVIDER",
  ) {
    const user = await prisma.user.create({
      data: {
        firstName: "Service",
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

  async function createService(
    providerId: string,
    name: string,
    supportedEventTypes: (
      | "WEDDING"
      | "BIRTHDAY"
      | "ENGAGEMENT"
      | "BUSINESS"
      | "CONFERENCE"
      | "GRADUATION"
      | "OTHER"
    )[],
    isActive = true,
  ) {
    const service = await prisma.service.create({
      data: {
        providerId,
        name: `${name} ${suffix}`,
        description: "Service integration test",
        category: "PHOTOGRAPHY",
        price: 5000,
        currency: "EGP",
        supportedEventTypes,
        isActive,
      },
    });

    serviceIds.push(service.id);
    return service;
  }

  before(async () => {
    process.env.JWT_SECRET = "GatherDevelopmentTestSecret123456789!";

    const owner = await createUser("owner", "PROVIDER");
    const other = await createUser("other", "PROVIDER");
    const pending = await createUser("pending", "PROVIDER");
    const customer = await createUser("customer", "CUSTOMER");

    ownerToken = generateAccessToken(owner.id);
    pendingToken = generateAccessToken(pending.id);
    customerToken = generateAccessToken(customer.id);

    const ownerProvider = await createProvider(
      owner.id,
      "Owner",
      "APPROVED",
    );

    ownerProviderId = ownerProvider.id;

    const otherProvider = await createProvider(
      other.id,
      "Other",
      "APPROVED",
    );

    const pendingProvider = await createProvider(
      pending.id,
      "Pending",
      "PENDING",
    );

    const ownerService = await createService(
      ownerProvider.id,
      "Update target",
      ["BIRTHDAY"],
    );

    ownerServiceId = ownerService.id;

    const weddingService = await createService(
      ownerProvider.id,
      "Wedding photography",
      ["WEDDING", "ENGAGEMENT"],
    );

    weddingServiceId = weddingService.id;

    const businessService = await createService(
      ownerProvider.id,
      "Business photography",
      ["BUSINESS", "CONFERENCE"],
    );

    businessServiceId = businessService.id;

    const inactiveService = await createService(
      ownerProvider.id,
      "Inactive photography",
      ["WEDDING"],
      false,
    );

    inactiveServiceId = inactiveService.id;

    const otherService = await createService(
      otherProvider.id,
      "Other provider photography",
      ["WEDDING"],
    );

    otherServiceId = otherService.id;

    const pendingService = await createService(
      pendingProvider.id,
      "Pending provider photography",
      ["WEDDING"],
    );

    pendingServiceId = pendingService.id;
  });

  after(async () => {
    if (serviceIds.length > 0) {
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

  it("allows an approved provider to update supported occasions", async () => {
    const response = await request(app)
      .patch(`/api/services/${ownerServiceId}/event-types`)
      .set("Cookie", cookie(ownerToken))
      .send({
        supportedEventTypes: ["WEDDING", "BIRTHDAY", "GRADUATION"],
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    assert.deepEqual(
      response.body.data.service.supportedEventTypes,
      ["WEDDING", "BIRTHDAY", "GRADUATION"],
    );
  });

  it("rejects invalid event types", async () => {
    const response = await request(app)
      .patch(`/api/services/${ownerServiceId}/event-types`)
      .set("Cookie", cookie(ownerToken))
      .send({
        supportedEventTypes: ["INVALID_EVENT"],
      });

    assert.equal(response.status, 400);
  });

  it("rejects duplicate event types", async () => {
    const response = await request(app)
      .patch(`/api/services/${ownerServiceId}/event-types`)
      .set("Cookie", cookie(ownerToken))
      .send({
        supportedEventTypes: ["WEDDING", "WEDDING"],
      });

    assert.equal(response.status, 400);
  });

  it("rejects unexpected update fields", async () => {
    const response = await request(app)
      .patch(`/api/services/${ownerServiceId}/event-types`)
      .set("Cookie", cookie(ownerToken))
      .send({
        supportedEventTypes: ["WEDDING"],
        providerId: ownerProviderId,
      });

    assert.equal(response.status, 400);
  });

  it("rejects unauthenticated service updates", async () => {
    const response = await request(app)
      .patch(`/api/services/${ownerServiceId}/event-types`)
      .send({
        supportedEventTypes: ["WEDDING"],
      });

    assert.equal(response.status, 401);
  });

  it("prevents providers from updating another provider's service", async () => {
    const response = await request(app)
      .patch(`/api/services/${otherServiceId}/event-types`)
      .set("Cookie", cookie(ownerToken))
      .send({
        supportedEventTypes: ["BIRTHDAY"],
      });

    assert.equal(response.status, 404);
  });

  it("rejects updates from providers awaiting approval", async () => {
    const response = await request(app)
      .patch(`/api/services/${pendingServiceId}/event-types`)
      .set("Cookie", cookie(pendingToken))
      .send({
        supportedEventTypes: ["BIRTHDAY"],
      });

    assert.equal(response.status, 403);
  });

  it("rejects updates from customers", async () => {
    const response = await request(app)
      .patch(`/api/services/${ownerServiceId}/event-types`)
      .set("Cookie", cookie(customerToken))
      .send({
        supportedEventTypes: ["BIRTHDAY"],
      });

    assert.equal(response.status, 403);
  });

  it("rejects invalid service identifiers", async () => {
    const response = await request(app)
      .patch("/api/services/invalid-id/event-types")
      .set("Cookie", cookie(ownerToken))
      .send({
        supportedEventTypes: ["WEDDING"],
      });

    assert.equal(response.status, 400);
  });

  it("returns only services compatible with the requested occasion", async () => {
    const pending = await prisma.service.findUniqueOrThrow({ where: { id: ownerServiceId } });
    assert.equal(pending.approvalStatus, "PENDING");
    await prisma.service.update({ where: { id: ownerServiceId }, data: { approvalStatus: "APPROVED", isModerationActive: true } });
    const response = await request(app)
      .get("/api/services")
      .query({ eventType: "WEDDING" });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const returnedIds = response.body.data.services.map(
      (service: { id: string }) => service.id,
    );

    assert.ok(returnedIds.includes(ownerServiceId));
    assert.ok(returnedIds.includes(weddingServiceId));
    assert.ok(!returnedIds.includes(businessServiceId));
    assert.ok(!returnedIds.includes(inactiveServiceId));
    assert.ok(!returnedIds.includes(pendingServiceId));
    assert.ok(returnedIds.includes(otherServiceId));
  });

  it("returns only business-compatible services", async () => {
    const response = await request(app)
      .get("/api/services")
      .query({ eventType: "BUSINESS" });

    assert.equal(response.status, 200);

    const returnedIds = response.body.data.services.map(
      (service: { id: string }) => service.id,
    );

    assert.ok(returnedIds.includes(businessServiceId));
    assert.ok(!returnedIds.includes(weddingServiceId));
    assert.ok(!returnedIds.includes(ownerServiceId));
  });

  it("rejects invalid public occasion filters", async () => {
    const response = await request(app)
      .get("/api/services")
      .query({ eventType: "INVALID_EVENT" });

    assert.equal(response.status, 400);
  });

  it("does not expose services from unapproved providers", async () => {
    const response = await request(app)
      .get("/api/services")
      .query({ eventType: "WEDDING" });

    assert.equal(response.status, 200);

    const returnedIds = response.body.data.services.map(
      (service: { id: string }) => service.id,
    );

    assert.ok(!returnedIds.includes(pendingServiceId));
    assert.ok(returnedIds.includes(otherServiceId));
  });
});
