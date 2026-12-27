import { prisma } from "../config/database";
import type { Prisma } from "../generated/prisma/client";
import type { EventType } from "../generated/prisma/enums";
import type {
  CreateEventSelectionInput,
  UpdateEventSelectionInput
} from "../validators/event-selection.validator";

export class EventSelectionServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "EventSelectionServiceError";
  }
}

export type SelectionParentKind = "event" | "draft";

type ResourceInput = {
  venueId?: string | null;
  venuePackageId?: string | null;
  servicePackageId?: string | null;
};

type ResourceIds = {
  venueId: string | null;
  venuePackageId: string | null;
  servicePackageId: string | null;
};

type SelectionParent = {
  id: string;
  type: EventType | null;
  currency: string;
  startDate: Date | null;
};

export async function withSelectionTransaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: "Serializable"
      });
    } catch (error) {
      const code =
        typeof error === "object" &&
        error !== null &&
        "code" in error
          ? error.code
          : undefined;

      if (code === "P2002") {
        throw new EventSelectionServiceError(
          "This resource has already been selected",
          409
        );
      }

      const conflict =
        code === "P2034" ||
        (
          error instanceof Error &&
          error.name === "DriverAdapterError" &&
          error.message === "TransactionWriteConflict"
        );

      if (!conflict) {
        throw error;
      }

      if (attempt === 5) {
        throw new EventSelectionServiceError(
          "Selection conflict. Please try again",
          409
        );
      }

      await new Promise((resolve) =>
        setTimeout(resolve, 50 * attempt)
      );
    }
  }

  throw new EventSelectionServiceError(
    "Selection transaction retry limit exceeded",
    409
  );
}

export async function getSelectionParent(
  tx: Prisma.TransactionClient,
  kind: SelectionParentKind,
  parentId: string,
  ownerId: string,
  requireEditable = true
): Promise<SelectionParent> {
  if (kind === "event") {
    const event = await tx.event.findFirst({
      where: {
        id: parentId,
        ownerId
      }
    });

    if (!event) {
      throw new EventSelectionServiceError(
        "Event not found",
        404
      );
    }

    if (
      requireEditable &&
      (
        event.status === "COMPLETED" ||
        event.status === "CANCELLED"
      )
    ) {
      throw new EventSelectionServiceError(
        "This event cannot be modified",
        409
      );
    }

    return event;
  }

  const draft = await tx.eventDraft.findFirst({
    where: {
      id: parentId,
      ownerId
    }
  });

  if (!draft) {
    throw new EventSelectionServiceError(
      "Event draft not found",
      404
    );
  }

  if (requireEditable && draft.completedAt) {
    throw new EventSelectionServiceError(
      "Completed drafts cannot be modified",
      409
    );
  }

  return draft;
}

export function selectionParentFilter(
  kind: SelectionParentKind,
  parentId: string
): Prisma.EventSelectionWhereInput {
  return kind === "event"
    ? { eventId: parentId }
    : { eventDraftId: parentId };
}

export function normalizeSelectionResource(
  input: ResourceInput
): ResourceIds {
  const resource: ResourceIds = {
    venueId: input.venueId ?? null,
    venuePackageId: input.venuePackageId ?? null,
    servicePackageId: input.servicePackageId ?? null
  };

  const count = Object.values(resource).filter(Boolean).length;

  if (count !== 1) {
    throw new EventSelectionServiceError(
      "Select exactly one marketplace resource",
      400
    );
  }

  return resource;
}

