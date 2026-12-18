
import { Router } from "express";
import {
  favoriteService,
  favoriteVenue,
  listFavorites,
  unfavoriteService,
  unfavoriteVenue,
} from "../controllers/favorite.controller";
import { authenticateToken } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/marketplace.middleware";

const router = Router();

router.use(authenticateToken, requireRole("CUSTOMER"));

router.get("/", listFavorites);

router.post("/venues/:venueId", favoriteVenue);
router.delete("/venues/:venueId", unfavoriteVenue);

router.post("/services/:serviceId", favoriteService);
router.delete("/services/:serviceId", unfavoriteService);

export default router;
