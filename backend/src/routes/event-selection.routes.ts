import type { Request, RequestHandler, Response, Router } from "express";
import { z, ZodError } from "zod";
import {
  selectionIdSchema,
  createEventSelectionSchema,
  updateEventSelectionSchema,
  rebookEventSelectionSchema,
  submitEventSelectionsSchema
} from "../validators/event-selection.validator";
import {
  createEventSelection,
  getEventSelections,
  updateEventSelection,
  removeEventSelection,
  EventSelectionServiceError
} from "../services/event-selection.service";
import type { SelectionParentKind } from "../services/event-selection.service";
import { getEventSelectionReview } from "../services/event-selection-review.service";
import {
  submitEventSelections,
  SelectionReviewConflictError
} from "../services/event-selection-submission.service";
import { rebookEventSelection } from "../services/event-selection-rebooking.service";
import { BookingServiceError } from "../services/booking.service";

const reviewQuerySchema = z.object({
  selectionIds: z.union([
    selectionIdSchema.transform((id) => [id]),
    z.array(selectionIdSchema).min(1).max(50)
  ]).optional()
}).strict().refine(
  (query) => !query.selectionIds ||
    new Set(query.selectionIds).size === query.selectionIds.length,
  { message: "Duplicate selection IDs are not allowed", path: ["selectionIds"] }
);

type SelectionAction = (
  req: Request,
  res: Response,
  parentId: string,
  ownerId: string
) => Promise<void>;

function selectionEndpoint(action: SelectionAction): RequestHandler {
  return async (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");

    const owner = selectionIdSchema.safeParse(res.locals.ownerId);

    if (!owner.success) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    try {
      const parentId = selectionIdSchema.parse(req.params.id);
      await action(req, res, parentId, owner.data);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({
          success: false,
          message: "Invalid selection request",
          errors: error.flatten()
        });
        return;
      }

      if (error instanceof SelectionReviewConflictError) {
        res.status(409).json({
          success: false,
          message: error.message,
          data: { review: error.review }
        });
        return;
      }

      if (
        error instanceof EventSelectionServiceError ||
        error instanceof BookingServiceError
      ) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message
        });
        return;
      }

      next(error);
    }
  };
}

function sendSelection(
  res: Response,
  status: number,
  message: string,
  data: unknown
): void {
  res.status(status).json({ success: true, message, data });
}

export function registerEventSelectionRoutes(
  router: Router,
  kind: SelectionParentKind
): void {
  router.get("/:id/selections", selectionEndpoint(async (_req, res, id, ownerId) => {
    const data = await getEventSelections(kind, id, ownerId);
    sendSelection(res, 200, "Selections retrieved successfully", data);
  }));

  router.post("/:id/selections", selectionEndpoint(async (req, res, id, ownerId) => {
    const input = createEventSelectionSchema.parse(req.body);
    const data = await createEventSelection(kind, id, ownerId, input);
    sendSelection(res, 201, "Selection created successfully", data);
  }));

  router.get("/:id/review", selectionEndpoint(async (req, res, id, ownerId) => {
    const query = reviewQuerySchema.parse(req.query);
    const data = await getEventSelectionReview(kind, id, ownerId, query.selectionIds);
    sendSelection(res, 200, "Selection review retrieved successfully", data);
  }));

  if (kind === "event") {
    router.post("/:id/selections/submit", selectionEndpoint(async (req, res, id, ownerId) => {
      const input = submitEventSelectionsSchema.parse(req.body);
      const data = await submitEventSelections(id, ownerId, input);
      sendSelection(
        res,
        data.replayed ? 200 : 201,
        data.replayed ? "Existing submission retrieved" : "Selections submitted successfully",
        data
      );
    }));

    router.post("/:id/selections/:selectionId/rebook", selectionEndpoint(async (req, res, id, ownerId) => {
      const selectionId = selectionIdSchema.parse(req.params.selectionId);
      const input = rebookEventSelectionSchema.parse(req.body === undefined ? {} : req.body);
      const data = await rebookEventSelection(id, selectionId, ownerId, input);
      sendSelection(res, 200, "Rebooking selection retrieved successfully", data);
    }));
  }

  router.patch("/:id/selections/:selectionId", selectionEndpoint(async (req, res, id, ownerId) => {
    const selectionId = selectionIdSchema.parse(req.params.selectionId);
    const input = updateEventSelectionSchema.parse(req.body);
    const data = await updateEventSelection(kind, id, selectionId, ownerId, input);
    sendSelection(res, 200, "Selection updated successfully", data);
  }));

  router.delete("/:id/selections/:selectionId", selectionEndpoint(async (req, res, id, ownerId) => {
    const selectionId = selectionIdSchema.parse(req.params.selectionId);
    const data = await removeEventSelection(kind, id, selectionId, ownerId);
    sendSelection(res, 200, "Selection removed successfully", data);
  }));
}
