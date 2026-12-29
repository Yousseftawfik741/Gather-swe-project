import { prisma } from "../config/database";
import type { Prisma } from "../generated/prisma/client";
import type { EventInput } from "../validators/event.validator";

export class EventLifecycleError extends Error {
  constructor(message: string, public statusCode: number) {
    super(message);
    this.name = "EventLifecycleError";
  }
}

export async function createEvent(
  ownerId: string,
  input: EventInput,
  db: Prisma.TransactionClient = prisma
) {
  return db.event.create({
    data: {
      ownerId,
      guestCount: input.guestCount ?? null,
      title: input.title,
      description: input.description ?? null,
      type: input.type,
      startDate: new Date(input.startDate),
      endDate: input.endDate ? new Date(input.endDate) : null,
      timeZone: input.timeZone,
      city: input.city ?? null,
      address: input.address ?? null,
      externalVenueName: input.externalVenueName ?? null,
      externalVenueAddress: input.externalVenueAddress ?? null,
      externalVenueCity: input.externalVenueCity ?? null
    }
  });
}

export async function getEvents(ownerId: string) {
  return prisma.event.findMany({
    where: {
      ownerId
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

export async function getEventById(
  eventId: string,
  ownerId: string
) {
  return prisma.event.findFirst({
    where: {
      id: eventId,
      ownerId
    }
  });
}

export async function updateEvent(
  eventId: string,
  ownerId: string,
  input: EventInput
) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const current = await tx.event.findFirst({
          where: { id: eventId, ownerId }
        });

        if (current) {
          const nextStart = new Date(input.startDate);
          const nextEnd = input.endDate ? new Date(input.endDate) : null;
          const scheduleChanged =
            current.startDate.getTime() !== nextStart.getTime() ||
            (current.endDate?.getTime() ?? null) !== (nextEnd?.getTime() ?? null) ||
            current.timeZone !== input.timeZone ||
            current.type !== input.type;

          if (input.guestCount != null && input.guestCount !== current.guestCount) {
            const tooSmall = await tx.booking.findFirst({
              where: {
                eventId,
                status: { in: ["PENDING", "CONFIRMED", "CANCELLATION_REQUESTED"] },
                venue: { is: { capacity: { lt: input.guestCount } } }
              },
              select: { id: true }
            });
            if (tooSmall) throw new EventLifecycleError("Guest count exceeds booked venue capacity", 409);
          }

          if (scheduleChanged) {
            const activeBooking = await tx.booking.findFirst({
              where: {
                eventId,
                status: { in: ["PENDING", "CONFIRMED", "CANCELLATION_REQUESTED"] }
              },
              select: { id: true }
            });

            if (activeBooking) {
              throw new EventLifecycleError(
                "Event schedule or type cannot change while active bookings exist",
                409
              );
            }
          }
        }

          return tx.event.update({
            where: {
              id: eventId,
              ownerId
            },
            data: {
              ...(input.guestCount !== undefined ? { guestCount: input.guestCount } : {}),
              title: input.title,
              description: input.description ?? null,
              type: input.type,
              startDate: new Date(input.startDate),
              endDate: input.endDate ? new Date(input.endDate) : null,
              timeZone: input.timeZone,
              city: input.city ?? null,
              address: input.address ?? null,
              ...(input.externalVenueName !== undefined
                ? { externalVenueName: input.externalVenueName }
                : {}),
              ...(input.externalVenueAddress !== undefined
                ? { externalVenueAddress: input.externalVenueAddress }
                : {}),
              ...(input.externalVenueCity !== undefined
                ? { externalVenueCity: input.externalVenueCity }
                : {})
            }
          });
      }, { isolationLevel: "Serializable" });
    } catch (error) {
      const conflict =
        (typeof error === "object" && error !== null &&
          "code" in error && error.code === "P2034") ||
        (error instanceof Error && error.name === "DriverAdapterError" &&
          error.message === "TransactionWriteConflict");

      if (!conflict) throw error;
      if (attempt === 5) {
        throw new EventLifecycleError("Event update conflicts with another request", 409);
      }
      await new Promise((resolve) => setTimeout(resolve, 50 * attempt));
    }
  }

  throw new EventLifecycleError("Transaction retry limit exceeded", 409);
}

export async function deleteEvent(
  eventId: string,
  ownerId: string
) {
  return prisma.event.delete({
    where: {
      id: eventId,
      ownerId,
      status: "DRAFT",
      bookings: {
        none: {}
      },
      members: {
        none: {}
      },
      changeRequests: {
        none: {}
      },
      selections: { none: {} },
      expenses: { none: {} },
      planningDetails: { is: null }
    }
  });
}
