import type { Router, RequestHandler } from "express";
import { z } from "zod";
import { planningTransaction, PlanningError } from "../services/event-planning.service";

import { seatingPlanSchema } from "../validators/event-seating.validator";

export function registerEventSeatingRoutes(router: Router) {
  const endpoint = (write: boolean): RequestHandler => async (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    const eventId = z.uuid().safeParse(req.params.id);
    const ownerId = z.uuid().safeParse(res.locals.ownerId);
    if (!ownerId.success) { res.status(401).json({ success: false, message: "Authentication required" }); return; }
    if (!eventId.success) { res.status(400).json({ success: false, message: "Invalid event identifier" }); return; }
    const supplied = write ? seatingPlanSchema.safeParse(req.body) : null;
    if (supplied && !supplied.success) { res.status(400).json({ success: false, message: "Invalid seating plan. Check table names, capacities and guest assignments.", errors: supplied.error.flatten() }); return; }
    try {
      const data = await planningTransaction(async tx => {
        const event = await tx.event.findFirst({
          where: { id: eventId.data, ownerId: ownerId.data },
          select: { id: true, status: true, seatingPlan: true, planningDetails: { select: { id: true } } }
        });
        if (!event) throw new PlanningError("Event not found", 404);
        const guests = event.planningDetails ? await tx.eventGuest.findMany({
          where: { planningDetailsId: event.planningDetails.id, archivedAt: null },
          select: { id: true }
        }) : [];
        const active = new Set(guests.map(guest => guest.id));
        if (supplied?.success) {
          if (event.status === "CANCELLED" || event.status === "COMPLETED") throw new PlanningError("This event is read-only", 409);
          if (supplied.data.tables.some(table => table.guestIds.some(id => !active.has(id)))) throw new PlanningError("Only active guests of this event may be assigned seats", 400);
          await tx.event.update({ where: { id: event.id }, data: { seatingPlan: supplied.data } });
          return supplied.data;
        }
        const stored = seatingPlanSchema.safeParse(event.seatingPlan);
        return stored.success ? { tables: stored.data.tables.map(table => ({ ...table, guestIds: table.guestIds.filter(id => active.has(id)) })) } : { tables: [] };
      });
      res.json({ success: true, data });
    } catch (error) {
      if (error instanceof PlanningError) { res.status(error.statusCode).json({ success: false, message: error.message }); return; }
      next(error);
    }
  };
  router.get("/:id/seating", endpoint(false));
  router.put("/:id/seating", endpoint(true));
}
