
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import request from "supertest";
import app from "../app";
import { prisma } from "../config/database";
import { generateAccessToken } from "../utils/token";

describe("Favorites integration", () => {
  const suffix = randomUUID();

  const customerId = randomUUID();
  const otherCustomerId = randomUUID();
  const providerUserId = randomUUID();
  const providerId = randomUUID();

  const activeVenueId = randomUUID();
  const moderatedVenueId = randomUUID();
  const activeServiceId = randomUUID();
  const moderatedServiceId = randomUUID();

  const userIds = [customerId, otherCustomerId, providerUserId];
  const venueIds = [activeVenueId, moderatedVenueId];
  const serviceIds = [activeServiceId, moderatedServiceId];

  let databaseVerified = false;

  function cookie(userId: string): string {
    return `accessToken=${generateAccessToken(userId)}`;
  }

  function customerRequest(
    method: "get" | "post" | "delete",
    path: string,
  ) {
    let test;

    switch (method) {
      case "get":
        test = request(app).get(path);
        break;
      case "post":
        test = request(app).post(path);
        break;
      case "delete":
        test = request(app).delete(path);
        break;
    }

    return test.set("Cookie", cookie(customerId));
  }

  before(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

    assert.equal(databaseUrl.hostname, "localhost");
    assert.equal(databaseUrl.pathname, "/gather_pr16_test");

    databaseVerified = true;

    process.env.JWT_SECRET =
      "GatherDevelopmentTestSecret123456789!";

    await prisma.user.createMany({
      data: [
        {
          id: customerId,
          firstName: "Favorite",
          lastName: "Customer",
          email: `favorite-customer-${suffix}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH",
        },
        {
          id: otherCustomerId,
          firstName: "Other",
          lastName: "Customer",
          email: `favorite-other-${suffix}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH",
        },
        {
          id: providerUserId,
          firstName: "Favorite",
          lastName: "Provider",
          email: `favorite-provider-${suffix}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH",
          role: "PROVIDER",
        },
      ],
    });

    await prisma.provider.create({
      data: {
        id: providerId,
        userId: providerUserId,
        businessName: `Favorite Integration Provider ${suffix}`,
        status: "APPROVED",
      },
    });

    await prisma.venue.createMany({
      data: [
        {
          id: activeVenueId,
          providerId,
          name: `Active Favorite Venue ${suffix}`,
          description: "Active favorite integration test venue",
          type: "WEDDING_HALL",
          address: "Favorite Test Address",
          city: "Cairo",
          capacity: 100,
          price: 10000,
          currency: "EGP",
          isActive: true,
          isModerationActive: true,
        },
        {
          id: moderatedVenueId,
          providerId,
          name: `Moderated Favorite Venue ${suffix}`,
          description: "Moderated favorite integration test venue",
          type: "WEDDING_HALL",
          address: "Moderated Test Address",
          city: "Cairo",
          capacity: 100,
          price: 12000,
          currency: "EGP",
          isActive: true,
          isModerationActive: false,
        },
      ],
    });

    await prisma.service.createMany({
      data: [
        {
          id: activeServiceId,
          providerId,
          name: `Active Favorite Service ${suffix}`,
          description: "Active favorite integration test service",
          category: "PHOTOGRAPHY",
          price: 5000,
          currency: "EGP",
          isActive: true,
          isModerationActive: true,
        },
        {
          id: moderatedServiceId,
          providerId,
          name: `Moderated Favorite Service ${suffix}`,
          description: "Moderated favorite integration test service",
          category: "CATERING",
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
        await prisma.favorite.deleteMany({
          where: { userId: { in: userIds } },
        });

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
    it("rejects unauthenticated requests", async () => {
      const response = await request(app).get("/api/favorites");

      assert.equal(response.status, 401);
    });

    it("rejects provider access", async () => {
      const response = await request(app)
        .get("/api/favorites")
        .set("Cookie", cookie(providerUserId));

      assert.equal(response.status, 403);
    });
  });

  describe("Venue favorites", () => {
    it("allows customers to favorite an active venue", async () => {
      const response = await customerRequest(
        "post",
        `/api/favorites/venues/${activeVenueId}`,
      );

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);
      assert.equal(response.body.data.favorite.venueId, activeVenueId);
    });

    it("does not create duplicate venue favorites", async () => {
      await customerRequest(
        "post",
        `/api/favorites/venues/${activeVenueId}`,
      );

      await customerRequest(
        "post",
        `/api/favorites/venues/${activeVenueId}`,
      );

      const count = await prisma.favorite.count({
        where: {
          userId: customerId,
          venueId: activeVenueId,
        },
      });

      assert.equal(count, 1);
    });

    it("rejects admin-moderated venues", async () => {
      const response = await customerRequest(
        "post",
        `/api/favorites/venues/${moderatedVenueId}`,
      );

      assert.equal(response.status, 404);
    });

    it("rejects invalid venue identifiers", async () => {
      const response = await customerRequest(
        "post",
        "/api/favorites/venues/invalid-id",
      );

      assert.equal(response.status, 400);
    });

    it("allows customers to remove venue favorites", async () => {
      const response = await customerRequest(
        "delete",
        `/api/favorites/venues/${activeVenueId}`,
      );

      assert.equal(response.status, 200);

      const favorite = await prisma.favorite.findFirst({
        where: {
          userId: customerId,
          venueId: activeVenueId,
        },
      });

      assert.equal(favorite, null);
    });
  });

  describe("Service favorites", () => {
    it("allows customers to favorite an active service", async () => {
      const response = await customerRequest(
        "post",
        `/api/favorites/services/${activeServiceId}`,
      );

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);
      assert.equal(response.body.data.favorite.serviceId, activeServiceId);
    });

    it("does not create duplicate service favorites", async () => {
      await customerRequest(
        "post",
        `/api/favorites/services/${activeServiceId}`,
      );

      await customerRequest(
        "post",
        `/api/favorites/services/${activeServiceId}`,
      );

      const count = await prisma.favorite.count({
        where: {
          userId: customerId,
          serviceId: activeServiceId,
        },
      });

      assert.equal(count, 1);
    });

    it("rejects admin-moderated services", async () => {
      const response = await customerRequest(
        "post",
        `/api/favorites/services/${moderatedServiceId}`,
      );

      assert.equal(response.status, 404);
    });

    it("rejects invalid service identifiers", async () => {
      const response = await customerRequest(
        "post",
        "/api/favorites/services/invalid-id",
      );

      assert.equal(response.status, 400);
    });

    it("allows customers to remove service favorites", async () => {
      const response = await customerRequest(
        "delete",
        `/api/favorites/services/${activeServiceId}`,
      );

      assert.equal(response.status, 200);

      const favorite = await prisma.favorite.findFirst({
        where: {
          userId: customerId,
          serviceId: activeServiceId,
        },
      });

      assert.equal(favorite, null);
    });
  });

  describe("Favorites listing", () => {
    before(async () => {
      await prisma.favorite.createMany({
        data: [
          { userId: customerId, venueId: activeVenueId },
          { userId: customerId, serviceId: activeServiceId },
          { userId: customerId, venueId: moderatedVenueId },
          { userId: customerId, serviceId: moderatedServiceId },
        ],
      });
    });

    it("lists only active and approved venue and service favorites", async () => {
      const response = await customerRequest(
        "get",
        "/api/favorites",
      );

      assert.equal(response.status, 200);

      const favorites = response.body.data.favorites;

      assert.ok(
        favorites.some(
          (favorite: { venueId: string | null }) =>
            favorite.venueId === activeVenueId,
        ),
      );

      assert.ok(
        favorites.some(
          (favorite: { serviceId: string | null }) =>
            favorite.serviceId === activeServiceId,
        ),
      );

      assert.ok(
        !favorites.some(
          (favorite: { venueId: string | null }) =>
            favorite.venueId === moderatedVenueId,
        ),
      );

      assert.ok(
        !favorites.some(
          (favorite: { serviceId: string | null }) =>
            favorite.serviceId === moderatedServiceId,
        ),
      );
    });

    it("filters venue favorites", async () => {
      const response = await customerRequest(
        "get",
        "/api/favorites?type=venue",
      );

      assert.equal(response.status, 200);

      assert.ok(
        response.body.data.favorites.every(
          (favorite: { venueId: string | null; serviceId: string | null }) =>
            favorite.venueId !== null && favorite.serviceId === null,
        ),
      );
    });

    it("filters service favorites", async () => {
      const response = await customerRequest(
        "get",
        "/api/favorites?type=service",
      );

      assert.equal(response.status, 200);

      assert.ok(
        response.body.data.favorites.every(
          (favorite: { venueId: string | null; serviceId: string | null }) =>
            favorite.serviceId !== null && favorite.venueId === null,
        ),
      );
    });

    it("supports pagination", async () => {
      const response = await customerRequest(
        "get",
        "/api/favorites?page=1&limit=1",
      );

      assert.equal(response.status, 200);
      assert.equal(response.body.data.pagination.page, 1);
      assert.equal(response.body.data.pagination.limit, 1);
      assert.ok(response.body.data.favorites.length <= 1);
    });

    it("rejects invalid filters", async () => {
      const response = await customerRequest(
        "get",
        "/api/favorites?type=invalid",
      );

      assert.equal(response.status, 400);
    });

    it("does not expose another customer's favorites", async () => {
      const response = await request(app)
        .get("/api/favorites")
        .set("Cookie", cookie(otherCustomerId));

      assert.equal(response.status, 200);
      assert.equal(response.body.data.pagination.total, 0);
    });
  });

  describe("Database constraints", () => {
    it("rejects favorites referencing both a venue and a service", async () => {
      await assert.rejects(
        () =>
          prisma.favorite.create({
            data: {
              userId: customerId,
              venueId: activeVenueId,
              serviceId: activeServiceId,
            },
          }),
      );
    });

    it("rejects favorites without a venue or service", async () => {
      await assert.rejects(
        () =>
          prisma.favorite.create({
            data: {
              userId: customerId,
            },
          }),
      );
    });
  });
});
