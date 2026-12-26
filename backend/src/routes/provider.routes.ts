
import { Router } from "express";
import {
  getMyProviderProfile,
  updateMyProviderProfile,
  listPendingProviders,
  updateProviderStatus,
  getPublicProvider,
  getProviderDashboard,
  listMyProviderVenues,
} from "../controllers/provider.controller";
import { listMyProviderServices } from "../controllers/provider-services.controller";
import { authenticateToken } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/marketplace.middleware";

const router = Router();

router.post("/", authenticateToken, (_req, res) => {
  res.status(403).json({ success: false, message: "Provider accounts must be created through separate registration" });
});

router.get(
  "/me",
  authenticateToken,
  requireRole("PROVIDER"),
  getMyProviderProfile,
);

router.patch(
  "/me",
  authenticateToken,
  requireRole("PROVIDER"),
  updateMyProviderProfile,
);

router.get(
  "/me/dashboard",
  authenticateToken,
  requireRole("PROVIDER"),
  getProviderDashboard,
);

router.get(
  "/me/venues",
  authenticateToken,
  requireRole("PROVIDER"),
  listMyProviderVenues,
);

router.get(
  "/me/services",
  authenticateToken,
  requireRole("PROVIDER"),
  listMyProviderServices,
);

router.get(
  "/pending",
  authenticateToken,
  requireRole("ADMIN"),
  listPendingProviders,
);

router.patch(
  "/:providerId/status",
  authenticateToken,
  requireRole("ADMIN"),
  updateProviderStatus,
);

router.get("/:providerId", getPublicProvider);

export default router;
