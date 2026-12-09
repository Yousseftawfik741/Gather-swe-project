import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import jwt from "jsonwebtoken";
import { prisma } from "../config/database";
import { authenticateToken } from "../middleware/auth.middleware";
import { generateAccessToken } from "../utils/token";
import errorHandler from "../middleware/error.middleware";

const validSecret = "GatherDevelopmentTestSecret123456789!";

describe("Authentication middleware", () => {
  const suffix = randomUUID();

  let activeUserId: string;
  let inactiveUserId: string;

  before(async () => {
    process.env.JWT_SECRET = validSecret;

    const activeUser = await prisma.user.create({
      data: {
        firstName: "Test",
        lastName: "Active",
        email: `middleware-active-${suffix}@example.com`,
        passwordHash: "test-hash",
        isActive: true,
      },
    });

    activeUserId = activeUser.id;

    const inactiveUser = await prisma.user.create({
      data: {
        firstName: "Test",
        lastName: "Inactive",
        email: `middleware-inactive-${suffix}@example.com`,
        passwordHash: "test-hash",
        isActive: false,
      },
    });

    inactiveUserId = inactiveUser.id;
  });

  after(async () => {
    await prisma.user.deleteMany({
      where: {
        email: {
          in: [
            `middleware-active-${suffix}@example.com`,
            `middleware-inactive-${suffix}@example.com`,
          ],
        },
      },
    });

    await prisma.$disconnect();
  });

  function createApp() {
    const app = express();

    app.use(cookieParser());

    app.get("/protected", authenticateToken, (req, res) => {
      res.json({
        success: true,
        userId: (req as express.Request & {
          userId?: string;
        }).userId,
      });
    });

    app.use(errorHandler);

    return app;
  }

  it("rejects requests without an authentication cookie", async () => {
    const response = await request(createApp()).get("/protected");

    assert.equal(response.status, 401);
  });

  it("rejects invalid tokens", async () => {
    const response = await request(createApp())
      .get("/protected")
      .set("Cookie", "accessToken=invalid.token");

    assert.equal(response.status, 401);
  });

  it("accepts valid tokens belonging to active accounts", async () => {
    const token = generateAccessToken(activeUserId);

    const response = await request(createApp())
      .get("/protected")
      .set("Cookie", `accessToken=${token}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.userId, activeUserId);
  });

  it("rejects Bearer tokens without an authentication cookie", async () => {
    const token = generateAccessToken(activeUserId);

    const response = await request(createApp())
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 401);
  });

  it("rejects tokens belonging to inactive accounts", async () => {
    const token = generateAccessToken(inactiveUserId);

    const response = await request(createApp())
      .get("/protected")
      .set("Cookie", `accessToken=${token}`);

    assert.equal(response.status, 401);
    assert.equal(
      response.body.message,
      "User account is unavailable",
    );

    const cookies = response.headers["set-cookie"];

    assert.ok(cookies);
    assert.match(String(cookies), /accessToken=;/);
  });

  it("rejects tokens belonging to nonexistent accounts", async () => {
    const token = generateAccessToken(randomUUID());

    const response = await request(createApp())
      .get("/protected")
      .set("Cookie", `accessToken=${token}`);

    assert.equal(response.status, 401);
    assert.equal(
      response.body.message,
      "User account is unavailable",
    );
  });

  it("rejects signed tokens containing invalid user identifiers", async () => {
    const token = jwt.sign(
      { sub: "invalid-user-id" },
      validSecret,
      { algorithm: "HS256", expiresIn: "15m" },
    );

    const response = await request(createApp())
      .get("/protected")
      .set("Cookie", `accessToken=${token}`);

    assert.equal(response.status, 401);
    assert.equal(
      response.body.message,
      "Invalid or expired authentication token",
    );
  });

  it("rejects expired authentication tokens", async () => {
    const token = jwt.sign(
      { sub: activeUserId },
      validSecret,
      { algorithm: "HS256", expiresIn: "-1s" },
    );

    const response = await request(createApp())
      .get("/protected")
      .set("Cookie", `accessToken=${token}`);

    assert.equal(response.status, 401);
  });

  it("rejects previously issued tokens after account deactivation", async () => {
    const token = generateAccessToken(activeUserId);

    try {
      await prisma.user.update({
        where: { id: activeUserId },
        data: { isActive: false },
      });

      const response = await request(createApp())
        .get("/protected")
        .set("Cookie", `accessToken=${token}`);

      assert.equal(response.status, 401);
      assert.equal(
        response.body.message,
        "User account is unavailable",
      );
    } finally {
      await prisma.user.update({
        where: { id: activeUserId },
        data: { isActive: true },
      });
    }
  });
});
