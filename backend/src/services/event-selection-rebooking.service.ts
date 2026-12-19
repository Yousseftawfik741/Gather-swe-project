import type {
  RebookEventSelectionInput
} from "../validators/event-selection.validator";
import {
  EventSelectionServiceError,
  withSelectionTransaction,
  getSelectionParent,
  resolveSelectionResource,
  assertSelectionAvailable
} from "./event-selection.service";

export async function rebookEventSelection(
  eventId: string,
  selectionId: string,
  ownerId: string,
  input: RebookEventSelectionInput
) {
  return withSelectionTransaction(async (tx) => {
    const event = await getSelectionParent(
      tx,
      "event",
      eventId,
      ownerId
    );

    const original = await tx.eventSelection.findFirst({
      where: {
        id: selectionId,
        eventId
      },
      include: {
        booking: true
      }
    });

    if (!original) {
      throw new EventSelectionServiceError(
        "Selection not found",
        404
      );
    }

    if (
      original.status !== "SUBMITTED" ||
      !original.booking ||
      original.booking.status !== "CANCELLED"
    ) {
      throw new EventSelectionServiceError(
        "Only cancelled submitted selections can be rebooked",
        409
      );
    }

    if (
      original.booking.eventId !== eventId ||
      original.booking.currency !== event.currency
    ) {
      throw new EventSelectionServiceError(
        "Original booking is incompatible with this event",
        409
      );
    }

    const scheduledAt = input.scheduledAt
      ? new Date(input.scheduledAt)
      : null;

    const existingReplacement = await tx.eventSelection.findFirst({
      where: {
        eventId,
        rebookedFromSelectionId: original.id,
        status: {
          in: ["SELECTED", "SUBMITTED"]
        }
      },
      include: {
        booking: true
      }
    });

    if (existingReplacement) {
      if (
        existingReplacement.supersededAt ||
        existingReplacement.booking?.status === "CANCELLED"
      ) {
        throw new EventSelectionServiceError(
          "Rebook from the latest cancelled selection",
          409
        );
      }

      const sameSchedule =
        existingReplacement.scheduledAt?.getTime() ===
        scheduledAt?.getTime();

      if (sameSchedule) {
        return existingReplacement;
      }

      throw new EventSelectionServiceError(
        "A replacement selection already exists",
        409
      );
    }

    const resolved = await resolveSelectionResource(
      tx,
      event,
      {
        venueId: original.venueId,
        venuePackageId: original.venuePackageId,
        servicePackageId: original.servicePackageId
      }
    );

    const resourceMatches =
      original.booking.venuePackageId ===
        original.venuePackageId &&
      original.booking.servicePackageId ===
        original.servicePackageId &&
      original.booking.venueId ===
        resolved.underlyingVenueId;

    if (!resourceMatches) {
      throw new EventSelectionServiceError(
        "Original booking resource does not match the selection",
        409
      );
    }

    if (!original.supersededAt) {
      await tx.eventSelection.update({
        where: {
          id: original.id
        },
        data: {
          supersededAt: new Date()
        }
      });
    }

    await assertSelectionAvailable(
      tx,
      "event",
      eventId,
      resolved.resource,
      resolved.underlyingVenueId,
      original.id,
      true
    );

    return tx.eventSelection.create({
      data: {
        eventId,
        eventDraftId: null,
        originDraftId: original.originDraftId,
        rebookedFromSelectionId: original.id,
        ...resolved.resource,
        estimatedPrice: resolved.price,
        currency: resolved.currency,
        scheduledAt,
        status: "SELECTED"
      },
      include: {
        booking: true
      }
    });
  });
}