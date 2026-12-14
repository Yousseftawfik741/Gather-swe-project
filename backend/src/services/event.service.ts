import { prisma } from "../config/database";
import type { Prisma } from "../generated/prisma/client";
import type { EventInput } from "../validators/event.validator";

export async function createEvent(
  ownerId: string,
  input: EventInput,
  db: Prisma.TransactionClient = prisma
) {
  return db.event.create({
    data: {
      ownerId,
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
  return prisma.event.update({
    where: {
      id: eventId,
      ownerId
    },
    data: {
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
      }
    }
  });
}