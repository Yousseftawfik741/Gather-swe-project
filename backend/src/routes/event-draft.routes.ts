import { Router } from "express";
import { registerEventPlanningRoutes } from "./event-planning.routes";
import { registerEventSelectionRoutes } from "./event-selection.routes";
import type { Request, RequestHandler } from "express";

import {
  eventDraftIdSchema,
  eventDraftSchema,
  eventDraftUpdateSchema
} from "../validators/event-draft.validator";

import {
  createEventDraft,
  getEventDrafts,
  getEventDraftById,
  updateEventDraft,
  deleteEventDraft,
  completeEventDraft,
  EventDraftServiceError
} from "../services/event-draft.service";

export function createEventDraftsRouter(
  authenticate: RequestHandler,
  getAuthenticatedUserId: (req: Request) => string | undefined
) {
  const router = Router();

  router.use(authenticate);

  router.use((req, res, next) => {
    const ownerId = getAuthenticatedUserId(req);

    if (!ownerId || !eventDraftIdSchema.safeParse(ownerId).success) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    res.locals.ownerId = ownerId;
    next();
  });

  registerEventSelectionRoutes(router, "draft");
  registerEventPlanningRoutes(router, "draft");

  router.post("/", async (req, res) => {
    const validation = eventDraftSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid event draft data",
        errors: validation.error.flatten()
      });
      return;
    }

    try {
      const draft = await createEventDraft(
        res.locals.ownerId,
        validation.data
      );

      res.status(201).json({
        success: true,
        message: "Event draft created successfully!",
        data: draft
      });
    } catch (error) {
      console.error("Failed to create event draft:", error);

      res.status(500).json({
        success: false,
        message: "Failed to create event draft"
      });
    }
  });
  router.get("/", async (_req, res) => {
    try {
      const drafts = await getEventDrafts(
        res.locals.ownerId
      );

      res.status(200).json({
        success: true,
        message: "Event drafts retrieved successfully!",
        data: drafts
      });
    } catch (error) {
      console.error("Failed to retrieve event drafts:", error);

      res.status(500).json({
        success: false,
        message: "Failed to retrieve event drafts"
      });
    }
  });
    router.get("/:id", async (req, res) => {
    const validation = eventDraftIdSchema.safeParse(
      req.params.id
    );

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid event draft ID"
      });
      return;
    }

    try {
      const draft = await getEventDraftById(
        validation.data,
        res.locals.ownerId
      );

      if (!draft) {
        res.status(404).json({
          success: false,
          message: "Event draft not found"
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: "Event draft retrieved successfully!",
        data: draft
    });
    } catch (error) {
    console.error("Failed to retrieve event draft:", error);

    res.status(500).json({
        success: false,
        message: "Failed to retrieve event draft"
    });
    }
});
  router.patch("/:id", async (req, res) => {
    const idValidation = eventDraftIdSchema.safeParse(
      req.params.id
    );

    if (!idValidation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid event draft ID"
      });
      return;
    }

    const validation = eventDraftUpdateSchema.safeParse(
      req.body
    );

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid event draft data",
        errors: validation.error.flatten()
      });
      return;
    }

    try {
      const draft = await updateEventDraft(
        idValidation.data,
        res.locals.ownerId,
        validation.data
      );

      if (!draft) {
        res.status(404).json({
          success: false,
          message: "Event draft not found"
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: "Event draft updated successfully!",
        data: draft
      });
    } catch (error) {
      if (error instanceof EventDraftServiceError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message
        });
        return;
      }

      console.error("Failed to update event draft:", error);

      res.status(500).json({
        success: false,
        message: "Failed to update event draft"
      });
    }
  });
  router.delete("/:id", async (req, res) => {
    const validation = eventDraftIdSchema.safeParse(
      req.params.id
    );

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid event draft ID"
      });
      return;
    }

    try {
      const deleted = await deleteEventDraft(
        validation.data,
        res.locals.ownerId
      );

      if (!deleted) {
        res.status(404).json({
          success: false,
          message: "Deletable event draft not found"
        });
        return;
      }

      res.status(204).send();
    } catch (error) {
      if (error instanceof EventDraftServiceError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message
        });
        return;
      }

      console.error("Failed to delete event draft:", error);

      res.status(500).json({
        success: false,
        message: "Failed to delete event draft"
      });
    }
  });
    router.post("/:id/complete", async (req, res) => {
    const validation = eventDraftIdSchema.safeParse(
      req.params.id
    );

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid event draft ID"
      });
      return;
    }

    const body = req.body;

    if (
      body !== undefined &&
      (
        body === null ||
        typeof body !== "object" ||
        Array.isArray(body) ||
        Object.keys(body).length > 0
      )
    ) {
      res.status(400).json({
        success: false,
        message: "Completion does not accept additional data"
      });
      return;
    }

    try {
      const event = await completeEventDraft(
        validation.data,
        res.locals.ownerId
      );

      res.status(200).json({
        success: true,
        message: "Event draft completed successfully!",
        data: event
      });
    } catch (error) {
      if (error instanceof EventDraftServiceError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message
        });
        return;
      }

      console.error("Failed to complete event draft:", error);

      res.status(500).json({
        success: false,
        message: "Failed to complete event draft"
      });
    }
  });
return router;

}
