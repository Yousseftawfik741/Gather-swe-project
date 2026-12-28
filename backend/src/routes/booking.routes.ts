
import { Router } from "express";
import {
  createCustomerBooking,
  listCustomerBookings,
  getCustomerBooking,
  listProviderBookings,
  getProviderBooking,
  updateBookingDecision,
  completeProviderBooking,
  requestCancellation,
  updateCancellationDecision
} from "../controllers/booking.controller";
import { authenticateToken } from "../middleware/auth.middleware";
import { requireApprovedProvider } from "../middleware/marketplace.middleware";

const router = Router();

router.use(authenticateToken);

router.post("/", createCustomerBooking);
router.get("/my", listCustomerBookings);

router.get(
  "/provider",
  requireApprovedProvider,
  listProviderBookings
);

router.get(
  "/provider/:bookingId",
  requireApprovedProvider,
  getProviderBooking
);

router.patch(
  "/provider/:bookingId/decision",
  requireApprovedProvider,
  updateBookingDecision
);

router.patch(
  "/provider/:bookingId/complete",
  requireApprovedProvider,
  completeProviderBooking
);

router.post(
  "/:bookingId/cancellation",
  requestCancellation
);

router.patch(
  "/cancellations/:cancellationId/decision",
  requireApprovedProvider,
  updateCancellationDecision
);

router.get("/:bookingId", getCustomerBooking);

export default router;