export async function resolveSelectionResource(
  tx: Prisma.TransactionClient,
  parent: SelectionParent,
  input: ResourceInput
) {
  const resource = normalizeSelectionResource(input);

  if (resource.venueId) {
    const venue = await tx.venue.findFirst({
      where: {
        id: resource.venueId,
        isActive: true,
        isModerationActive: true,
        provider: {
          status: "APPROVED",
          user: { isActive: true, role: "PROVIDER" }
        }
      }
    });

    if (
      !venue ||
      (
        parent.type &&
        !venue.supportedEventTypes.includes(parent.type)
      )
    ) {
      throw new EventSelectionServiceError(
        "Venue is unavailable or incompatible",
        404
      );
    }

    if (venue.currency !== parent.currency) {
      throw new EventSelectionServiceError(
        "Venue currency does not match the event currency",
        409
      );
    }

    return {
      resource,
      price: venue.price,
      currency: venue.currency,
      underlyingVenueId: venue.id
    };
  }

  if (resource.venuePackageId) {
    const venuePackage = await tx.venuePackage.findFirst({
      where: {
        id: resource.venuePackageId,
        isActive: true,
        isModerationActive: true,
        venue: {
          isActive: true,
          isModerationActive: true,
          provider: {
            status: "APPROVED",
            user: { isActive: true, role: "PROVIDER" }
          }
        }
      },
      include: {
        venue: true,
        services: {
          include: {
            servicePackage: {
              include: {
                service: {
                  include: {
                    provider: true
                  }
                }
              }
            }
          }
        }
      }
    });

    if (
      !venuePackage ||
      (
        parent.type &&
        !venuePackage.venue.supportedEventTypes.includes(
          parent.type
        )
      )
    ) {
      throw new EventSelectionServiceError(
        "Venue package is unavailable or incompatible",
        404
      );
    }

    const invalidService = venuePackage.services.some(
      (included) => {
        const servicePackage = included.servicePackage;
        const service = servicePackage.service;

        return (
          !servicePackage.isActive ||
          !servicePackage.isModerationActive ||
          !service.isActive ||
          !service.isModerationActive ||
          service.provider.status !== "APPROVED" ||
          service.providerId !== venuePackage.venue.providerId ||
          Boolean(
            parent.type &&
            !service.supportedEventTypes.includes(parent.type)
          )
        );
      }
    );

    if (invalidService) {
      throw new EventSelectionServiceError(
        "Venue package contains an unavailable or incompatible service",
        409
      );
    }

    if (venuePackage.currency !== parent.currency) {
      throw new EventSelectionServiceError(
        "Venue package currency does not match the event currency",
        409
      );
    }

    return {
      resource,
      price: venuePackage.price,
      currency: venuePackage.currency,
      underlyingVenueId: venuePackage.venueId
    };
  }

  const servicePackage = await tx.servicePackage.findFirst({
    where: {
      id: resource.servicePackageId!,
      isActive: true,
      isModerationActive: true,
      service: {
        isActive: true,
        isModerationActive: true,
        provider: {
          status: "APPROVED",
          user: { isActive: true, role: "PROVIDER" }
        }
      }
    },
    include: {
      service: true
    }
  });

  if (
    !servicePackage ||
    (
      parent.type &&
      !servicePackage.service.supportedEventTypes.includes(
        parent.type
      )
    )
  ) {
    throw new EventSelectionServiceError(
      "Service package is unavailable or incompatible",
      404
    );
  }

  if (servicePackage.currency !== parent.currency) {
    throw new EventSelectionServiceError(
      "Service package currency does not match the event currency",
      409
    );
  }

  return {
    resource,
    price: servicePackage.price,
    currency: servicePackage.currency,
    underlyingVenueId: null
  };
}

export async function assertSelectionAvailable(
  tx: Prisma.TransactionClient,
  kind: SelectionParentKind,
  parentId: string,
  resource: ResourceIds,
  underlyingVenueId: string | null,
  excludeId?: string,
  allowCancelledHistory = false
) {
  const resourceConditions: Prisma.EventSelectionWhereInput[] =
    underlyingVenueId
      ? [
          { venueId: underlyingVenueId },
          { venuePackage: { venueId: underlyingVenueId } }
        ]
      : [
          { servicePackageId: resource.servicePackageId }
        ];

  const duplicate = await tx.eventSelection.findFirst({
    where: {
      ...selectionParentFilter(kind, parentId),
      ...(excludeId ? { id: { not: excludeId } } : {}),
      supersededAt: null,
      status: {
        in: ["SELECTED", "SUBMITTED"]
      },
      OR: resourceConditions
    }
  });

  if (duplicate) {
    throw new EventSelectionServiceError(
      "This resource has already been selected",
      409
    );
  }

  if (kind === "event" && !allowCancelledHistory) {
    const cancelled = await tx.eventSelection.findFirst({
      where: {
        eventId: parentId,
        ...(excludeId ? { id: { not: excludeId } } : {}),
        status: "SUBMITTED",
        booking: {
          status: "CANCELLED"
        },
        OR: resourceConditions
      }
    });

    if (cancelled) {
      throw new EventSelectionServiceError(
        "Use the explicit rebooking operation for cancelled selections",
        409
      );
    }
  }
}

export async function recalculateDraftEstimate(
  tx: Prisma.TransactionClient,
  draftId: string
) {
  const result = await tx.eventSelection.aggregate({
    where: {
      eventDraftId: draftId,
      status: "SELECTED",
      supersededAt: null
    },
    _sum: {
      estimatedPrice: true
    }
  });

  const total = result._sum.estimatedPrice;

  if (total && total.greaterThan("9999999999.99")) {
    throw new EventSelectionServiceError(
      "Estimated cost exceeds the supported limit",
      409
    );
  }

  await tx.eventDraft.update({
    where: {
      id: draftId
    },
    data: {
      estimatedCost: total ?? 0
    }
  });
}

