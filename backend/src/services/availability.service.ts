import { prisma } from "../config/database";
import type { Prisma } from "../generated/prisma/client";

import {
  type AvailabilityCalendar,
  getAvailableIntervals,
  canBookAvailabilityPeriod
} from "./availability-calendar.service";

import {
  type TimeInterval,
  subtractInterval,
  mergeIntervals,
  isValidInterval
} from "../utils/availability.utils";

export type AvailabilityResource = "venue" | "service";

const ACTIVE_BOOKING_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "CANCELLATION_REQUESTED"
] as const;

const DEFAULT_SERVICE_DURATION_MINUTES = 120;

export class AvailabilityServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "AvailabilityServiceError";
  }
}

export async function getIncludedServiceBookingIntervals(
  tx: Prisma.TransactionClient,
  serviceId: string,
  requested?: TimeInterval
): Promise<TimeInterval[]> {
  return tx.bookingIncludedService.findMany({
    where: {
      servicePackage: { serviceId },
      booking: {
        status: {
          in: [...ACTIVE_BOOKING_STATUSES]
        }
      },
      ...(requested
        ? {
            startAt: { lt: requested.endAt },
            endAt: { gt: requested.startAt }
          }
        : {})
    },
    select: {
      startAt: true,
      endAt: true
    }
  });
}

export async function getAvailabilityCalendar(
  resource: AvailabilityResource,
  resourceId: string,
  requested: TimeInterval,
  tx: Prisma.TransactionClient = prisma
): Promise<AvailabilityCalendar> {
  if (resource === "venue") {
    const venue = await tx.venue.findFirst({
      where: {
        id: resourceId,
        isActive: true,
        isModerationActive: true,
        provider: {
          status: "APPROVED",
          user: {
            isActive: true,
            role: "PROVIDER"
          }
        }
      },
      select: {
        availabilityTimeZone: true,
        availability: true,
        availabilityExceptions: {
          where: {
            startAt: {
              lt: requested.endAt
            },
            endAt: {
              gt: requested.startAt
            }
          }
        }
      }
    });

    if (!venue) {
      throw new AvailabilityServiceError(
        "Venue not found or unavailable",
        404
      );
    }

    return {
      timeZone: venue.availabilityTimeZone,
      weeklyWindows: venue.availability,
      exceptions: venue.availabilityExceptions
    };
  }

  const service = await tx.service.findFirst({
    where: {
      id: resourceId,
      isActive: true,
      isModerationActive: true,
      provider: {
        status: "APPROVED",
        user: {
          isActive: true,
          role: "PROVIDER"
        }
      }
    },
    select: {
      availabilityTimeZone: true,
      availability: true,
      availabilityExceptions: {
        where: {
          startAt: {
            lt: requested.endAt
          },
          endAt: {
            gt: requested.startAt
          }
        }
      }
    }
  });

  if (!service) {
    throw new AvailabilityServiceError(
      "Service not found or unavailable",
      404
    );
  }

  return {
    timeZone: service.availabilityTimeZone,
    weeklyWindows: service.availability,
    exceptions: service.availabilityExceptions
  };
}

async function getBookedIntervals(
  resource: AvailabilityResource,
  resourceId: string,
  requested: TimeInterval,
  servicePackageId: string | undefined,
  tx: Prisma.TransactionClient
): Promise<TimeInterval[]> {
  if (resource === "venue" && servicePackageId) {
    throw new AvailabilityServiceError(
      "Service package ID is not valid for venue availability",
      400
    );
  }

  if (resource === "service" && servicePackageId) {
    const servicePackage =
      await tx.servicePackage.findFirst({
        where: {
          id: servicePackageId,
          serviceId: resourceId,
          isActive: true,
          isModerationActive: true
        },
        select: {
          id: true
        }
      });

    if (!servicePackage) {
      throw new AvailabilityServiceError(
        "Service package not found",
        404
      );
    }
  }

  const bookings = await tx.booking.findMany({
    where: {
      status: {
        in: [...ACTIVE_BOOKING_STATUSES]
      },
      ...(resource === "venue"
        ? {
            venueId: resourceId,
            event: {
              startDate: {
                lt: requested.endAt
              }
            }
          }
        : {
            servicePackage: {
              is: {
                serviceId: resourceId
              }
            },
            scheduledAt: {
              lt: requested.endAt
            }
          })
    },
    select: {
      scheduledAt: true,
      serviceDurationMinutes: true,
      event: {
        select: {
          startDate: true,
          endDate: true
        }
      },
      servicePackage: {
        select: {
          durationMinutes: true
        }
      }
    }
  });

  const intervals = bookings
    .map((booking) => {
      if (resource === "venue") {
        return {
          startAt: booking.event.startDate,
          endAt:
            booking.event.endDate ??
            new Date(
              booking.event.startDate.getTime() +
                4 * 60 * 60 * 1000
            )
        };
      }

      return {
        startAt: booking.scheduledAt,
        endAt: new Date(
          booking.scheduledAt.getTime() +
            (booking.serviceDurationMinutes ?? booking.servicePackage?.durationMinutes ??
              DEFAULT_SERVICE_DURATION_MINUTES) *
              60 *
              1000
        )
      };
    })
    .filter(
      (interval) =>
        interval.startAt < requested.endAt &&
        interval.endAt > requested.startAt
    );

  if (resource === "service") {
    intervals.push(
      ...await getIncludedServiceBookingIntervals(tx, resourceId, requested)
    );
  }

  return intervals;

}

export async function getResourceAvailableIntervals(
  resource: AvailabilityResource,
  resourceId: string,
  requested: TimeInterval,
  servicePackageId?: string
) {
  if (
    !isValidInterval(
      requested.startAt,
      requested.endAt
    )
  ) {
    throw new AvailabilityServiceError(
      "Invalid availability period",
      400
    );
  }

  return prisma.$transaction(
    async (tx) => {
      const calendar = await getAvailabilityCalendar(
        resource,
        resourceId,
        requested,
        tx
      );

      let intervals = getAvailableIntervals(
        requested,
        calendar
      );

      const bookedIntervals = await getBookedIntervals(
        resource,
        resourceId,
        requested,
        servicePackageId,
        tx
      );

      for (const booked of bookedIntervals) {
        intervals = intervals.flatMap((interval) =>
          subtractInterval(interval, booked)
        );
      }

      return {
        timeZone: calendar.timeZone,
        bookingConflictsIncluded: true,
        intervals: mergeIntervals(intervals)
      };
    },
    {
      isolationLevel: "RepeatableRead"
    }
  );
}

export async function assertResourceAvailability(
  resource: AvailabilityResource,
  resourceId: string,
  requested: TimeInterval,
  tx: Prisma.TransactionClient
): Promise<void> {
  const calendar = await getAvailabilityCalendar(
    resource,
    resourceId,
    requested,
    tx
  );

  if (!canBookAvailabilityPeriod(requested, calendar)) {
    throw new AvailabilityServiceError(
      `${resource === "venue" ? "Venue" : "Service"} is unavailable during the requested period`,
      409
    );
  }
}
