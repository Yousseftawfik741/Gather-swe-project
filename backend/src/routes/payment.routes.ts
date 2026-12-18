
import { Router } from "express";
import { authenticateToken } from "../middleware/auth.middleware";
import { initiateCustomerPayment } from "../controllers/payment.controller";
import { handlePaymobWebhook } from "../controllers/payment-webhook.controller";

const router = Router();

// Paymob server-to-server webhook.
// Must remain outside customer authentication.
router.post(
  "/paymob/webhook",
  handlePaymobWebhook
);

// Customer payment endpoints require authentication.
router.use(authenticateToken);

router.post(
  "/bookings/:bookingId/initiate",
  initiateCustomerPayment
);

export default router;
