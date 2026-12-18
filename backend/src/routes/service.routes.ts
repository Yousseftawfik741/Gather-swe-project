
import { Router } from "express";
import { serviceAvailabilityController } from "../controllers/availability.controller";
import {
  createService,
  listServices,
  updateService,
  updateServiceEventTypes,
  updateServiceStatus,
} from "../controllers/service.controller";
import {
  createServicePackage,
  listServicePackages,
  updateServicePackage,
  updateServicePackageStatus,
} from "../controllers/service-package.controller";
import { authenticateToken } from "../middleware/auth.middleware";
import { requireApprovedProvider } from "../middleware/marketplace.middleware";

const router = Router();

router.get("/", listServices);

router.post(
  "/",
  authenticateToken,
  requireApprovedProvider,
  createService,
);

router.patch(
  "/:serviceId/event-types",
  authenticateToken,
  requireApprovedProvider,
  updateServiceEventTypes,
);

router.patch(
  "/:serviceId/status",
  authenticateToken,
  requireApprovedProvider,
  updateServiceStatus,
);

router.patch(
  "/:serviceId",
  authenticateToken,
  requireApprovedProvider,
  updateService,
);

router.get(
  "/:serviceId/packages",
  authenticateToken,
  requireApprovedProvider,
  listServicePackages,
);

router.post(
  "/:serviceId/packages",
  authenticateToken,
  requireApprovedProvider,
  createServicePackage,
);

router.patch(
  "/:serviceId/packages/:packageId/status",
  authenticateToken,
  requireApprovedProvider,
  updateServicePackageStatus,
);

router.patch(
  "/:serviceId/packages/:packageId",
  authenticateToken,
  requireApprovedProvider,
  updateServicePackage,
);

router.get(
  "/:serviceId/availability",
  serviceAvailabilityController.getPublicAvailability,
);

router.get(
  "/:serviceId/availability/schedule",
  authenticateToken,
  requireApprovedProvider,
  serviceAvailabilityController.getProviderSchedule,
);

router.put(
  "/:serviceId/availability/schedule",
  authenticateToken,
  requireApprovedProvider,
  serviceAvailabilityController.updateSchedule,
);

router.post(
  "/:serviceId/availability/exceptions",
  authenticateToken,
  requireApprovedProvider,
  serviceAvailabilityController.createException,
);

router.patch(
  "/:serviceId/availability/exceptions/:exceptionId",
  authenticateToken,
  requireApprovedProvider,
  serviceAvailabilityController.updateException,
);

router.delete(
  "/:serviceId/availability/exceptions/:exceptionId",
  authenticateToken,
  requireApprovedProvider,
  serviceAvailabilityController.removeException,
);

export default router;
