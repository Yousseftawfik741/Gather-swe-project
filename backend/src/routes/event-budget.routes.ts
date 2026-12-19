import type { Request, RequestHandler, Response, Router } from "express";
import { ZodError } from "zod";
import { EventFinanceError } from "../services/event-finance.service";
import { getEventBudget, updateEventBudget } from "../services/event-budget.service";
import { financeIdSchema, updateEventBudgetSchema } from "../validators/event-budget.validator";

type FinanceAction = (req: Request, res: Response, eventId: string, ownerId: string) => Promise<void>;

export function financeEndpoint(action: FinanceAction): RequestHandler {
  return async (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    const owner = financeIdSchema.safeParse(res.locals.ownerId);
    if (!owner.success) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }
    try {
      await action(req, res, financeIdSchema.parse(req.params.id), owner.data);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ success: false, message: "Invalid financial request", errors: error.flatten() });
        return;
      }
      if (error instanceof EventFinanceError) {
        res.status(error.statusCode).json({ success: false, message: error.message });
        return;
      }
      next(error);
    }
  };
}

export function registerEventBudgetRoutes(router: Router): void {
  router.get("/:id/budget", financeEndpoint(async (_req, res, id, ownerId) => {
    const data = await getEventBudget(id, ownerId);
    res.status(200).json({ success: true, message: "Event budget retrieved successfully", data });
  }));

  router.patch("/:id/budget", financeEndpoint(async (req, res, id, ownerId) => {
    const input = updateEventBudgetSchema.parse(req.body);
    const data = await updateEventBudget(id, ownerId, input);
    res.status(200).json({ success: true, message: "Event budget updated successfully", data });
  }));
}
