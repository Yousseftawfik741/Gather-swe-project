import type { Router } from "express";
import { registerExpensePaymentRoutes } from "./expense-payment.routes";
import { financeEndpoint } from "./event-budget.routes";
import { financeIdSchema } from "../validators/event-budget.validator";
import {
  createExpenseSchema,
  updateExpenseSchema,
  voidExpenseSchema
} from "../validators/event-expense.validator";
import {
  createEventExpense,
  getEventExpense,
  listEventExpenses,
  updateEventExpense,
  voidEventExpense
} from "../services/event-expense.service";

export function registerEventExpenseRoutes(router: Router): void {
  registerExpensePaymentRoutes(router);
  router.get("/:id/expenses", financeEndpoint(async (_req, res, id, ownerId) => {
    const data = await listEventExpenses(id, ownerId);
    res.status(200).json({ success: true, message: "Expenses retrieved successfully", data });
  }));

  router.post("/:id/expenses", financeEndpoint(async (req, res, id, ownerId) => {
    const data = await createEventExpense(id, ownerId, createExpenseSchema.parse(req.body));
    res.status(201).json({ success: true, message: "Expense created successfully", data });
  }));

  router.get("/:id/expenses/:expenseId", financeEndpoint(async (req, res, id, ownerId) => {
    const data = await getEventExpense(id, financeIdSchema.parse(req.params.expenseId), ownerId);
    res.status(200).json({ success: true, message: "Expense retrieved successfully", data });
  }));

  router.patch("/:id/expenses/:expenseId", financeEndpoint(async (req, res, id, ownerId) => {
    const data = await updateEventExpense(
      id, financeIdSchema.parse(req.params.expenseId), ownerId, updateExpenseSchema.parse(req.body)
    );
    res.status(200).json({ success: true, message: "Expense updated successfully", data });
  }));

  router.post("/:id/expenses/:expenseId/void", financeEndpoint(async (req, res, id, ownerId) => {
    const data = await voidEventExpense(
      id, financeIdSchema.parse(req.params.expenseId), ownerId, voidExpenseSchema.parse(req.body)
    );
    res.status(200).json({ success: true, message: "Expense voided successfully", data });
  }));
}
