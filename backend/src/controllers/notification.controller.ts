
import type { Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.middleware";
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  NotificationServiceError
} from "../services/notification.service";
import {
  notificationIdSchema,
  notificationQuerySchema
} from "../validators/notification.validator";

function handleError(
  error: unknown,
  next: NextFunction,
  res: Response
) {
  if (error instanceof NotificationServiceError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message
    });
    return;
  }

  next(error);
}

export async function listNotifications(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    const parsed = notificationQuerySchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid notification query",
        errors: parsed.error.flatten().fieldErrors
      });
      return;
    }

    const result = await getNotifications(req.userId, parsed.data);

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
}

export async function getNotificationUnreadCount(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    const count = await getUnreadCount(req.userId);

    res.status(200).json({
      success: true,
      data: { count }
    });
  } catch (error) {
    next(error);
  }
}

export async function markNotificationAsRead(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    const parsedId = notificationIdSchema.safeParse(
      req.params.notificationId
    );

    if (!parsedId.success) {
      res.status(400).json({
        success: false,
        message: "Invalid notification ID"
      });
      return;
    }

    const notification = await markAsRead(
      parsedId.data,
      req.userId
    );

    res.status(200).json({
      success: true,
      message: "Notification marked as read",
      data: { notification }
    });
  } catch (error) {
    handleError(error, next, res);
  }
}

export async function markAllNotificationsAsRead(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    const result = await markAllAsRead(req.userId);

    res.status(200).json({
      success: true,
      message: "All notifications marked as read",
      data: result
    });
  } catch (error) {
    next(error);
  }
}
