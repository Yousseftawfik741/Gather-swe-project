import { serviceAvailabilityController } from "../controllers/availability.controller";

import { Router } from "express";
import {
  listServices,
  updateServiceEventTypes,
} from "../controllers/service.controller";
import { authenticateToken } from "../middleware/auth.middleware";
import { requireApprovedProvider } from "../middleware/marketplace.middleware";

const router = Router();

router.get("/", listServices);

router.patch(
  "/:serviceId/event-types",
  authenticateToken,
  requireApprovedProvider,
  updateServiceEventTypes,
);


router.get(
  "/:serviceId/availability",
  serviceAvailabilityController.getPublicAvailability
);

router.get(
  "/:serviceId/availability/schedule",
  authenticateToken,
  requireApprovedProvider,
  serviceAvailabilityController.getProviderSchedule
);

router.put(
  "/:serviceId/availability/schedule",
  authenticateToken,
  requireApprovedProvider,
  serviceAvailabilityController.updateSchedule
);

router.post(
  "/:serviceId/availability/exceptions",
  authenticateToken,
  requireApprovedProvider,
  serviceAvailabilityController.createException
);

router.patch(
  "/:serviceId/availability/exceptions/:exceptionId",
  authenticateToken,
  requireApprovedProvider,
  serviceAvailabilityController.updateException
);

router.delete(
  "/:serviceId/availability/exceptions/:exceptionId",
  authenticateToken,
  requireApprovedProvider,
  serviceAvailabilityController.removeException
);

export default router;
