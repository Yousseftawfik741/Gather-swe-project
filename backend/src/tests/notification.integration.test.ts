
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import request from "supertest";
import app from "../app";
import { prisma } from "../config/database";
import { generateAccessToken } from "../utils/token";

describe("Notification API", () => {
  const userId = randomUUID();
  const otherUserId = randomUUID();

  let firstNotificationId: string;
  let otherNotificationId: string;
  let token: string;

  before(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

    if (databaseUrl.pathname !== "/gather_pr16_test") {
      throw new Error("Tests must use gather_pr16_test");
    }

    process.env.JWT_SECRET = "GatherDevelopmentTestSecret123456789!";

    await prisma.user.createMany({
      data: [
        {
          id: userId,
          firstName: "Notification",
          lastName: "Owner",
          email: `${userId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH"
        },
        {
          id: otherUserId,
          firstName: "Other",
          lastName: "User",
          email: `${otherUserId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH"
        }
      ]
    });

    token = generateAccessToken(userId);

    const first = await prisma.notification.create({
      data: {
        userId,
        type: "BOOKING_REQUESTED",
        title: "New booking request",
        message: "You have received a new booking request."
      }
    });

    firstNotificationId = first.id;

    const other = await prisma.notification.create({
      data: {
        userId: otherUserId,
        type: "BOOKING_CONFIRMED",
        title: "Booking confirmed",
        message: "Your booking request has been confirmed."
      }
    });

    otherNotificationId = other.id;
  });

  after(async () => {
    await prisma.notification.deleteMany({
      where: {
        userId: {
          in: [userId, otherUserId]
        }
      }
    });

    await prisma.user.deleteMany({
      where: {
        id: {
          in: [userId, otherUserId]
        }
      }
    });
  });

  it("rejects unauthenticated requests", async () => {
    const response = await request(app)
      .get("/api/notifications");

    assert.equal(response.status, 401);
  });

  it("retrieves authenticated user notifications", async () => {
    const response = await request(app)
      .get("/api/notifications")
      .set("Cookie", `accessToken=${token}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.notifications.length, 1);
    assert.equal(
      response.body.data.notifications[0].userId,
      userId
    );
  });

  it("rejects invalid pagination", async () => {
    const response = await request(app)
      .get("/api/notifications?page=0")
      .set("Cookie", `accessToken=${token}`);

    assert.equal(response.status, 400);
  });

  it("retrieves unread notification count", async () => {
    const response = await request(app)
      .get("/api/notifications/unread-count")
      .set("Cookie", `accessToken=${token}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.count, 1);
  });

  it("marks a notification as read", async () => {
    const response = await request(app)
      .patch(`/api/notifications/${firstNotificationId}/read`)
      .set("Cookie", `accessToken=${token}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.notification.isRead, true);
  });

  it("rejects invalid notification IDs", async () => {
    const response = await request(app)
      .patch("/api/notifications/invalid-id/read")
      .set("Cookie", `accessToken=${token}`);

    assert.equal(response.status, 400);
  });

  it("prevents access to another user's notification", async () => {
    const response = await request(app)
      .patch(`/api/notifications/${otherNotificationId}/read`)
      .set("Cookie", `accessToken=${token}`);

    assert.equal(response.status, 404);
  });

  it("marks all notifications as read", async () => {
    await prisma.notification.create({
      data: {
        userId,
        type: "BOOKING_CONFIRMED",
        title: "Booking confirmed",
        message: "Your booking request has been confirmed."
      }
    });

    const response = await request(app)
      .patch("/api/notifications/read-all")
      .set("Cookie", `accessToken=${token}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.updatedCount, 1);
  });

  it("returns zero unread notifications after marking all as read", async () => {
    const response = await request(app)
      .get("/api/notifications/unread-count")
      .set("Cookie", `accessToken=${token}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.count, 0);
  });
});
