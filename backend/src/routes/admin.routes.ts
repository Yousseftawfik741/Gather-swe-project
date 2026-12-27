import { listOversight, moderateReview, resolveReport } from "../controllers/admin-oversight.controller";

import { Router } from "express";
import { authenticateToken } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/marketplace.middleware";
import {
  listAdminVenues,
  listAdminVenuePackages,
  moderateVenuePackage,
  listAdminServicePackages,
  moderateServicePackage,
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

router.get("/venue-packages", listAdminVenuePackages);
router.patch("/venue-packages/:packageId/status", moderateVenuePackage);
router.get("/service-packages", listAdminServicePackages);
router.patch("/service-packages/:packageId/status", moderateServicePackage);

router.get("/users", listAdminUsers);
router.get("/users/:userId", getAdminUser);
router.patch("/users/:userId/status", moderateUserStatus);

router.get("/bookings", listOversight("bookings"));
router.get("/reviews", listOversight("reviews"));
router.patch("/reviews/:reviewId/status", moderateReview);
router.get("/reports", listOversight("reports"));
router.patch("/reports/:reportId/status", resolveReport);

export default router;
