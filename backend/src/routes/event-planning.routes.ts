import { raw, type Router, type Request, type RequestHandler, type Response } from "express";
import { z, ZodError } from "zod";
import type { Prisma } from "../generated/prisma/client";
import { groupSchema, guestSchema, guestUpdateSchema, listSchema, guestListSchema, exportSchema, taskSchema, taskUpdateSchema, emptySchema } from "../validators/event-planning.validator";
import { PlanningError, planningTransaction, ownedPlanning, guestSelect, requireGuest, requireGroup, archiveGuest, guestStats, importGuests, exportGuests, checklistTasks, initializeChecklist, checklistProgress, type PlanningKind } from "../services/event-planning.service";
import { GuestCsvError, parseGuestCsv, MAX_GUEST_CSV_BYTES } from "../utils/guest-csv";

type Context = Awaited<ReturnType<typeof ownedPlanning>>;
type Operation = (tx: Prisma.TransactionClient, ctx: Context, req: Request) => Promise<unknown>;
const id = z.uuid();
const key = (ctx: Context) => ctx.details?.id;
const needed = (ctx: Context) => {
  if (!ctx.details) throw new PlanningError("Planning record not found", 404);
  return ctx.details.id;
};
function failure(e: unknown, res: Response) {
  if (e instanceof ZodError) { res.status(400).json({ success: false, message: "Invalid planning request", errors: e.flatten() }); return; }
  if (e instanceof GuestCsvError) { res.status(400).json({ success: false, message: "Invalid guest CSV", errors: e.issues }); return; }
  if (e instanceof PlanningError) { res.status(e.statusCode).json({ success: false, message: e.message }); return; }
  res.status(500).json({ success: false, message: "Planning operation failed" });
}
export function registerEventPlanningRoutes(router: Router, kind: PlanningKind) {
  const endpoint = (write: boolean, operation: Operation, status = 200): RequestHandler => async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const parentId = id.parse(req.params.id);
      const ownerId = id.parse(res.locals.ownerId);
      const result = await planningTransaction(async tx => operation(tx, await ownedPlanning(tx, kind, parentId, ownerId, write), req));
      res.status(status).json({ success: true, data: result });
    } catch (e) { failure(e, res); }
  };
  router.get("/:id/guest-groups", endpoint(false, async (tx, ctx, req) => {
    const q = listSchema.parse(req.query);
    return key(ctx) ? tx.guestGroup.findMany({ where: { planningDetailsId: key(ctx), ...(q.includeArchived ? {} : { archivedAt: null }) }, orderBy: [{ name: "asc" }, { id: "asc" }] }) : [];
  }));
  router.post("/:id/guest-groups", endpoint(true, async (tx, ctx, req) => {
    const data = groupSchema.parse(req.body);
    return tx.guestGroup.create({ data: { ...data, planningDetailsId: needed(ctx) } });
  }, 201));
  router.patch("/:id/guest-groups/:groupId", endpoint(true, async (tx, ctx, req) => {
    const groupId = id.parse(req.params.groupId);
    await requireGroup(tx, needed(ctx), groupId);
    return tx.guestGroup.update({ where: { id: groupId }, data: groupSchema.parse(req.body) });
  }));
  router.delete("/:id/guest-groups/:groupId", endpoint(true, async (tx, ctx, req) => {
    const groupId = id.parse(req.params.groupId);
    await requireGroup(tx, needed(ctx), groupId);
    if (await tx.eventGuest.count({ where: { groupId, planningDetailsId: needed(ctx), archivedAt: null } })) throw new PlanningError("Move active guests before archiving this group", 409);
    return tx.guestGroup.update({ where: { id: groupId }, data: { archivedAt: new Date() } });
  }));
  router.get("/:id/guests", endpoint(false, async (tx, ctx, req) => {
    const q = guestListSchema.parse(req.query), page = q.page ?? 1, limit = q.limit ?? 50;
    if (!key(ctx)) return { guests: [], total: 0, page, limit };
    const where: Prisma.EventGuestWhereInput = { planningDetailsId: needed(ctx), ...(q.includeArchived ? {} : { archivedAt: null }),
      ...(q.groupId ? { groupId: q.groupId } : {}), ...(q.rsvpStatus ? { rsvpStatus: q.rsvpStatus } : {}),
      ...(q.search ? { name: { contains: q.search, mode: "insensitive" } } : {}) };
    const total = await tx.eventGuest.count({ where });
    const guests = await tx.eventGuest.findMany({ where, select: guestSelect, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (page - 1) * limit, take: limit });
    return { guests, total, page, limit };
  }));
  router.post("/:id/guests", endpoint(true, async (tx, ctx, req) => {
    const data = guestSchema.parse(req.body);
    if (data.groupId) await requireGroup(tx, needed(ctx), data.groupId);
    return tx.eventGuest.create({ data: { ...data, planningDetailsId: needed(ctx) }, select: guestSelect });
  }, 201));
  router.get("/:id/guests/stats", endpoint(false, async (tx, ctx) => guestStats(tx, key(ctx), ctx.guestCount)));
  const csvParser = raw({ type: "text/csv", limit: MAX_GUEST_CSV_BYTES });
  router.post("/:id/guests/import", (req, res, next) => {
    if (!req.is("text/csv")) { res.status(415).json({ success: false, message: "Expected text/csv" }); return; }
    csvParser(req, res, e => {
      if (e) { res.status(e.status === 413 ? 413 : 400).json({ success: false, message: "Invalid or oversized CSV body" }); return; }
      next();
    });
  }, endpoint(true, async (tx, ctx, req) => {
    if (!Buffer.isBuffer(req.body)) throw new PlanningError("Expected CSV bytes", 400);
    return importGuests(tx, needed(ctx), parseGuestCsv(req.body));
  }, 201));
  router.get("/:id/guests/export", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const parentId = id.parse(req.params.id), ownerId = id.parse(res.locals.ownerId);
      const q = exportSchema.parse(req.query);
      const csv = await planningTransaction(async tx => {
        const ctx = await ownedPlanning(tx, kind, parentId, ownerId, false);
        return exportGuests(tx, key(ctx), q.includeContacts ?? false);
      });
      res.setHeader("Content-Disposition", 'attachment; filename="guests-' + parentId + '.csv"');
      res.type("text/csv").send(csv);
    } catch (e) { failure(e, res); }
  });
  router.get("/:id/guests/:guestId", endpoint(false, async (tx, ctx, req) => {
    const guest = await tx.eventGuest.findFirst({ where: { id: id.parse(req.params.guestId), planningDetailsId: needed(ctx) }, select: guestSelect });
    if (!guest) throw new PlanningError("Guest not found", 404);
    return guest;
  }));
  router.patch("/:id/guests/:guestId", endpoint(true, async (tx, ctx, req) => {
    const guestId = id.parse(req.params.guestId), data = guestUpdateSchema.parse(req.body);
    await requireGuest(tx, needed(ctx), guestId);
    if (data.groupId) await requireGroup(tx, needed(ctx), data.groupId);
    return tx.eventGuest.update({ where: { id: guestId }, data, select: guestSelect });
  }));
  router.delete("/:id/guests/:guestId", endpoint(true, async (tx, ctx, req) => archiveGuest(tx, needed(ctx), id.parse(req.params.guestId))));
  router.get("/:id/checklist", endpoint(false, async (tx, ctx, req) => checklistTasks(tx, key(ctx), listSchema.parse(req.query).includeArchived)));
  router.get("/:id/checklist/progress", endpoint(false, async (tx, ctx) => checklistProgress(tx, key(ctx))));
  router.post("/:id/checklist/initialize", endpoint(true, async (tx, ctx, req) => {
    emptySchema.parse(req.body ?? {});
    return initializeChecklist(tx, needed(ctx), ctx.type);
  }));
  router.post("/:id/checklist", endpoint(true, async (tx, ctx, req) => {
    const { dueAt, position, ...data } = taskSchema.parse(req.body);
    const max = (await tx.eventChecklistTask.aggregate({ where: { planningDetailsId: needed(ctx) }, _max: { position: true } }))._max.position ?? -1;
    const next = position ?? max + 1;
    if (next > 2147483647) throw new PlanningError("Checklist position limit reached", 409);
    return tx.eventChecklistTask.create({ data: { ...data, position: next, dueAt: dueAt ? new Date(dueAt) : null, planningDetailsId: needed(ctx) } });
  }, 201));
  router.patch("/:id/checklist/:taskId", endpoint(true, async (tx, ctx, req) => {
    const taskId = id.parse(req.params.taskId), { dueAt, completed, ...data } = taskUpdateSchema.parse(req.body);
    const task = await tx.eventChecklistTask.findFirst({ where: { id: taskId, planningDetailsId: needed(ctx), archivedAt: null } });
    if (!task) throw new PlanningError("Active checklist task not found", 404);
    return tx.eventChecklistTask.update({ where: { id: taskId }, data: { ...data,
      ...(dueAt !== undefined ? { dueAt: dueAt ? new Date(dueAt) : null } : {}),
      ...(completed !== undefined ? { completedAt: completed ? task.completedAt ?? new Date() : null } : {}) } });
  }));
  router.delete("/:id/checklist/:taskId", endpoint(true, async (tx, ctx, req) => {
    const taskId = id.parse(req.params.taskId);
    const task = await tx.eventChecklistTask.findFirst({ where: { id: taskId, planningDetailsId: needed(ctx), archivedAt: null } });
    if (!task) throw new PlanningError("Active checklist task not found", 404);
    return tx.eventChecklistTask.update({ where: { id: taskId }, data: { archivedAt: new Date() } });
  }));
}
