import {
  assertResourceAvailability,
  AvailabilityServiceError,
  type AvailabilityResource
} from "./availability.service";

import { prisma } from "../config/database";
import type { CreateBookingInput } from "../validators/booking.validator";
import type { Prisma } from "../generated/prisma/client";
import {
  getNotificationMessage,
  type NotificationMessageType
} from "../utils/notification.messages";

const ACTIVE_BOOKING_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "CANCELLATION_REQUESTED"
] as const;

const DEFAULT_VENUE_DURATION_MS = 4 * 60 * 60 * 1000;
const DEFAULT_SERVICE_DURATION_MINUTES = 120;

export class BookingServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "BookingServiceError";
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
        throw new BookingServiceError(
          "Booking operation conflicts with another request. Please try again.",
          409
        );
      }

      await new Promise((resolve) =>
        setTimeout(resolve, 50 * attempt)
      );
    }
  }

  throw new BookingServiceError(
    "Transaction retry limit exceeded",
    409
  );
}

async function createBookingNotification(
  tx: Prisma.TransactionClient,
  userId: string,
  bookingId: string,
  type: NotificationMessageType
) {
  const content = getNotificationMessage(type);

  return tx.notification.create({
    data: {
      userId,
      bookingId,
      type,
      title: content.title,
      message: content.message
    }
  });
}

function getVenueEndDate(startDate: Date, endDate: Date | null) {
  return endDate ?? new Date(startDate.getTime() + DEFAULT_VENUE_DURATION_MS);
}

function getServiceEndDate(startDate: Date, durationMinutes: number | null) {
  const duration = durationMinutes ?? DEFAULT_SERVICE_DURATION_MINUTES;

  return new Date(startDate.getTime() + duration * 60 * 1000);
}

function checkSchedule(event: { startDate: Date; endDate: Date | null }, start: Date, end?: Date) {
  const now = Date.now();
  if (event.startDate.getTime() <= now || start.getTime() <= now) {
    throw new BookingServiceError("Event and booking must be in the future", 400);
  }
  if (end && (start < event.startDate || end > getVenueEndDate(event.startDate, event.endDate))) {
    throw new BookingServiceError("Service must fit within the event schedule", 400);
  }
}

function checkCapacity(guests: number | null, capacity: number) {
  if (guests != null && guests > capacity) {
    throw new BookingServiceError("Guest count exceeds venue capacity", 400);
  }
}

async function assertBookingAvailability(
  resource: AvailabilityResource,
  resourceId: string,
  startAt: Date,
  endAt: Date,
  tx: Prisma.TransactionClient
): Promise<void> {
  try {
    await assertResourceAvailability(
      resource,
      resourceId,
      { startAt, endAt },
      tx
    );
  } catch (error) {
    if (error instanceof AvailabilityServiceError) {
      throw new BookingServiceError(
        error.message,
        error.statusCode
      );
    }

    throw error;
  }
}

type InternalBookingInput = CreateBookingInput & {
  venuePackageId?: string
};

async function assertServiceResourceFree(
  tx: Prisma.TransactionClient,
  serviceId: string,
  startAt: Date,
  endAt: Date
) {
  await assertBookingAvailability("service", serviceId, startAt, endAt, tx);

  const directBookings = await tx.booking.findMany({
    where: {
      servicePackage: {
        is: { serviceId }
      },
      status: { in: [...ACTIVE_BOOKING_STATUSES] },
      scheduledAt: { lt: endAt }
    },
    select: {
      scheduledAt: true,
      serviceDurationMinutes: true,
      servicePackage: {
        select: { durationMinutes: true }
      }
    }
  });

  const directConflict = directBookings.some((booking) =>
    booking.scheduledAt < endAt &&
    getServiceEndDate(
      booking.scheduledAt,
      booking.serviceDurationMinutes ?? booking.servicePackage?.durationMinutes ?? DEFAULT_SERVICE_DURATION_MINUTES
    ) > startAt
  );

  const includedConflict = await tx.bookingIncludedService.findFirst({
    where: {
      servicePackage: { serviceId },
      booking: {
        status: { in: [...ACTIVE_BOOKING_STATUSES] }
      },
      startAt: { lt: endAt },
      endAt: { gt: startAt }
    },
    select: { id: true }
  });

  if (directConflict || includedConflict) {
    throw new BookingServiceError(
      "Service package is already booked during this period",
      409
    );
  }
}

