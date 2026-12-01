
import { Router } from "express";
import { authenticateToken } from "../middleware/auth.middleware";
import {
  listNotifications,
  getNotificationUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead
} from "../controllers/notification.controller";

const router = Router();

router.use(authenticateToken);

router.get("/", listNotifications);
router.get("/unread-count", getNotificationUnreadCount);
router.patch("/read-all", markAllNotificationsAsRead);
router.patch("/:notificationId/read", markNotificationAsRead);
export default router;
