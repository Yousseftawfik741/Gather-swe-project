
import type { Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.middleware";
import {
  PaymentServiceError,
  initiateBookingPayment
} from "../services/payment.service";
import { z } from "zod";

const initiatePaymentSchema = z.object({
  type: z.literal("FULL"),
  phoneNumber: z.string().trim().min(1).max(30)
});

export async function initiateCustomerPayment(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    const bookingId = req.params.bookingId;

    if (
      typeof bookingId !== "string" ||
      !z.string().uuid().safeParse(bookingId).success
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
      return;
    }

    const parsed = initiatePaymentSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid payment data",
        errors: parsed.error.flatten().fieldErrors
      });
      return;
    }

    const result = await initiateBookingPayment({
      customerId: req.userId,
      bookingId,
      type: parsed.data.type,
      phoneNumber: parsed.data.phoneNumber
    });

    res.status(201).json({
      success: true,
      message: "Payment initiated successfully",
      data: {
        paymentId: result.payment.id,
        bookingId: result.payment.bookingId,
        type: result.payment.type,
        status: result.payment.status,
        amount: result.payment.amount.toString(),
        currency: result.payment.currency,
        checkoutUrl: result.checkoutUrl
      }
    });
  } catch (error) {
    if (error instanceof PaymentServiceError) {
      res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
      return;
    }

    next(error);
  }
}
