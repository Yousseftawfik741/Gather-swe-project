import { reportReview } from "../controllers/admin-oversight.controller";
import { Router } from "express";
import {
  createReview,
  deleteReview,
  getMyReviews,
  getServiceReviews,
  getVenueReviews,
  updateReview,
} from "../controllers/review.controller";
import { authenticateToken } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/marketplace.middleware";

const router = Router();

router.get("/venues/:venueId", getVenueReviews);
router.get("/services/:serviceId", getServiceReviews);

router.post("/:reviewId/report", authenticateToken, reportReview);

router.use(authenticateToken, requireRole("CUSTOMER"));

router.post("/bookings/:bookingId", createReview);
router.get("/my", getMyReviews);
router.patch("/:reviewId", updateReview);
router.delete("/:reviewId", deleteReview);

export default router;