export async function createBookingInTransaction(
  customerId: string,
  input: InternalBookingInput,
  tx: Prisma.TransactionClient
) {
  const event = await tx.event.findFirst({
    where: {
      id: input.eventId,
      ownerId: customerId
    }
  });

  if (!event) {
    throw new BookingServiceError("Event not found", 404);
  }

  if (
    Boolean(input.venueId) === Boolean(input.servicePackageId) ||
    (input.venuePackageId && !input.venueId)
  ) {
    throw new BookingServiceError(
      "Select exactly one venue or service package",
      400
    );
  }

  const scheduledAt = new Date(input.scheduledAt);

  if (!Number.isFinite(scheduledAt.getTime())) {
    throw new BookingServiceError("Invalid scheduled date", 400);
  }

  checkSchedule(event, scheduledAt);

  if (input.venueId) {
    const venue = await tx.venue.findFirst({
      where: {
        id: input.venueId,
        isActive: true,
        isModerationActive: true,
        provider: { status: "APPROVED", user: { isActive: true, role: "PROVIDER" } },
        supportedEventTypes: { has: event.type }
      },
      include: {
        provider: { select: { userId: true } }
      }
    });

    if (!venue) {
      throw new BookingServiceError(
        "Venue unavailable or does not support this event type",
        404
      );
    }

    checkCapacity(event.guestCount, venue.capacity);
    const requestedStart = event.startDate;
    const requestedEnd = getVenueEndDate(event.startDate, event.endDate);

    await assertBookingAvailability(
      "venue", venue.id, requestedStart, requestedEnd, tx
    );

    const existingBookings = await tx.booking.findMany({
      where: {
        venueId: venue.id,
        status: { in: [...ACTIVE_BOOKING_STATUSES] },
        event: { startDate: { lt: requestedEnd } }
      },
      include: { event: true }
    });

    if (existingBookings.some((booking) =>
      booking.event.startDate < requestedEnd &&
      getVenueEndDate(booking.event.startDate, booking.event.endDate) > requestedStart
    )) {
      throw new BookingServiceError(
        "Venue is already booked during this event period",
        409
      );
    }

    const otherVenue = await tx.booking.findFirst({
      where: {
        eventId: event.id,
        venueId: { not: null },
        status: { in: [...ACTIVE_BOOKING_STATUSES] }
      },
      select: { id: true }
    });

    if (otherVenue) {
      throw new BookingServiceError(
        "Event already has an active venue booking",
        409
      );
    }

    let price = venue.price;
    let currency = venue.currency;
    let packageId: string | null = null;
    const includedServices: Array<{
      servicePackageId: string;
      serviceName: string;
      servicePackageName: string;
      startAt: Date;
      endAt: Date;
    }> = [];

    if (input.venuePackageId) {
      const venuePackage = await tx.venuePackage.findFirst({
        where: {
          id: input.venuePackageId,
          venueId: venue.id,
          isActive: true,
          isModerationActive: true
        },
        include: {
          services: {
            include: {
              servicePackage: {
                include: {
                  service: true
                }
              }
            },
            orderBy: { servicePackageId: "asc" }
          }
        }
      });

      if (!venuePackage) {
        throw new BookingServiceError("Venue package unavailable", 404);
      }

      if (scheduledAt.getTime() !== requestedStart.getTime()) {
        throw new BookingServiceError(
          "Venue package must use the event start date",
          409
        );
      }

      price = venuePackage.price;
      currency = venuePackage.currency;
      packageId = venuePackage.id;
      const includedServiceIds = new Set<string>();

      for (const member of venuePackage.services) {
        const servicePackage = member.servicePackage;
        const service = servicePackage.service;
        const duration = servicePackage.durationMinutes ?? DEFAULT_SERVICE_DURATION_MINUTES;
        const endAt = getServiceEndDate(requestedStart, duration);

        if (
          !servicePackage.isActive ||
          !servicePackage.isModerationActive ||
          !service.isActive ||
          !service.isModerationActive ||
          service.providerId !== venue.providerId ||
          !service.supportedEventTypes.includes(event.type)
        ) {
          throw new BookingServiceError(
            "Venue package contains an unavailable or incompatible service",
            409
          );
        }

        if (duration <= 0 || endAt > requestedEnd) {
          throw new BookingServiceError(
            "Included service exceeds the venue event period or has an invalid duration",
            409
          );
        }

        if (includedServiceIds.has(service.id)) {
          throw new BookingServiceError(
            "Venue package contains overlapping offerings of the same service",
            409
          );
        }

        includedServiceIds.add(service.id);

        await assertServiceResourceFree(
          tx, service.id, requestedStart, endAt
        );

        includedServices.push({
          servicePackageId: servicePackage.id,
          serviceName: service.name,
          servicePackageName: servicePackage.name,
          startAt: requestedStart,
          endAt
        });
      }
    }

    if (currency !== event.currency) {
      throw new BookingServiceError(
        "Booking currency does not match the event currency",
        409
      );
    }

    const booking = await tx.booking.create({
      data: {
        eventId: event.id,
        venueId: venue.id,
        venuePackageId: packageId,
        totalPrice: price,
        currency,
        scheduledAt,
        ...(includedServices.length
          ? { includedServices: { create: includedServices } }
          : {})
      },
      include: {
        venue: true,
        venuePackage: true,
        includedServices: true,
        event: true
      }
    });

    await createBookingNotification(
      tx, venue.provider.userId, booking.id, "BOOKING_REQUESTED"
    );

    return booking;
  }

  const servicePackage = await tx.servicePackage.findFirst({
    where: {
      id: input.servicePackageId,
      isActive: true,
      isModerationActive: true,
      service: {
        isActive: true,
        isModerationActive: true,
        provider: { status: "APPROVED", user: { isActive: true, role: "PROVIDER" } }
      }
    },
    include: {
      service: {
        include: {
          provider: { select: { userId: true } }
        }
      }
    }
  });

  if (!servicePackage) {
    throw new BookingServiceError("Service package unavailable", 404);
  }

  if (servicePackage.currency !== event.currency) {
    throw new BookingServiceError(
      "Booking currency does not match the event currency",
      409
    );
  }

  const serviceDurationMinutes = servicePackage.durationMinutes ?? DEFAULT_SERVICE_DURATION_MINUTES;
  if (serviceDurationMinutes <= 0) {
    throw new BookingServiceError("Service duration is invalid", 409);
  }

  const requestedEnd = getServiceEndDate(
    scheduledAt, serviceDurationMinutes
  );
  checkSchedule(event, scheduledAt, requestedEnd);

  await assertServiceResourceFree(
    tx, servicePackage.serviceId, scheduledAt, requestedEnd
  );

  const booking = await tx.booking.create({
    data: {
      eventId: event.id,
      servicePackageId: servicePackage.id,
      serviceDurationMinutes,
      totalPrice: servicePackage.price,
      currency: servicePackage.currency,
      scheduledAt
    },
    include: {
      servicePackage: { include: { service: true } },
      event: true
    }
  });

  await createBookingNotification(
    tx, servicePackage.service.provider.userId, booking.id, "BOOKING_REQUESTED"
  );

  return booking;
}