export async function getEventSelections(
  kind: SelectionParentKind,
  parentId: string,
  ownerId: string
) {
  return withSelectionTransaction(async (tx) => {
    await getSelectionParent(
      tx,
      kind,
      parentId,
      ownerId,
      false
    );

    return tx.eventSelection.findMany({
      where: kind === "event"
        ? { eventId: parentId }
        : { originDraftId: parentId },
      include: {
        venue: true,
        venuePackage: true,
        servicePackage: true,
        booking: true
      },
      orderBy: {
        createdAt: "asc"
      }
    });
  });
}

export async function createEventSelection(
  kind: SelectionParentKind,
  parentId: string,
  ownerId: string,
  input: CreateEventSelectionInput
) {
  return withSelectionTransaction(async (tx) => {
    const parent = await getSelectionParent(
      tx,
      kind,
      parentId,
      ownerId
    );

    const resolved = await resolveSelectionResource(
      tx,
      parent,
      input
    );

    await assertSelectionAvailable(
      tx,
      kind,
      parentId,
      resolved.resource,
      resolved.underlyingVenueId
    );

    const selection = await tx.eventSelection.create({
      data: {
        eventId: kind === "event" ? parentId : null,
        eventDraftId: kind === "draft" ? parentId : null,
        originDraftId: kind === "draft" ? parentId : null,
        ...resolved.resource,
        estimatedPrice: resolved.price,
        currency: resolved.currency,
        scheduledAt: input.scheduledAt
          ? new Date(input.scheduledAt)
          : null
      }
    });

    if (kind === "draft") {
      await recalculateDraftEstimate(tx, parentId);
    }

    return selection;
  });
}

export async function updateEventSelection(
  kind: SelectionParentKind,
  parentId: string,
  selectionId: string,
  ownerId: string,
  input: UpdateEventSelectionInput
) {
  return withSelectionTransaction(async (tx) => {
    const parent = await getSelectionParent(
      tx,
      kind,
      parentId,
      ownerId
    );

    const selection = await tx.eventSelection.findFirst({
      where: {
        id: selectionId,
        ...selectionParentFilter(kind, parentId)
      }
    });

    if (!selection) {
      throw new EventSelectionServiceError(
        "Selection not found",
        404
      );
    }

    if (selection.status !== "SELECTED") {
      throw new EventSelectionServiceError(
        "Only unsubmitted selections can be updated",
        409
      );
    }

    const changesResource = Boolean(
      input.venueId ||
      input.venuePackageId ||
      input.servicePackageId
    );

    if (changesResource && selection.rebookedFromSelectionId) {
      throw new EventSelectionServiceError(
        "A rebooked selection cannot change its resource",
        409
      );
    }

    let resourceUpdate = {};

    if (changesResource) {
      const resolved = await resolveSelectionResource(
        tx,
        parent,
        input
      );

      await assertSelectionAvailable(
        tx,
        kind,
        parentId,
        resolved.resource,
        resolved.underlyingVenueId,
        selectionId
      );

      resourceUpdate = {
        ...resolved.resource,
        estimatedPrice: resolved.price,
        currency: resolved.currency
      };
    }

    const updated = await tx.eventSelection.update({
      where: {
        id: selection.id
      },
      data: {
        ...resourceUpdate,
        ...(input.scheduledAt !== undefined
          ? {
              scheduledAt: input.scheduledAt
                ? new Date(input.scheduledAt)
                : null
            }
          : {})
      }
    });

    if (kind === "draft") {
      await recalculateDraftEstimate(tx, parentId);
    }

    return updated;
  });
}

export async function removeEventSelection(
  kind: SelectionParentKind,
  parentId: string,
  selectionId: string,
  ownerId: string
) {
  return withSelectionTransaction(async (tx) => {
    await getSelectionParent(
      tx,
      kind,
      parentId,
      ownerId
    );

    const selection = await tx.eventSelection.findFirst({
      where: {
        id: selectionId,
        ...selectionParentFilter(kind, parentId)
      }
    });

    if (!selection) {
      throw new EventSelectionServiceError(
        "Selection not found",
        404
      );
    }

    if (selection.status === "REMOVED") {
      return selection;
    }

    if (selection.status !== "SELECTED") {
      throw new EventSelectionServiceError(
        "Submitted selections cannot be removed",
        409
      );
    }

    const removed = await tx.eventSelection.update({
      where: {
        id: selectionId
      },
      data: {
        status: "REMOVED"
      }
    });

    if (kind === "draft") {
      await recalculateDraftEstimate(tx, parentId);
    }

    return removed;
  });
}
