import type { Router } from "express";
import { financeEndpoint } from "./event-budget.routes";
import { financeIdSchema } from "../validators/event-budget.validator";
import {
  createExpensePaymentSchema,
  createExpenseRefundSchema,
  finalizeExpenseRefundSchema,
  createExpenseAdjustmentSchema
} from "../validators/expense-payment.validator";
import {
  listExpensePayments,
  recordExpensePayment,
  recordExpenseRefund,
  finalizeExpenseRefund,
  recordExpenseAdjustment
} from "../services/expense-payment.service";

export function registerExpensePaymentRoutes(router: Router): void {
  const path = "/:id/expenses/:expenseId/payments";
  router.get(path, financeEndpoint(async (req, res, id, ownerId) => {
    const data = await listExpensePayments(id, financeIdSchema.parse(req.params.expenseId), ownerId);
    res.status(200).json({ success: true, message: "Expense payments retrieved successfully", data });
  }));
  router.post(path, financeEndpoint(async (req, res, id, ownerId) => {
    const result = await recordExpensePayment(id, financeIdSchema.parse(req.params.expenseId), ownerId, createExpensePaymentSchema.parse(req.body));
    res.status(result.created ? 201 : 200).json({ success: true, message: "Expense payment recorded", data: result.data });
  }));
  router.post(path + "/:paymentId/refunds", financeEndpoint(async (req, res, id, ownerId) => {
    const result = await recordExpenseRefund(id, financeIdSchema.parse(req.params.expenseId), financeIdSchema.parse(req.params.paymentId), ownerId, createExpenseRefundSchema.parse(req.body));
    res.status(result.created ? 201 : 200).json({ success: true, message: "Expense refund recorded", data: result.data });
  }));
  router.patch(path + "/:paymentId/refunds/:refundId", financeEndpoint(async (req, res, id, ownerId) => {
    const data = await finalizeExpenseRefund(id, financeIdSchema.parse(req.params.expenseId), financeIdSchema.parse(req.params.paymentId), financeIdSchema.parse(req.params.refundId), ownerId, finalizeExpenseRefundSchema.parse(req.body));
    res.status(200).json({ success: true, message: "Expense refund finalized", data });
  }));
  router.post(path + "/:paymentId/adjustments", financeEndpoint(async (req, res, id, ownerId) => {
    const result = await recordExpenseAdjustment(id, financeIdSchema.parse(req.params.expenseId), financeIdSchema.parse(req.params.paymentId), ownerId, createExpenseAdjustmentSchema.parse(req.body));
    res.status(result.created ? 201 : 200).json({ success: true, message: "Expense payment adjustment recorded", data: result.data });
  }));
}
