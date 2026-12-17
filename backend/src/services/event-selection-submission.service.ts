import type { Prisma } from "../generated/prisma/client";
import type {
  SubmitEventSelectionsInput
} from "../validators/event-selection.validator";
import {
  EventSelectionServiceError,
  getSelectionParent,
  withSelectionTransaction
} from "./event-selection.service";
import {
  buildEventSelectionReview
} from "./event-selection-review.service";
import {
  createBookingInTransaction
} from "./booking.service";

type SelectionReview = Awaited<
  ReturnType<typeof buildEventSelectionReview>
>;

export class SelectionReviewConflictError extends EventSelectionServiceError {
  constructor(
    message: string,
    public review: SelectionReview
  ) {
    super(message, 409);
    this.name = "SelectionReviewConflictError";
  }
}

async function getSubmissionBookings(
  tx: Prisma.TransactionClient,
  eventId: string,
  bookingIds: string[]
) {
  const bookings = await tx.booking.findMany({
    where: {
      eventId,
      id: { in: bookingIds }
    },
    include: {
      venue: true,
      venuePackage: true,
      includedServices: true,
      servicePackage: {
        include: { service: true }
      }
    }
  });

  const byId = new Map(
    bookings.map((booking) => [booking.id, booking])
  );

  return bookingIds.map((id) => {
    const booking = byId.get(id);

    if (!booking) {
      throw new EventSelectionServiceError(
        "Submitted booking history is incomplete",
        409
      );
    }

    return booking;
  });
}

export async function submitEventSelections(
  eventId: string,
  ownerId: string,
  input: SubmitEventSelectionsInput
) {
  return withSelectionTransaction(async (tx) => {
    await getSelectionParent(tx, "event", eventId, ownerId, false);

    if (
      input.selectionIds.length === 0 ||
      input.selectionIds.length > 50 ||
      new Set(input.selectionIds).size !== input.selectionIds.length
    ) {
      throw new EventSelectionServiceError(
        "Provide between 1 and 50 unique selection IDs",
        400
      );
    }

    const selections = await tx.eventSelection.findMany({
      where: {
        eventId,
        id: { in: input.selectionIds }
      },
      orderBy: { id: "asc" }
    });

    if (selections.length !== input.selectionIds.length) {
      throw new EventSelectionServiceError(
        "One or more selections were not found",
        404
      );
    }

    if (selections.every((item) => item.status === "SUBMITTED")) {
      const bookingIds = selections.map((item) => {
        if (!item.bookingId) {
          throw new EventSelectionServiceError(
            "Submitted selection has no booking",
            409
          );
        }
        return item.bookingId;
      });

      return {
        replayed: true,
        selectionIds: selections.map((item) => item.id),
        bookings: await getSubmissionBookings(tx, eventId, bookingIds)
      };
    }

    if (
      selections.some((item) =>
        item.status !== "SELECTED" ||
        item.supersededAt !== null ||
        item.bookingId !== null
      )
    ) {
      throw new EventSelectionServiceError(
        "Only unsubmitted active selections can be submitted together",
        409
      );
    }

    const review = await buildEventSelectionReview(
      tx,
      "event",
      eventId,
      ownerId,
      input.selectionIds
    );

    if (review.reviewFingerprint !== input.reviewFingerprint) {
      throw new SelectionReviewConflictError(
        "Review has changed. Confirm the updated review before submitting",
        review
      );
    }

    if (!review.canSubmit) {
      throw new SelectionReviewConflictError(
        "Resolve the review warnings before submitting",
        review
      );
    }

    const bookingIds: string[] = [];

    for (const item of review.items) {
      if (!item.scheduledAt) {
        throw new EventSelectionServiceError(
          "A selection schedule is required",
          409
        );
      }

      const booking = await createBookingInTransaction(
        ownerId,
        {
          eventId,
          venueId: item.underlyingVenueId ?? undefined,
          venuePackageId: item.venuePackageId ?? undefined,
          servicePackageId: item.servicePackageId ?? undefined,
          scheduledAt: item.scheduledAt
        },
        tx
      );

      if (
        booking.currency !== item.currency ||
        !booking.totalPrice.equals(item.currentPrice)
      ) {
        throw new SelectionReviewConflictError(
          "Booking price changed. Review the selection again",
          review
        );
      }

      const updated = await tx.eventSelection.updateMany({
        where: {
          id: item.selectionId,
          eventId,
          status: "SELECTED",
          supersededAt: null,
          bookingId: null
        },
        data: {
          status: "SUBMITTED",
          bookingId: booking.id,
          estimatedPrice: booking.totalPrice
        }
      });

      if (updated.count !== 1) {
        throw new EventSelectionServiceError(
          "Selection changed during submission. Review it again",
          409
        );
      }

      bookingIds.push(booking.id);
    }

    return {
      replayed: false,
      selectionIds: review.selectionIds,
      bookings: await getSubmissionBookings(tx, eventId, bookingIds)
    };
  });
}
