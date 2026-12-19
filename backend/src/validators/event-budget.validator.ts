import { z } from "zod";

export const financeIdSchema = z.uuid();
export const nonnegativeMoneySchema = z.string().regex(
  /^(?:0|[1-9][0-9]{0,9})(?:\.[0-9]{1,2})?$/,
  "Provide a nonnegative decimal string with at most two decimal places"
);

export const updateEventBudgetSchema = z.object({
  plannedBudget: nonnegativeMoneySchema.nullable()
}).strict();

export type UpdateEventBudgetInput = z.infer<typeof updateEventBudgetSchema>;
