
import { Router } from "express";
import { authenticateToken } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/marketplace.middleware";
import {
  listAdminVenues,
  moderateVenue,
  listAdminServices,
  moderateService,
  listAdminUsers,
  getAdminUser,
  moderateUserStatus,
} from "../controllers/admin-moderation.controller";

const router = Router();

router.use(authenticateToken, requireRole("ADMIN"));

router.get("/venues", listAdminVenues);
router.patch("/venues/:venueId/status", moderateVenue);

router.get("/services", listAdminServices);
router.patch("/services/:serviceId/status", moderateService);

router.get("/users", listAdminUsers);
router.get("/users/:userId", getAdminUser);
router.patch("/users/:userId/status", moderateUserStatus);

export default router;
