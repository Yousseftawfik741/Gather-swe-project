
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import request from "supertest";
import app from "../app";
import { prisma } from "../config/database";
import { generateAccessToken } from "../utils/token";

describe("Admin user management integration", () => {
  const suffix = randomUUID();

  const adminId = randomUUID();
  const customerId = randomUUID();
  const providerUserId = randomUUID();
  const inactiveUserId = randomUUID();

  const providerId = randomUUID();

  const userIds = [
    adminId,
    customerId,
    providerUserId,
    inactiveUserId,
  ];

  let databaseVerified = false;

  function cookie(userId: string): string {
    return `accessToken=${generateAccessToken(userId)}`;
  }

  function listUsers(userId: string, query = "") {
    return request(app)
      .get(`/api/admin/users${query}`)
      .set("Cookie", cookie(userId));
  }

  function getUser(userId: string, targetId: string) {
    return request(app)
      .get(`/api/admin/users/${targetId}`)
      .set("Cookie", cookie(userId));
  }

  function changeStatus(
    targetId: string,
    isActive: boolean,
    requesterId = adminId,
  ) {
    return request(app)
      .patch(`/api/admin/users/${targetId}/status`)
      .set("Cookie", cookie(requesterId))
      .send({ isActive });
  }

  async function createUser(
    id: string,
    role: "CUSTOMER" | "PROVIDER" | "ADMIN",
    isActive = true,
  ) {
    return prisma.user.create({
      data: {
        id,
        firstName: "Admin",
        lastName: "Test",
        email: `${id}-${suffix}@example.com`,
        passwordHash: "test-hash",
        role,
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

    process.env.JWT_SECRET =
      "GatherDevelopmentTestSecret123456789!";

    await createUser(adminId, "ADMIN");
    await createUser(customerId, "CUSTOMER");
    await createUser(providerUserId, "PROVIDER");
    await createUser(inactiveUserId, "CUSTOMER", false);

    await prisma.provider.create({
      data: {
        id: providerId,
        userId: providerUserId,
        businessName: `Admin Test Business ${suffix}`,
        status: "APPROVED",
      },
    });
  });

  after(async () => {
    try {
      if (databaseVerified) {
        await prisma.provider.deleteMany({
          where: {
            userId: {
              in: userIds,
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

  describe("Authorization", () => {
    it("rejects unauthenticated user listing", async () => {
      const response = await request(app)
        .get("/api/admin/users");

      assert.equal(response.status, 401);
    });

    it("rejects customer access to user listing", async () => {
      const response = await listUsers(customerId);

      assert.equal(response.status, 403);
    });

    it("rejects provider access to user details", async () => {
      const response = await getUser(
        providerUserId,
        customerId,
      );

      assert.equal(response.status, 403);
    });

    it("rejects non-admin account status changes", async () => {
      const response = await changeStatus(
        customerId,
        false,
        customerId,
      );

      assert.equal(response.status, 403);
    });
  });

  describe("User listing", () => {
    it("allows admins to list users", async () => {
      const response = await listUsers(adminId);

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);
      assert.ok(Array.isArray(response.body.data.users));
      assert.ok(response.body.data.pagination.total >= 4);
    });

    it("does not expose password hashes", async () => {
      const response = await listUsers(adminId);

      assert.equal(response.status, 200);

      for (const user of response.body.data.users) {
        assert.equal(
          Object.hasOwn(user, "passwordHash"),
          false,
        );
      }
    });

    it("filters users by role", async () => {
      const response = await listUsers(
        adminId,
        "?role=PROVIDER",
      );

      assert.equal(response.status, 200);
      assert.ok(
        response.body.data.users.every(
          (user: { role: string }) => user.role === "PROVIDER",
        ),
      );
    });

    it("filters users by active status", async () => {
      const response = await listUsers(
        adminId,
        "?isActive=false",
      );

      assert.equal(response.status, 200);
      assert.ok(
        response.body.data.users.every(
          (user: { isActive: boolean }) => !user.isActive,
        ),
      );
    });

    it("searches users by name and email", async () => {
      const response = await listUsers(
        adminId,
        `?search=${customerId}`,
      );

      assert.equal(response.status, 200);
      assert.ok(
        response.body.data.users.some(
          (user: { id: string }) => user.id === customerId,
        ),
      );
    });

    it("searches providers by business name", async () => {
      const response = await listUsers(
        adminId,
        `?search=${encodeURIComponent(`Admin Test Business ${suffix}`)}`,
      );

      assert.equal(response.status, 200);
      assert.ok(
        response.body.data.users.some(
          (user: { id: string }) => user.id === providerUserId,
        ),
      );
    });

    it("paginates user results", async () => {
      const response = await listUsers(
        adminId,
        "?page=1&limit=2",
      );

      assert.equal(response.status, 200);
      assert.equal(response.body.data.users.length, 2);
      assert.equal(response.body.data.pagination.page, 1);
      assert.equal(response.body.data.pagination.limit, 2);
    });

    it("rejects invalid user filters", async () => {
      const response = await listUsers(
        adminId,
        "?role=INVALID",
      );

      assert.equal(response.status, 400);
    });

    it("rejects repeated query parameters", async () => {
      const response = await listUsers(
        adminId,
        "?role=CUSTOMER&role=PROVIDER",
      );

      assert.equal(response.status, 400);
    });
  });

  describe("User details", () => {
    it("returns user details with provider information", async () => {
      const response = await getUser(
        adminId,
        providerUserId,
      );

      assert.equal(response.status, 200);
      assert.equal(response.body.data.user.id, providerUserId);
      assert.equal(
        response.body.data.user.provider.businessName,
        `Admin Test Business ${suffix}`,
      );
      assert.equal(
        Object.hasOwn(response.body.data.user, "passwordHash"),
        false,
      );
    });

    it("returns 404 for nonexistent users", async () => {
      const response = await getUser(
        adminId,
        randomUUID(),
      );

      assert.equal(response.status, 404);
    });

    it("rejects invalid user identifiers", async () => {
      const response = await getUser(
        adminId,
        "invalid-id",
      );

      assert.equal(response.status, 400);
    });
  });

  describe("Account moderation", () => {
    it("allows admins to deactivate customer accounts", async () => {
      const response = await changeStatus(
        customerId,
        false,
      );

      assert.equal(response.status, 200);
      assert.equal(response.body.data.user.isActive, false);

      const user = await prisma.user.findUnique({
        where: { id: customerId },
      });

      assert.equal(user?.isActive, false);
    });

    it("allows admins to reactivate customer accounts", async () => {
      const response = await changeStatus(
        customerId,
        true,
      );

      assert.equal(response.status, 200);
      assert.equal(response.body.data.user.isActive, true);
    });

    it("deactivates provider accounts without changing approval status", async () => {
      const response = await changeStatus(
        providerUserId,
        false,
      );

      assert.equal(response.status, 200);
      assert.equal(response.body.data.user.isActive, false);
      assert.equal(
        response.body.data.user.provider.status,
        "APPROVED",
      );

      const provider = await prisma.provider.findUnique({
        where: { id: providerId },
      });

      assert.equal(provider?.status, "APPROVED");
    });

    it("reactivates providers without changing approval status", async () => {
      const response = await changeStatus(
        providerUserId,
        true,
      );

      assert.equal(response.status, 200);
      assert.equal(response.body.data.user.isActive, true);
      assert.equal(
        response.body.data.user.provider.status,
        "APPROVED",
      );
    });

    it("prevents admins from deactivating administrative accounts", async () => {
      const response = await changeStatus(
        adminId,
        false,
      );

      assert.equal(response.status, 409);

      const admin = await prisma.user.findUnique({
        where: { id: adminId },
      });

      assert.equal(admin?.isActive, true);
    });

    it("returns 404 for nonexistent account status changes", async () => {
      const response = await changeStatus(
        randomUUID(),
        false,
      );

      assert.equal(response.status, 404);
    });

    it("rejects invalid account status bodies", async () => {
      const response = await request(app)
        .patch(`/api/admin/users/${customerId}/status`)
        .set("Cookie", cookie(adminId))
        .send({ isActive: "false" });

      assert.equal(response.status, 400);
    });

    it("rejects additional account status fields", async () => {
      const response = await request(app)
        .patch(`/api/admin/users/${customerId}/status`)
        .set("Cookie", cookie(adminId))
        .send({
          isActive: false,
          role: "ADMIN",
        });

      assert.equal(response.status, 400);
    });
  });
});
