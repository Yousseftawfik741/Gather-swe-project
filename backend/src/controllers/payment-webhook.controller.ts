
import type { Request, Response, NextFunction } from "express";
import {
  PaymentWebhookError,
  processPaymobWebhook
} from "../services/payment-webhook.service";

export async function handlePaymobWebhook(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const hmac = req.query.hmac;

    if (typeof hmac !== "string") {
      res.status(400).json({
        success: false,
        message: "Missing Paymob HMAC."
      });
      return;
    }

    const transaction = req.body?.obj;

    const result = await processPaymobWebhook(
      transaction,
      hmac
    );

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    if (error instanceof PaymentWebhookError) {
      res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
      return;
    }

    next(error);
  }
}
