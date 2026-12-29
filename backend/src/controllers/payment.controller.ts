import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import type { Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.middleware";
import {
  PaymentServiceError,
  initiateBookingPayment,
  getBookingPaymentStatus
} from "../services/payment.service";
import { z } from "zod";

const lifetime = 30 * 60 * 1000;

function checkoutKey() {
  return createHmac("sha256", process.env.JWT_SECRET!).update("gather:paymob:resume:v1").digest();
}

function sealCheckout(url: string, identity: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", checkoutKey(), iv);
  cipher.setAAD(Buffer.from(identity));
  const encrypted = Buffer.concat([cipher.update(url, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

function resumeCheckout(value: unknown, identity: string) {
  if (typeof value !== "string") return;
  try {
    const bytes = Buffer.from(value, "base64url");
    const cipher = createDecipheriv("aes-256-gcm", checkoutKey(), bytes.subarray(0, 12));
    cipher.setAAD(Buffer.from(identity));
    cipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString("utf8");
  } catch {
    return;
  }
}

const initiatePaymentSchema = z.strictObject({
  type: z.enum(["FULL", "DEPOSIT"]),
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

    res.setHeader("Cache-Control", "no-store");
    res.cookie("gatherCheckout", sealCheckout(result.checkoutUrl, [req.userId, bookingId, result.payment.id].join(":")), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/payments/bookings/" + bookingId + "/status",
      maxAge: lifetime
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

export async function getCustomerPaymentStatus(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const bookingId = req.params.bookingId;

    if (typeof bookingId !== "string" || !z.uuid().safeParse(bookingId).success) {
      res.status(400).json({ success: false, message: "Invalid booking ID" });
      return;
    }

    const data = await getBookingPaymentStatus(req.userId, bookingId);

    res.setHeader("Cache-Control", "no-store");
    const pending = data.payments.find(item => item.status === "PENDING");
    const checkoutUrl = pending && data.bookingStatus === "CONFIRMED" &&
      Date.now() - pending.createdAt.getTime() < lifetime
      ? resumeCheckout(req.cookies?.gatherCheckout, [req.userId, bookingId, pending.id].join(":"))
      : undefined;
    res.status(200).json({ success: true, data: { ...data, checkoutUrl } });
  } catch (error) {
    if (error instanceof PaymentServiceError) {
      res.status(error.statusCode).json({ success: false, message: error.message });
      return;
    }

    next(error);
  }
}
