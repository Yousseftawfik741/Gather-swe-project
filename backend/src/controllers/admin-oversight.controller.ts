import type { RequestHandler } from "express";
import { z } from "zod";
import { prisma } from "../config/database";
import type { AuthenticatedRequest } from "../middleware/auth.middleware";

const pageSchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
}).strict();

const id = z.uuid();
export const listOversight = (kind: "bookings" | "reviews" | "reports"): RequestHandler => async (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  const parsed = pageSchema.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ success: false, message: "Invalid pagination" }); return; }
  const { page, limit } = parsed.data;
  const pagination = { skip: (page - 1) * limit, take: limit };
  try {
    let records: unknown[], total: number;
    if (kind === "bookings") {
      [records, total] = await prisma.$transaction([
        prisma.booking.findMany({ ...pagination, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: {
          id: true, status: true, totalPrice: true, currency: true, scheduledAt: true,
          event: { select: { id: true, title: true, ownerId: true } },
          venue: { select: { id: true, name: true } },
          servicePackage: { select: { id: true, name: true } }
        } }), prisma.booking.count()
      ]);
    } else if (kind === "reviews") {
      [records, total] = await prisma.$transaction([
        prisma.review.findMany({ ...pagination, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: {
          id: true, bookingId: true, rating: true, comment: true, isModerationActive: true,
          createdAt: true, _count: { select: { reports: true } }
        } }), prisma.review.count()
      ]);
    } else {
      [records, total] = await prisma.$transaction([
        prisma.reviewReport.findMany({ ...pagination, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: {
          id: true, reviewId: true, reason: true, status: true, createdAt: true, resolvedAt: true,
          review: { select: { rating: true, comment: true, isModerationActive: true } }
        } }), prisma.reviewReport.count()
      ]);
    }
    res.json({ success: true, data: { records, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } } });
  } catch (error) { next(error); }
};

export const reportReview: RequestHandler = async (req, res, next) => {
  const reviewId = id.safeParse(req.params.reviewId), reporterId = id.safeParse((req as AuthenticatedRequest).userId);
  const body = z.object({ reason: z.string().trim().min(5).max(500) }).strict().safeParse(req.body);
  if (!reporterId.success) { res.status(401).json({ success: false, message: "Authentication required" }); return; }
  if (!reviewId.success || !body.success) { res.status(400).json({ success: false, message: "Invalid review report" }); return; }
  try {
    const review = await prisma.review.findFirst({ where: { id: reviewId.data, isModerationActive: true }, select: { userId: true } });
    if (!review) { res.status(404).json({ success: false, message: "Review not found" }); return; }
    if (review.userId === reporterId.data) { res.status(400).json({ success: false, message: "You cannot report your own review" }); return; }
    const report = await prisma.reviewReport.create({ data: { reviewId: reviewId.data, reporterId: reporterId.data, reason: body.data.reason }, select: { id: true, status: true } });
    res.status(201).json({ success: true, data: report });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") { res.status(409).json({ success: false, message: "You already reported this review" }); return; }
    next(error);
  }
};

export const moderateReview: RequestHandler = async (req, res, next) => {
  const reviewId = id.safeParse(req.params.reviewId);
  const body = z.object({ isModerationActive: z.boolean() }).strict().safeParse(req.body);
  if (!reviewId.success || !body.success) { res.status(400).json({ success: false, message: "Invalid review moderation request" }); return; }
  try {
    const result = await prisma.review.updateMany({ where: { id: reviewId.data }, data: body.data });
    if (!result.count) { res.status(404).json({ success: false, message: "Review not found" }); return; }
    res.json({ success: true, data: { id: reviewId.data, ...body.data } });
  } catch (error) { next(error); }
};

export const resolveReport: RequestHandler = async (req, res, next) => {
  const reportId = id.safeParse(req.params.reportId);
  const body = z.object({ status: z.enum(["RESOLVED", "DISMISSED"]) }).strict().safeParse(req.body);
  if (!reportId.success || !body.success) { res.status(400).json({ success: false, message: "Invalid report resolution" }); return; }
  try {
    const result = await prisma.reviewReport.updateMany({ where: { id: reportId.data, status: "PENDING" }, data: { status: body.data.status, resolvedAt: new Date() } });
    if (!result.count) { res.status(409).json({ success: false, message: "Pending report not found" }); return; }
    res.json({ success: true, data: { id: reportId.data, status: body.data.status } });
  } catch (error) { next(error); }
};
