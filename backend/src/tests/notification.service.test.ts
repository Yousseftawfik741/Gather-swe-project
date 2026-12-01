
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../config/database";
import {
  createNotification,
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  NotificationServiceError
} from "../services/notification.service";
import { notificationQuerySchema } from "../validators/notification.validator";

async function runTests() {
  const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

  if (databaseUrl.pathname !== "/gather_pr16_test") {
    throw new Error("Tests must use gather_pr16_test");
  }

  const userId = randomUUID();
  const otherUserId = randomUUID();

  try {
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

    const first = await createNotification(
      userId,
      "BOOKING_REQUESTED"
    );

    assert.equal(first.userId, userId);
    assert.equal(first.type, "BOOKING_REQUESTED");
    assert.equal(first.isRead, false);

    console.log("PASS: Create notification");

    const second = await createNotification(
      userId,
      "BOOKING_CONFIRMED"
    );

    const third = await createNotification(
      userId,
      "BOOKING_REJECTED"
    );

    console.log("PASS: Create multiple notifications");

    const otherNotification = await createNotification(
      otherUserId,
      "CANCELLATION_REQUESTED"
    );

    const allNotifications = await getNotifications(
      userId,
      notificationQuerySchema.parse({})
    );

    assert.equal(allNotifications.notifications.length, 3);
    assert.equal(allNotifications.pagination.total, 3);

    console.log("PASS: Retrieve user notifications");

    const firstPage = await getNotifications(
      userId,
      notificationQuerySchema.parse({
        page: "1",
        limit: "2"
      })
    );

    assert.equal(firstPage.notifications.length, 2);
    assert.equal(firstPage.pagination.totalPages, 2);

    console.log("PASS: Paginate notifications");

    const unreadNotifications = await getNotifications(
      userId,
      notificationQuerySchema.parse({
        isRead: "false"
      })
    );

    assert.equal(unreadNotifications.notifications.length, 3);

    console.log("PASS: Filter unread notifications");

    assert.equal(await getUnreadCount(userId), 3);

    console.log("PASS: Count unread notifications");

    const marked = await markAsRead(first.id, userId);

    assert.equal(marked.isRead, true);
    assert.ok(marked.readAt);

    console.log("PASS: Mark notification as read");

    const repeated = await markAsRead(first.id, userId);

    assert.equal(repeated.isRead, true);

    console.log("PASS: Handle already-read notification");

    await assert.rejects(
      () => markAsRead(otherNotification.id, userId),
      (error: unknown) =>
        error instanceof NotificationServiceError &&
        error.statusCode === 404
    );

    console.log("PASS: Prevent unauthorized notification access");

    assert.equal(await getUnreadCount(userId), 2);

    console.log("PASS: Update unread count");

    const markedAll = await markAllAsRead(userId);

    assert.equal(markedAll.updatedCount, 2);
    assert.equal(await getUnreadCount(userId), 0);

    console.log("PASS: Mark all notifications as read");

    const otherUserCount = await getUnreadCount(otherUserId);

    assert.equal(otherUserCount, 1);

    console.log("PASS: Preserve other user's notifications");

    const finalNotification = await prisma.notification.findUniqueOrThrow({
      where: {
        id: second.id
      }
    });

    assert.equal(finalNotification.isRead, true);

    const thirdNotification = await prisma.notification.findUniqueOrThrow({
      where: {
        id: third.id
      }
    });

    assert.equal(thirdNotification.isRead, true);

    console.log("PASS: Verify notification read status");
    console.log("All 12 notification service tests passed!");
  } finally {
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
  }
}

runTests()
  .catch((error) => {
    console.error("Notification service tests failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
