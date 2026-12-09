import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import request from "supertest";
import app from "../app";
import { prisma } from "../config/database";
import {
  generateAccessToken,
  validateJwtConfiguration,
} from "../utils/token";

const validSecret = "GatherDevelopmentTestSecret123456789!";
const email = `auth-security-${randomUUID()}@example.com`;

describe("Authentication security", () => {
  let userId: string;
  let token: string;

  before(async () => {
    process.env.JWT_SECRET = validSecret;

    const user = await prisma.user.create({
      data: {
        firstName: "Security",
        lastName: "Test",
        email,
        passwordHash: "test-hash",
        isActive: true,
      },
    });

    userId = user.id;
    token = generateAccessToken(userId);
  });

  after(async () => {
    await prisma.user.deleteMany({
      where: { email },
    });

    await prisma.$disconnect();
  });

  it("accepts valid JWT configuration", () => {
    assert.doesNotThrow(validateJwtConfiguration);
  });

  it("rejects missing, short and whitespace-only JWT secrets", () => {
    try {
      for (const secret of [undefined, "", "weak", " ".repeat(40)]) {
        if (secret === undefined) {
          delete process.env.JWT_SECRET;
        } else {
          process.env.JWT_SECRET = secret;
        }

        assert.throws(validateJwtConfiguration, /JWT_SECRET/);
      }
    } finally {
      process.env.JWT_SECRET = validSecret;
    }
  });

  it("rejects invalid JWT configuration during server startup", () => {
    const result = spawnSync(
      process.execPath,
      ["--import", "tsx", "src/server.ts"],
      {
        env: {
          ...process.env,
          JWT_SECRET: "weak-secret",
        },
        encoding: "utf8",
        timeout: 15000,
      },
    );

    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /JWT_SECRET/);
    assert.doesNotMatch(
      result.stdout,
      /Database connected successfully|Gather backend running/,
    );
  });

  function assertNoCache(headers: Record<string, unknown>) {
    assert.equal(headers["cache-control"], "no-store");
    assert.equal(headers["pragma"], "no-cache");
    assert.equal(headers["expires"], "0");
  }

  it("prevents caching authenticated user responses", async () => {
    const response = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `accessToken=${token}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.user.id, userId);
    assertNoCache(response.headers);
  });

  it("prevents caching unauthorized responses", async () => {
    const response = await request(app).get("/api/auth/me");

    assert.equal(response.status, 401);
    assertNoCache(response.headers);
  });

  it("prevents caching invalid login responses", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({});

    assert.equal(response.status, 400);
    assertNoCache(response.headers);
  });

  it("prevents caching invalid registration responses", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({});

    assert.equal(response.status, 400);
    assertNoCache(response.headers);
  });

  it("prevents caching logout responses", async () => {
    const response = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", `accessToken=${token}`);

    assert.equal(response.status, 200);
    assertNoCache(response.headers);
  });

  it("prevents caching malformed JSON errors", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{");

    assert.equal(response.status, 400);
    assertNoCache(response.headers);
  });

  it("rejects inactive accounts across protected API groups", async () => {
    await prisma.user.update({
      where: { id: userId },
      data: { isActive: false },
    });

    try {
      const endpoints = [
        "/api/auth/me",
        "/api/events",
        "/api/event-drafts",
        "/api/bookings/my",
        "/api/notifications",
        "/api/providers/me",
      ];

      for (const endpoint of endpoints) {
        const response = await request(app)
          .get(endpoint)
          .set("Cookie", `accessToken=${token}`);

        assert.equal(response.status, 401, endpoint);
        assert.equal(
          response.body.message,
          "User account is unavailable",
          endpoint,
        );
      }

      const venueResponse = await request(app)
        .post("/api/venues")
        .set("Cookie", `accessToken=${token}`)
        .send({});

      assert.equal(venueResponse.status, 401);
      assert.equal(
        venueResponse.body.message,
        "User account is unavailable",
      );
    } finally {
      await prisma.user.update({
        where: { id: userId },
        data: { isActive: true },
      });
    }
  });

  it("returns fresh authentication responses for conditional requests", async () => {
    const initial = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `accessToken=${token}`);

    assert.equal(initial.status, 200);

    const response = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `accessToken=${token}`)
      .set("If-None-Match", initial.headers.etag || "*")
      .set("Cache-Control", "no-cache");

    assert.equal(response.status, 200);
    assertNoCache(response.headers);
  });
});
