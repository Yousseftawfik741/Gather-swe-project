import { z } from "zod";
import { positiveMoneySchema } from "./event-expense.validator";

const operationKey = z.string().trim().min(1).max(200);
const reason = z.string().trim().min(1).max(1000);
const timestamp = z.iso.datetime({ offset: true });

export const createExpensePaymentSchema = z.object({
  amount: positiveMoneySchema,
  paidAt: timestamp,
  idempotencyKey: operationKey
}).strict();

export const createExpenseRefundSchema = z.object({
  amount: positiveMoneySchema,
  reason,
  idempotencyKey: operationKey
}).strict();

export const finalizeExpenseRefundSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("SUCCEEDED"), refundedAt: timestamp }).strict(),
  z.object({ status: z.literal("FAILED") }).strict(),
  z.object({ status: z.literal("CANCELLED") }).strict()
]);

export const createExpenseAdjustmentSchema = z.object({
  amountDelta: z.string().regex(/^-?(?:0|[1-9][0-9]{0,9})(?:\.[0-9]{1,2})?$/)
    .refine(value => /[1-9]/.test(value), "Adjustment cannot be zero"),
  reason,
  idempotencyKey: operationKey
}).strict();

export type CreateExpensePaymentInput = z.infer<typeof createExpensePaymentSchema>;
export type CreateExpenseRefundInput = z.infer<typeof createExpenseRefundSchema>;
export type FinalizeExpenseRefundInput = z.infer<typeof finalizeExpenseRefundSchema>;
export type CreateExpenseAdjustmentInput = z.infer<typeof createExpenseAdjustmentSchema>;
