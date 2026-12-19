import { prisma } from "../config/database";
import { createEvent } from "./event.service";
import { eventDraftCompletionSchema } from "../validators/event-draft.validator";
import type { Prisma } from "../generated/prisma/client";
import type {
  EventDraftInput
} from "../validators/event-draft.validator";

export class EventDraftServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "EventDraftServiceError";
  }
}

async function withSerializableRetry<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
  maxAttempts = 5
): Promise<T> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: "Serializable"
      });
    } catch (error) {
      const isSerializationConflict =
        (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2034"
        ) ||
        (
          error instanceof Error &&
          error.name === "DriverAdapterError" &&
          error.message === "TransactionWriteConflict"
        );

      if (!isSerializationConflict) {
        throw error;
      }

      if (attempt === maxAttempts) {
        throw new EventDraftServiceError(
          "Draft operation conflicts with another request. Please try again.",
          409
        );
      }

      await new Promise((resolve) =>
        setTimeout(resolve, 50 * attempt)
      );
    }
  }

  throw new EventDraftServiceError(
    "Transaction retry limit exceeded",
    409
  );
}

export async function createEventDraft(
  ownerId: string,
  input: EventDraftInput
) {
  return prisma.eventDraft.create({
    data: {
      ownerId,
      title: input.title ?? null,
      description: input.description ?? null,
      type: input.type ?? null,
      startDate: input.startDate
        ? new Date(input.startDate)
        : null,
      endDate: input.endDate
        ? new Date(input.endDate)
        : null,
      timeZone: input.timeZone ?? null,
      city: input.city ?? null,
      address: input.address ?? null,
      guestCount: input.guestCount ?? null,
      plannedBudget: input.plannedBudget ?? null,
      externalVenueName: input.externalVenueName ?? null,
      externalVenueAddress: input.externalVenueAddress ?? null,
      externalVenueCity: input.externalVenueCity ?? null
    }
  });
}

export async function getEventDrafts(ownerId: string) {
  return prisma.eventDraft.findMany({
    where: {
      ownerId,
      completedAt: null
    },
    orderBy: {
      updatedAt: "desc"
    }
  });
}

export async function getEventDraftById(
  draftId: string,
  ownerId: string
) {
  return prisma.eventDraft.findFirst({
    where: {
      id: draftId,
      ownerId
    }
  });
}

export async function updateEventDraft(
  draftId: string,
  ownerId: string,
  input: import("../validators/event-draft.validator").EventDraftUpdateInput
) {
  return withSerializableRetry(async (tx) => {
    const draft = await tx.eventDraft.findFirst({
      where: {
        id: draftId,
        ownerId
      }
    });

    if (!draft) {
      return null;
    }

    if (draft.completedAt) {
      throw new EventDraftServiceError(
        "Completed drafts cannot be updated",
        409
      );
    }

    const startDate = input.startDate !== undefined
      ? new Date(input.startDate)
      : draft.startDate;

    const endDate = input.endDate !== undefined
      ? input.endDate
        ? new Date(input.endDate)
        : null
      : draft.endDate;

    if (startDate && endDate && endDate <= startDate) {
      throw new EventDraftServiceError(
        "End date must be after start date",
        400
      );
    }

    return tx.eventDraft.update({
      where: {
        id: draftId,
        ownerId,
        completedAt: null
      },
      data: {
        ...input,
        startDate,
        endDate
      }
    });
  });
}

export async function deleteEventDraft(
  draftId: string,
  ownerId: string
) {
  try {
    return await withSerializableRetry(async (tx) => {
      const draft = await tx.eventDraft.findFirst({
        where: { id: draftId, ownerId }
      });

      if (!draft) return false;

      const history = await tx.eventSelection.findFirst({
        where: {
          OR: [{ eventDraftId: draftId }, { originDraftId: draftId }]
        },
        select: { id: true }
      });

      if (history) {
        throw new EventDraftServiceError(
          "Event draft has selection history and cannot be deleted",
          409
        );
      }

      const planningHistory = await tx.eventPlanningDetails.findFirst({
        where: { OR: [{ eventDraftId: draftId }, { originDraftId: draftId }] },
        select: { id: true }
      });
      if (planningHistory) {
        throw new EventDraftServiceError("Event draft has planning history and cannot be deleted", 409);
      }
      if (draft.completedAt) return false;

      const result = await tx.eventDraft.deleteMany({
        where: {
          id: draftId,
          ownerId,
          completedAt: null,
          selections: { none: {} },
          historicalSelections: { none: {} },
          planningDetails: { is: null },
          historicalPlanningDetails: { is: null }
        }
      });

      return result.count > 0;
    });
  } catch (error) {
    if (typeof error === "object" && error !== null &&
      "code" in error && error.code === "P2003") {
      throw new EventDraftServiceError(
        "Event draft has related records and cannot be deleted",
        409
      );
    }
    throw error;
  }
}

export async function completeEventDraft(
  draftId: string,
  ownerId: string
) {
  return withSerializableRetry(async (tx) => {
    const draft = await tx.eventDraft.findFirst({
      where: {
        id: draftId,
        ownerId
      }
    });

    if (!draft) {
      throw new EventDraftServiceError(
        "Event draft not found",
        404
      );
    }

    if (draft.completedAt) {
      if (draft.completedEventId) {
        const event = await tx.event.findFirst({
          where: {
            id: draft.completedEventId,
            ownerId
          }
        });

        if (event) {
          return event;
        }
      }

      throw new EventDraftServiceError(
        "This draft has already been completed",
        409
      );
    }

    const validation = eventDraftCompletionSchema.safeParse({
      guestCount: draft.guestCount,
      title: draft.title,
      description: draft.description,
      type: draft.type,
      startDate: draft.startDate?.toISOString(),
      endDate: draft.endDate?.toISOString() ?? null,
      timeZone: draft.timeZone,
      city: draft.city,
      address: draft.address,
      externalVenueName: draft.externalVenueName,
      externalVenueAddress: draft.externalVenueAddress,
      externalVenueCity: draft.externalVenueCity
    });

    if (!validation.success) {
      throw new EventDraftServiceError(
        "Event draft is incomplete or invalid",
        400
      );
    }

    const createdEvent = await createEvent(
      ownerId,
      validation.data,
      tx
    );

    const event = await tx.event.update({
      where: { id: createdEvent.id },
      data: {
        plannedBudget: draft.plannedBudget,
        currency: draft.currency
      }
    });

    await tx.eventSelection.updateMany({
      where: { eventDraftId: draftId },
      data: {
        eventDraftId: null,
        eventId: event.id
      }
    });

    await tx.eventPlanningDetails.updateMany({
      where: { eventDraftId: draftId, originDraftId: draftId },
      data: { eventId: event.id, eventDraftId: null }
    });

    await tx.eventDraft.update({
      where: {
        id: draftId,
        ownerId,
        completedAt: null
      },
      data: {
        completedEventId: event.id,
        completedAt: new Date()
      }
    });

    return event;
  });
}