export async function createBooking(
  customerId: string,
  input: CreateBookingInput
) {
  return withSerializableRetry((tx) =>
    createBookingInTransaction(customerId, input, tx)
  );
}

export async function getCustomerBookings(customerId: string) {
  return prisma.booking.findMany({
    where: {
      event: {
        ownerId: customerId
      }
    },
    include: {
      event: true,
      venue: true,
      servicePackage: {
        include: {
          service: true
        }
      },
      cancellations: true
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

export async function getCustomerBookingById(
  bookingId: string,
  customerId: string
) {
  return prisma.booking.findFirst({
    where: {
      id: bookingId,
      event: {
        ownerId: customerId
      }
    },
    include: {
      event: true,
      venue: true,
      servicePackage: {
        include: {
          service: true
        }
      },
      cancellations: true,
      review: {
        select: { id: true, rating: true, comment: true, createdAt: true }
      }
    }
  });
}

export async function getProviderBookings(providerId: string) {
  return prisma.booking.findMany({
    where: {
      OR: [
        {
          venue: {
            is: {
              providerId
            }
          }
        },
        {
          servicePackage: {
            is: {
              service: {
                is: {
                  providerId
                }
              }
            }
          }
        }
      ]
    },
    include: {
      event: true,
      venue: true,
      servicePackage: {
        include: {
          service: true
        }
      },
      cancellations: true
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

export async function getProviderBookingById(
  bookingId: string,
  providerId: string
) {
  return prisma.booking.findFirst({
    where: {
      id: bookingId,
      OR: [
        {
          venue: {
            is: {
              providerId
            }
          }
        },
        {
          servicePackage: {
            is: {
              service: {
                is: {
                  providerId
                }
              }
            }
          }
        }
      ]
    },
    include: {
      event: true,
      venue: true,
      servicePackage: {
        include: {
          service: true
        }
      },
      cancellations: true
    }
  });
}

export async function respondToBooking(
  bookingId: string,
  providerId: string,
  status: "CONFIRMED" | "REJECTED"
) {
  return withSerializableRetry(async (tx) => {
    const booking = await tx.booking.findFirst({
      where: {
        id: bookingId,
        OR: [
          {
            venue: {
              is: {
                providerId
              }
            }
          },
          {
            servicePackage: {
              is: {
                service: {
                  is: {
                    providerId
                  }
                }
              }
            }
          }
        ]
      },
      include: {
        event: true,
        venue: { select: { capacity: true } }
      }
    });

    if (!booking) {
      throw new BookingServiceError(
        "Booking not found",
        404
      );
    }

    if (status === "CONFIRMED" && booking.status === "PENDING") {
      checkSchedule(booking.event, booking.scheduledAt, booking.venue ? undefined :
        getServiceEndDate(booking.scheduledAt, booking.serviceDurationMinutes));
      if (booking.venue) checkCapacity(booking.event.guestCount, booking.venue.capacity);
    }

    const result = await tx.booking.updateMany({
      where: {
        id: bookingId,
        status: "PENDING"
      },
      data: {
        status
      }
    });

    if (result.count !== 1) {
      throw new BookingServiceError(
        "Only pending bookings can be decided",
        409
      );
    }

    await createBookingNotification(
      tx,
      booking.event.ownerId,
      booking.id,
      status === "CONFIRMED"
        ? "BOOKING_CONFIRMED"
        : "BOOKING_REJECTED"
    );

    return tx.booking.findUniqueOrThrow({
      where: {
        id: bookingId
      }
    });
  });
}

export async function completeBooking(
  bookingId: string,
  providerId: string,
  now: Date = new Date()
) {
  return withSerializableRetry(async (tx) => {
    const booking = await tx.booking.findFirst({
      where: {
        id: bookingId,
        OR: [
          { venue: { is: { providerId } } },
          { servicePackage: { is: { service: { is: { providerId } } } } }
        ]
      },
      include: { event: true }
    });

    if (!booking) {
      throw new BookingServiceError("Booking not found", 404);
    }

    if (booking.status !== "CONFIRMED") {
      throw new BookingServiceError(
        "Only confirmed bookings can be completed",
        409
      );
    }

    const endsAt = booking.venueId
      ? getVenueEndDate(booking.event.startDate, booking.event.endDate)
      : getServiceEndDate(booking.scheduledAt, booking.serviceDurationMinutes);

    if (endsAt > now) {
      throw new BookingServiceError(
        "A booking can be completed only after it has ended",
        409
      );
    }

    const result = await tx.booking.updateMany({
      where: { id: bookingId, status: "CONFIRMED" },
      data: { status: "COMPLETED" }
    });

    if (result.count !== 1) {
      throw new BookingServiceError(
        "Only confirmed bookings can be completed",
        409
      );
    }

    return tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
  });
}

export async function requestBookingCancellation(
  bookingId: string,
  customerId: string,
  reason?: string
) {
  return withSerializableRetry(async (tx) => {
    const booking = await tx.booking.findFirst({
      where: {
        id: bookingId,
        event: {
          ownerId: customerId
        }
      },
      include: {
        cancellations: true,
        venue: {
          include: {
            provider: {
              select: {
                userId: true
              }
            }
          }
        },
        servicePackage: {
          include: {
            service: {
              include: {
                provider: {
                  select: {
                    userId: true
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!booking) {
      throw new BookingServiceError("Booking not found", 404);
    }

    if (
      booking.status !== "PENDING" &&
      booking.status !== "CONFIRMED"
    ) {
      throw new BookingServiceError(
        "This booking cannot be cancelled",
        409
      );
    }

    const pendingCancellation = booking.cancellations.some(
      (cancellation) => cancellation.status === "REQUESTED"
    );

    if (pendingCancellation) {
      throw new BookingServiceError(
        "A cancellation request is already pending",
        409
      );
    }

    const result = await tx.booking.updateMany({
      where: {
        id: bookingId,
        status: booking.status
      },
      data: {
        status: "CANCELLATION_REQUESTED"
      }
    });

    if (result.count !== 1) {
      throw new BookingServiceError(
        "This booking has already changed",
        409
      );
    }

    const cancellation = await tx.bookingCancellation.create({
      data: {
        bookingId,
        requestedById: customerId,
        previousBookingStatus: booking.status,
        reason: reason ?? null,
        status: "REQUESTED"
      }
    });

    const providerUserId =
      booking.venue?.provider.userId ??
      booking.servicePackage?.service.provider.userId;

    if (!providerUserId) {
      throw new BookingServiceError(
        "Booking provider could not be found",
        500
      );
    }

    await createBookingNotification(
      tx,
      providerUserId,
      booking.id,
      "CANCELLATION_REQUESTED"
    );

    return cancellation;
  });
}

export async function respondToCancellation(
  cancellationId: string,
  providerId: string,
  status: "PROVIDER_REJECTED" | "COMPLETED",
  providerResponse?: string
) {
  return withSerializableRetry(async (tx) => {
    const cancellation = await tx.bookingCancellation.findFirst({
      where: {
        id: cancellationId,
        booking: {
          OR: [
            {
              venue: {
                is: {
                  providerId
                }
              }
            },
            {
              servicePackage: {
                is: {
                  service: {
                    is: {
                      providerId
                    }
                  }
                }
              }
            }
          ]
        }
      },
      include: {
        booking: {
          include: {
            event: true
          }
        }
      }
    });

    if (!cancellation) {
      throw new BookingServiceError(
        "Cancellation request not found",
        404
      );
    }

    const cancellationUpdate =
      await tx.bookingCancellation.updateMany({
        where: {
          id: cancellationId,
          status: "REQUESTED"
        },
        data: {
          status,
          providerResponse: providerResponse ?? null,
          providerRespondedAt: new Date(),
          completedAt: status === "COMPLETED" ? new Date() : null
        }
      });

    if (cancellationUpdate.count !== 1) {
      throw new BookingServiceError(
        "This cancellation request has already been processed",
        409
      );
    }

    const bookingUpdate = await tx.booking.updateMany({
      where: {
        id: cancellation.bookingId,
        status: "CANCELLATION_REQUESTED"
      },
      data: {
        status: status === "COMPLETED"
          ? "CANCELLED"
          : cancellation.previousBookingStatus
      }
    });

    if (bookingUpdate.count !== 1) {
      throw new BookingServiceError(
        "Booking status has changed and cancellation cannot be processed",
        409
      );
    }

    await createBookingNotification(
      tx,
      cancellation.booking.event.ownerId,
      cancellation.bookingId,
      status === "COMPLETED"
        ? "CANCELLATION_APPROVED"
        : "CANCELLATION_REJECTED"
    );

    return tx.bookingCancellation.findUniqueOrThrow({
      where: {
        id: cancellationId
      }
    });
  });
}
