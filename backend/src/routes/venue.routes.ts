
import { Router } from "express";
import {
  listVenues,
  getVenueById,
  createVenue,
  updateVenue,
  deactivateVenue,
  reactivateVenue,
  addVenueImage,
  updateVenueImage,
  deleteVenueImage,
} from "../controllers/venue.controller";
import { authenticateToken } from "../middleware/auth.middleware";
import { requireApprovedProvider } from "../middleware/marketplace.middleware";

const router = Router();

router.get("/", listVenues);

router.get("/:venueId", getVenueById);

router.post(
  "/",
  authenticateToken,
  requireApprovedProvider,
  createVenue,
);

router.patch(
  "/:venueId",
  authenticateToken,
  requireApprovedProvider,
  updateVenue,
);

router.delete(
  "/:venueId",
  authenticateToken,
  requireApprovedProvider,
  deactivateVenue,
);

router.patch(
  "/:venueId/reactivate",
  authenticateToken,
  requireApprovedProvider,
  reactivateVenue,
);

router.post(
  "/:venueId/images",
  authenticateToken,
  requireApprovedProvider,
  addVenueImage,
);

router.patch(
  "/:venueId/images/:imageId",
  authenticateToken,
  requireApprovedProvider,
  updateVenueImage,
);

router.delete(
  "/:venueId/images/:imageId",
  authenticateToken,
  requireApprovedProvider,
  deleteVenueImage,
);

export default router;
