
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

export default router;
