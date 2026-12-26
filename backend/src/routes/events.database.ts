import { Router } from "express";
import { registerGuestInvitationRoutes } from "./guest-invitation.routes";
import { registerEventSeatingRoutes } from "./event-seating.routes";
import { registerEventPlanningRoutes } from "./event-planning.routes";
import { registerEventSelectionRoutes } from "./event-selection.routes";
import { registerEventBudgetRoutes } from "./event-budget.routes";
import { registerEventExpenseRoutes } from "./event-expense.routes";
import type { Request, RequestHandler } from "express";
import {
  eventSchema,
  eventIdSchema
} from "../validators/event.validator";
import {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  EventLifecycleError
} from "../services/event.service";

export function createEventsRouter(
  authenticate: RequestHandler,
  getAuthenticatedUserId: (req: Request) => string | undefined
) {
  const router = Router();

  router.use(authenticate);

  router.use((req, res, next) => {
    const ownerId = getAuthenticatedUserId(req);

    if (!ownerId || !eventIdSchema.safeParse(ownerId).success) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    res.locals.ownerId = ownerId;
    next();
  });

  registerEventSelectionRoutes(router, "event");
  registerEventPlanningRoutes(router, "event");
  registerEventSeatingRoutes(router);
  registerGuestInvitationRoutes(router);
  registerEventBudgetRoutes(router);
  registerEventExpenseRoutes(router);

  router.get("/", async (_req, res) => {
    try {
      const events = await getEvents(res.locals.ownerId);

      res.status(200).json({
        success: true,
        message: "Events retrieved successfully!",
        data: events
      });
    } catch (error) {
      console.error("Failed to retrieve events:", error);

      res.status(500).json({
        success: false,
        message: "Failed to retrieve events"
      });
    }
  });

  router.post("/", async (req, res) => {
    const validation = eventSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid event data",
        errors: validation.error.flatten()
      });
      return;
    }

    try {
      const event = await createEvent(
        res.locals.ownerId,
        validation.data
      );

      res.status(201).json({
        success: true,
        message: "Event created successfully!",
        data: event
      });
    } catch (error) {
      console.error("Failed to create event:", error);

      res.status(500).json({
        success: false,
        message: "Failed to create event"
      });
    }
  });

  router.get("/:id", async (req, res) => {
    const validation = eventIdSchema.safeParse(req.params.id);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid event ID"
      });
      return;
    }

    try {
      const event = await getEventById(
        validation.data,
        res.locals.ownerId
      );

      if (!event) {
        res.status(404).json({
          success: false,
          message: "Event not found"
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: "Event retrieved successfully!",
        data: event
      });
    } catch (error) {
      console.error("Failed to retrieve event:", error);

      res.status(500).json({
        success: false,
        message: "Failed to retrieve event"
      });
    }
  });

  router.put("/:id", async (req, res) => {
    const idValidation = eventIdSchema.safeParse(req.params.id);

    if (!idValidation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid event ID"
      });
      return;
    }

    const validation = eventSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid event data",
        errors: validation.error.flatten()
      });
      return;
    }

    try {
      const event = await updateEvent(
        idValidation.data,
        res.locals.ownerId,
        validation.data
      );

      res.status(200).json({
        success: true,
        message: "Event updated successfully!",
        data: event
      });
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2025"
      ) {
        res.status(404).json({
          success: false,
          message: "Event not found"
        });
        return;
      }

      if (error instanceof EventLifecycleError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message
        });
        return;
      }

      console.error("Failed to update event:", error);

      res.status(500).json({
        success: false,
        message: "Failed to update event"
      });
    }
  });

  router.delete("/:id", async (req, res) => {
    const validation = eventIdSchema.safeParse(req.params.id);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid event ID"
      });
      return;
    }

    const eventId = validation.data;
    const ownerId = res.locals.ownerId;

    try {
      const event = await getEventById(eventId, ownerId);

      if (!event) {
        res.status(404).json({
          success: false,
          message: "Event not found"
        });
        return;
      }

      if (event.status !== "DRAFT") {
        res.status(409).json({
          success: false,
          message: "Only draft events can be deleted"
        });
        return;
      }

      const deletedEvent = await deleteEvent(eventId, ownerId);

      res.status(200).json({
        success: true,
        message: "Event deleted successfully!",
        data: deletedEvent
      });
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error
      ) {
        if (error.code === "P2025") {
          try {
            const event = await getEventById(eventId, ownerId);

            if (!event) {
              res.status(404).json({
                success: false,
                message: "Event not found"
              });
              return;
            }

            res.status(409).json({
              success: false,
              message: "Event cannot be deleted in its current state"
            });
            return;
          } catch (lookupError) {
            console.error("Failed to verify event:", lookupError);

            res.status(500).json({
              success: false,
              message: "Failed to delete event"
            });
            return;
          }
        }

        if (error.code === "P2003") {
          res.status(409).json({
            success: false,
            message: "Event has related records and cannot be deleted"
          });
          return;
        }
      }

      console.error("Failed to delete event:", error);

      res.status(500).json({
        success: false,
        message: "Failed to delete event"
      });
    }
  });

  return router;
}
