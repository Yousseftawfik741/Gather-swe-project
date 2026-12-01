
import { prisma } from "../config/database";
import {
  getNotificationMessage,
  type NotificationMessageType
} from "../utils/notification.messages";
import type { NotificationQueryInput } from "../validators/notification.validator";

export class NotificationServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "NotificationServiceError";
  }
}

export async function createNotification(
  userId: string,
  type: NotificationMessageType,
  bookingId?: string
) {
  const content = getNotificationMessage(type);

  return prisma.notification.create({
    data: {
      userId,
      bookingId: bookingId ?? null,
      type,
      title: content.title,
      message: content.message
    }
  });
}

export async function getNotifications(
  userId: string,
  query: NotificationQueryInput
) {
  const { page, limit, isRead } = query;

  const where = {
    userId,
    ...(isRead !== undefined ? { isRead } : {})
  };

  const [notifications, total] = await prisma.$transaction([
    prisma.notification.findMany({
      where,
      orderBy: {
        createdAt: "desc"
      },
      skip: (page - 1) * limit,
      take: limit
    }),
    prisma.notification.count({ where })
  ]);

  return {
    notifications,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  };
}

export async function getUnreadCount(userId: string) {
  return prisma.notification.count({
    where: {
      userId,
      isRead: false
    }
  });
}

export async function markAsRead(
  notificationId: string,
  userId: string
) {
  const result = await prisma.notification.updateMany({
    where: {
      id: notificationId,
      userId,
      isRead: false
    },
    data: {
      isRead: true,
      readAt: new Date()
    }
  });

  if (result.count === 0) {
    const existing = await prisma.notification.findFirst({
      where: {
        id: notificationId,
        userId
      }
    });

    if (!existing) {
      throw new NotificationServiceError(
        "Notification not found",
        404
      );
    }

    return existing;
  }

  return prisma.notification.findFirstOrThrow({
    where: {
      id: notificationId,
      userId
    }
  });
}

export async function markAllAsRead(userId: string) {
  const result = await prisma.notification.updateMany({
    where: {
      userId,
      isRead: false
    },
    data: {
      isRead: true,
      readAt: new Date()
    }
  });

  return {
    updatedCount: result.count
  };
}
