import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import type { RequestHandler } from "express";
import { prisma } from "../config/database";
import { createEventsRouter } from "../routes/events.database";

async function runTests() {
  const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

  if (
    databaseUrl.pathname !== "/gather_pr16_test" ||
    databaseUrl.hostname !== "localhost"
  ) {
    throw new Error("Tests must use the local test database");
  }

  const ownerId = randomUUID();
  const otherUserId = randomUUID();

const identities = new Map<string, string>([
    [randomUUID(), ownerId],
    [randomUUID(), otherUserId]
  ]);

  const tokens = Array.from(identities.keys());

  const authenticate: RequestHandler = (req, res, next) => {
    const token = req.get("Authorization")?.replace(/^Bearer /, "");
    const userId = token ? identities.get(token) : undefined;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    res.locals.testUserId = userId;
    next();
  };

  const app = express();

  app.use(express.json());

  app.use(
    "/api/events",
    createEventsRouter(
      authenticate,
      (req) => req.res?.locals.testUserId
    )
  );

  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });

    const address = server.address();

    if (!address || typeof address === "string") {
      throw new Error("Test server failed to start");
    }

    const baseUrl = `http://127.0.0.1:${address.port}/api/events`;

    await prisma.user.createMany({
      data: [ownerId, otherUserId].map((id) => ({
        id,
        firstName: "HTTP",
        lastName: "Test",
        email: `${id}@example.test`,
        passwordHash: "TEST_ONLY_INVALID_HASH"
      }))
    });

    const input = {
      title: "HTTP Test Wedding",
      type: "WEDDING",
      startDate: `${new Date().getUTCFullYear() + 1}-12-20T15:00:00+02:00`,
      endDate: `${new Date().getUTCFullYear() + 1}-12-20T22:00:00+02:00`,
      timeZone: "Africa/Cairo",
      city: "Cairo"
    };

    async function request(
      method: string,
      path = "",
      token?: string,
      body?: unknown
    ) {
      const headers: Record<string, string> = {
        "Content-Type": "application/json"
      };

      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined
          ? undefined
          : JSON.stringify(body)
      });

      return {
        status: response.status,
        body: await response.json()
      };
    }

    const unauthorized = await request("GET");

    assert.equal(unauthorized.status, 401);
    console.log("PASS: Reject unauthenticated request");

    const invalid = await request(
      "POST", "", tokens[0], { title: "" }
    );

    assert.equal(invalid.status, 400);
    console.log("PASS: Reject invalid event data");

    const created = await request(
      "POST", "", tokens[0], input
    );

    assert.equal(created.status, 201);
    assert.equal(created.body.data.ownerId, ownerId);

    const eventId = created.body.data.id;

    console.log("PASS: Create event");

    const listed = await request("GET", "", tokens[0]);

    assert.equal(listed.status, 200);
    assert.equal(listed.body.data.length, 1);
    assert.equal(listed.body.data[0].id, eventId);
    console.log("PASS: Retrieve event list");

    const found = await request(
      "GET", `/${eventId}`, tokens[0]
    );

    assert.equal(found.status, 200);
    assert.equal(found.body.data.id, eventId);
    console.log("PASS: Retrieve single event");

    const updated = await request(
      "PUT",
      `/${eventId}`,
      tokens[0],
      { ...input, title: "Updated HTTP Wedding" }
    );

    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.title, "Updated HTTP Wedding");
    console.log("PASS: Update event");

    const otherList = await request("GET", "", tokens[1]);

    assert.equal(otherList.status, 200);
    assert.equal(otherList.body.data.length, 0);
    console.log("PASS: Event list ownership");

    const otherRead = await request(
      "GET", `/${eventId}`, tokens[1]
    );

    assert.equal(otherRead.status, 404);
    console.log("PASS: Prevent unauthorized retrieval");

    const otherUpdate = await request(
      "PUT", `/${eventId}`, tokens[1], input
    );

    assert.equal(otherUpdate.status, 404);
    console.log("PASS: Prevent unauthorized update");

    const otherDelete = await request(
      "DELETE", `/${eventId}`, tokens[1]
    );

    assert.equal(otherDelete.status, 404);
    console.log("PASS: Prevent unauthorized deletion");

    const invalidId = await request(
      "GET", "/123", tokens[0]
    );

    assert.equal(invalidId.status, 400);
    console.log("PASS: Reject invalid event UUID");

    const deleted = await request(
      "DELETE", `/${eventId}`, tokens[0]
    );

    assert.equal(deleted.status, 200);
    console.log("PASS: Delete event");

    const missing = await request(
      "GET", `/${eventId}`, tokens[0]
    );

    assert.equal(missing.status, 404);
    console.log("PASS: Deleted event no longer exists");

    console.log("All 13 HTTP integration tests passed!");
  } finally {
    server.close();

    await prisma.event.deleteMany({
      where: {
        ownerId: { in: [ownerId, otherUserId] }
      }
    });

    await prisma.user.deleteMany({
      where: {
        id: { in: [ownerId, otherUserId] }
      }
    });
  }
}

runTests()
  .catch((error) => {
    console.error("HTTP integration test failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
