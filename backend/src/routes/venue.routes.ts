import { venueAvailabilityController } from "../controllers/availability.controller";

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
import { listPackages, listOwnedPackages, createPackage, updatePackage } from "./venue-package.routes";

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

router.get(
  "/:venueId/availability",
  venueAvailabilityController.getPublicAvailability
);

router.get(
  "/:venueId/availability/schedule",
  authenticateToken,
  requireApprovedProvider,
  venueAvailabilityController.getProviderSchedule
);

router.put(
  "/:venueId/availability/schedule",
  authenticateToken,
  requireApprovedProvider,
  venueAvailabilityController.updateSchedule
);

router.post(
  "/:venueId/availability/exceptions",
  authenticateToken,
  requireApprovedProvider,
  venueAvailabilityController.createException
);

router.patch(
  "/:venueId/availability/exceptions/:exceptionId",
  authenticateToken,
  requireApprovedProvider,
  venueAvailabilityController.updateException
);

router.delete(
  "/:venueId/availability/exceptions/:exceptionId",
  authenticateToken,
  requireApprovedProvider,
  venueAvailabilityController.removeException
);

router.get("/:venueId/packages", listPackages);
router.get("/:venueId/packages/manage", authenticateToken, requireApprovedProvider, listOwnedPackages);

router.post(
  "/:venueId/packages",
  authenticateToken,
  requireApprovedProvider,
  createPackage
);

router.patch(
  "/:venueId/packages/:packageId",
  authenticateToken,
  requireApprovedProvider,
  updatePackage
);

export default router;
