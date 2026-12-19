import { Router, type RequestHandler, type Request, type Response } from "express";
import { ZodError, z } from "zod";
import type { Prisma } from "../generated/prisma/client";
import { PlanningError, ownedPlanning, planningTransaction } from "../services/event-planning.service";
import { EventFinanceError } from "../services/event-finance.service";
import { issueInvitation, revokeInvitation, invitationHistory, respondInvitation, getPublicInvitation, issueQr, recordCheckIn, attendanceHistory } from "../services/guest-invitation.service";
import { eventSummary } from "../services/event-summary.service";
import { invitationIssueSchema, tokenRequestSchema, rsvpRequestSchema } from "../validators/guest-invitation.validator";

const id = z.uuid();
function failure(error: unknown, res: Response) {
  if (error instanceof ZodError) {
    res.status(400).json({ success: false, message: "Invalid invitation or check-in request" });
    return;
  }
  if (error instanceof PlanningError || error instanceof EventFinanceError) {
    res.status(error.statusCode).json({ success: false, message: error.message });
    return;
  }
  res.status(500).json({ success: false, message: "Guest operation failed" });
}

function privateHeaders(res: Response) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Referrer-Policy", "no-referrer");
}

type Context = { eventId: string; ownerId: string; detailsId?: string };
type Operation = (tx: Prisma.TransactionClient, ctx: Context, req: Request) => Promise<unknown>;
function details(ctx: Context) {
  if (!ctx.detailsId) throw new PlanningError("Planning record not found", 404);
  return ctx.detailsId;
}

export function registerGuestInvitationRoutes(router: Router) {
  const endpoint = (write: boolean, operation: Operation, status = 200): RequestHandler => async (req, res) => {
    privateHeaders(res);
    try {
      const eventId = id.parse(req.params.id), ownerId = id.parse(res.locals.ownerId);
      const data = await planningTransaction(async tx => {
        const ctx = await ownedPlanning(tx, "event", eventId, ownerId, write);
        return operation(tx, { eventId, ownerId, detailsId: ctx.details?.id }, req);
      });
      res.status(status).json({ success: true, data });
    } catch (error) { failure(error, res); }
  };
  router.post("/:id/guests/:guestId/invitations", endpoint(true, async (tx, ctx, req) => {
    invitationIssueSchema.parse(req.body ?? {});
    return issueInvitation(tx, ctx.eventId, details(ctx), ctx.ownerId, id.parse(req.params.guestId));
  }, 201));
  router.get("/:id/guests/:guestId/invitations", endpoint(false, async (tx, ctx, req) => invitationHistory(tx, details(ctx), id.parse(req.params.guestId))));
  router.post("/:id/guests/:guestId/invitations/:invitationId/revoke", endpoint(true, async (tx, ctx, req) => {
    invitationIssueSchema.parse(req.body ?? {});
    return revokeInvitation(tx, details(ctx), id.parse(req.params.guestId), id.parse(req.params.invitationId));
  }));
  router.post("/:id/guests/:guestId/qr", endpoint(true, async (tx, ctx, req) => {
    invitationIssueSchema.parse(req.body ?? {});
    return issueQr(tx, ctx.eventId, details(ctx), ctx.ownerId, id.parse(req.params.guestId));
  }, 201));
  router.post("/:id/check-ins", endpoint(true, async (tx, ctx, req) =>
    recordCheckIn(tx, ctx.eventId, details(ctx), ctx.ownerId, tokenRequestSchema.parse(req.body).token), 201));
  router.get("/:id/check-ins", endpoint(false, async (tx, ctx) => attendanceHistory(tx, ctx.detailsId)));
  router.get("/:id/export", endpoint(false, async (tx, ctx) => eventSummary(tx, ctx.eventId, ctx.ownerId)));
}

function publicRateLimit(): RequestHandler {
  const buckets = new Map<string, { count: number; until: number }>();
  const maxKeys = 10000;
  const windowMs = 60000;
  const maxRequests = 60;
  let lastSweep = 0;
  return (req, res, next) => {
    privateHeaders(res);
    const now = Date.now();
    if (now - lastSweep >= windowMs || buckets.size >= maxKeys) {
      for (const [key, bucket] of buckets) if (bucket.until <= now) buckets.delete(key);
      lastSweep = now;
    }
    const key = req.ip || req.socket.remoteAddress || "unknown";
    let bucket = buckets.get(key);
    if (!bucket || bucket.until <= now) {
      if (!bucket && buckets.size >= maxKeys) {
        res.setHeader("Retry-After", "60");
        res.status(429).json({ success: false, message: "Too many invitation requests" });
        return;
      }
      bucket = { count: 0, until: now + windowMs };
      buckets.set(key, bucket);
    }
    if (++bucket.count > maxRequests) {
      res.setHeader("Retry-After", String(Math.max(1, Math.ceil((bucket.until - now) / 1000))));
      res.status(429).json({ success: false, message: "Too many invitation requests" });
      return;
    }
    next();
  };
}

export function createPublicGuestInvitationRouter() {
  const router = Router();
  router.use(publicRateLimit());
  router.post("/details", async (req, res) => {
    try {
      const { token } = tokenRequestSchema.parse(req.body);
      const data = await planningTransaction(tx => getPublicInvitation(tx, token));
      res.json({ success: true, data });
    } catch (error) { failure(error, res); }
  });
  router.post("/respond", async (req, res) => {
    try {
      const { token, response } = rsvpRequestSchema.parse(req.body);
      const data = await planningTransaction(tx => respondInvitation(tx, token, response));
      res.json({ success: true, data });
    } catch (error) { failure(error, res); }
  });
  return router;
}
