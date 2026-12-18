import { z } from "zod";
import { nonnegativeMoneySchema } from "./event-budget.validator";

export const positiveMoneySchema = nonnegativeMoneySchema.refine(
  value => /[1-9]/.test(value),
  "Amount must be greater than zero"
);

export const createExpenseSchema = z.object({
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(1000),
  amount: positiveMoneySchema,
  incurredAt: z.iso.datetime({ offset: true }).nullable().optional()
}).strict();

export const updateExpenseSchema = createExpenseSchema.partial().refine(
  value => Object.keys(value).length > 0,
  "At least one expense field is required"
);

export const voidExpenseSchema = z.object({
  reason: z.string().trim().min(1).max(1000)
}).strict();

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;
export type VoidExpenseInput = z.infer<typeof voidExpenseSchema>;
