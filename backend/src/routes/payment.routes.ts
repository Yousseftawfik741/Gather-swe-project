import { Router } from "express";
import { authenticateToken } from "../middleware/auth.middleware";
import { initiateCustomerPayment, getCustomerPaymentStatus } from "../controllers/payment.controller";
import { handlePaymobWebhook } from "../controllers/payment-webhook.controller";

const router = Router();

router.post(
  "/paymob/webhook",
  handlePaymobWebhook
);

router.use(authenticateToken);

router.post(
  "/bookings/:bookingId/initiate",
  initiateCustomerPayment
);

router.get("/bookings/:bookingId/status", getCustomerPaymentStatus);

export default router;
