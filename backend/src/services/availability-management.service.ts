import { prisma } from "../config/database";
import type { Prisma } from "../generated/prisma/client";

import {
  AvailabilityServiceError,
  getIncludedServiceBookingIntervals,
  type AvailabilityResource
} from "./availability.service";

import {
  canBookAvailabilityPeriod,
  type AvailabilityCalendar
} from "./availability-calendar.service";

import type {
  UpdateWeeklyAvailabilityInput,
  AvailabilityExceptionInput
} from "../validators/availability.validator";

import {
  updateWeeklyAvailabilitySchema,
  availabilityExceptionSchema
} from "../validators/availability.validator";

import {
  intervalsOverlap,
  type TimeInterval
} from "../utils/availability.utils";

const ACTIVE_BOOKING_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "CANCELLATION_REQUESTED"
] as const;

async function runTransaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: "Serializable"
      });
    } catch (error) {
      const conflict =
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

      if (!conflict) {
        throw error;
      }

      if (attempt === 5) {
        throw new AvailabilityServiceError(
          "Availability conflicts with another request. Please try again.",
          409
        );
      }

      await new Promise((resolve) =>
        setTimeout(resolve, attempt * 50)
      );
    }
  }

  throw new AvailabilityServiceError(
    "Transaction retry limit exceeded",
    409
  );
}

async function getOwnedCalendar(
  tx: Prisma.TransactionClient,
  resource: AvailabilityResource,
  resourceId: string,
  providerId: string
): Promise<AvailabilityCalendar> {
  const where = {
    id: resourceId,
    providerId,
    isActive: true,
    provider: {
      status: "APPROVED" as const,
      user: {
        isActive: true,
        role: "PROVIDER" as const
      }
    }
  };

  const select = {
    availabilityTimeZone: true,
    availability: true,
    availabilityExceptions: true
  } as const;

  const record =
    resource === "venue"
      ? await tx.venue.findFirst({
          where,
          select
        })
      : await tx.service.findFirst({
          where,
          select
        });

  if (!record) {
    throw new AvailabilityServiceError(
      "Resource not found or access denied",
      404
    );
  }

  return {
    timeZone: record.availabilityTimeZone,
    weeklyWindows: record.availability,
    exceptions: record.availabilityExceptions
  };
}

async function getActiveBookingIntervals(
  tx: Prisma.TransactionClient,
  resource: AvailabilityResource,
  resourceId: string
): Promise<TimeInterval[]> {
  const bookings = await tx.booking.findMany({
    where: {
      status: {
        in: [...ACTIVE_BOOKING_STATUSES]
      },
      ...(resource === "venue"
        ? {
            venueId: resourceId
          }
        : {
            servicePackage: {
              serviceId: resourceId
            }
          })
    },
    include: {
      event: true,
      servicePackage: true
    }
  });

  const now = Date.now();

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
              120) *
              60 *
              1000
        )
      };
    })
    .filter(
      (interval) => interval.endAt.getTime() > now
    );

  if (resource === "service") {
    const included = await getIncludedServiceBookingIntervals(tx, resourceId);
    intervals.push(
      ...included.filter((interval) => interval.endAt.getTime() > now)
    );
  }

  return intervals;

}

async function protectExistingBookings(
  tx: Prisma.TransactionClient,
  resource: AvailabilityResource,
  resourceId: string,
  calendar: AvailabilityCalendar
): Promise<void> {
  const bookings = await getActiveBookingIntervals(
    tx,
    resource,
    resourceId
  );

  for (const booking of bookings) {
    if (!canBookAvailabilityPeriod(booking, calendar)) {
      throw new AvailabilityServiceError(
        "Availability changes conflict with an existing booking",
        409
      );
    }
  }
}

export async function getProviderAvailability(
  resource: AvailabilityResource,
  resourceId: string,
  providerId: string
) {
  return runTransaction((tx) =>
    getOwnedCalendar(
      tx,
      resource,
      resourceId,
      providerId
    )
  );
}

export async function updateWeeklyAvailability(
  resource: AvailabilityResource,
  resourceId: string,
  providerId: string,
  input: UpdateWeeklyAvailabilityInput
) {
  const parsed =
    updateWeeklyAvailabilitySchema.safeParse(input);

  if (!parsed.success) {
    throw new AvailabilityServiceError(
      "Invalid weekly availability",
      400
    );
  }

  const data = parsed.data;

  return runTransaction(async (tx) => {
    const current = await getOwnedCalendar(
      tx,
      resource,
      resourceId,
      providerId
    );

    const proposed: AvailabilityCalendar = {
      timeZone: data.timeZone,
      weeklyWindows: data.windows,
      exceptions: current.exceptions
    };

    await protectExistingBookings(
      tx,
      resource,
      resourceId,
      proposed
    );

    if (resource === "venue") {
      await tx.venue.update({
        where: {
          id: resourceId
        },
        data: {
          availabilityTimeZone: data.timeZone
        }
      });

      await tx.venueAvailability.deleteMany({
        where: {
          venueId: resourceId
        }
      });

      if (data.windows.length > 0) {
        await tx.venueAvailability.createMany({
          data: data.windows.map((window) => ({
            venueId: resourceId,
            ...window
          }))
        });
      }
    } else {
      await tx.service.update({
        where: {
          id: resourceId
        },
        data: {
          availabilityTimeZone: data.timeZone
        }
      });

      await tx.serviceAvailability.deleteMany({
        where: {
          serviceId: resourceId
        }
      });

      if (data.windows.length > 0) {
        await tx.serviceAvailability.createMany({
          data: data.windows.map((window) => ({
            serviceId: resourceId,
            ...window
          }))
        });
      }
    }

    return getOwnedCalendar(
      tx,
      resource,
      resourceId,
      providerId
    );
  });
}

export async function createAvailabilityException(
  resource: AvailabilityResource,
  resourceId: string,
  providerId: string,
  input: AvailabilityExceptionInput
) {
  const parsed =
    availabilityExceptionSchema.safeParse(input);

  if (!parsed.success) {
    throw new AvailabilityServiceError(
      "Invalid availability exception",
      400
    );
  }

  const exception = {
    startAt: new Date(parsed.data.startAt),
    endAt: new Date(parsed.data.endAt),
    isAvailable: parsed.data.isAvailable
  };

  return runTransaction(async (tx) => {
    const current = await getOwnedCalendar(
      tx,
      resource,
      resourceId,
      providerId
    );

    const overlap = current.exceptions.some(
      (existing) =>
        intervalsOverlap(existing, exception)
    );

    if (overlap) {
      throw new AvailabilityServiceError(
        "Availability exception overlaps an existing exception",
        409
      );
    }

    const proposed: AvailabilityCalendar = {
      ...current,
      exceptions: [
        ...current.exceptions,
        exception
      ]
    };

    await protectExistingBookings(
      tx,
      resource,
      resourceId,
      proposed
    );

    if (resource === "venue") {
      return tx.venueAvailabilityException.create({
        data: {
          venueId: resourceId,
          ...exception
        }
      });
    }

    return tx.serviceAvailabilityException.create({
      data: {
        serviceId: resourceId,
        ...exception
      }
    });
  });
}
export async function updateAvailabilityException(
  resource: AvailabilityResource,
  resourceId: string,
  providerId: string,
  exceptionId: string,
  input: AvailabilityExceptionInput
) {
  const parsed =
    availabilityExceptionSchema.safeParse(input);

  if (!parsed.success) {
    throw new AvailabilityServiceError(
      "Invalid availability exception",
      400
    );
  }

  const exception = {
    startAt: new Date(parsed.data.startAt),
    endAt: new Date(parsed.data.endAt),
    isAvailable: parsed.data.isAvailable
  };

  return runTransaction(async (tx) => {
    const current = await getOwnedCalendar(
      tx,
      resource,
      resourceId,
      providerId
    );

    const existing =
      resource === "venue"
        ? await tx.venueAvailabilityException.findFirst({
            where: {
              id: exceptionId,
              venueId: resourceId
            }
          })
        : await tx.serviceAvailabilityException.findFirst({
            where: {
              id: exceptionId,
              serviceId: resourceId
            }
          });

    if (!existing) {
      throw new AvailabilityServiceError(
        "Availability exception not found",
        404
      );
    }

    const remaining = current.exceptions.filter(
      (item) =>
        item.startAt.getTime() !== existing.startAt.getTime() ||
        item.endAt.getTime() !== existing.endAt.getTime()
    );

    if (
      remaining.some((item) =>
        intervalsOverlap(item, exception)
      )
    ) {
      throw new AvailabilityServiceError(
        "Availability exception overlaps an existing exception",
        409
      );
    }

    await protectExistingBookings(
      tx,
      resource,
      resourceId,
      {
        ...current,
        exceptions: [...remaining, exception]
      }
    );

    if (resource === "venue") {
      return tx.venueAvailabilityException.update({
        where: {
          id: exceptionId
        },
        data: exception
      });
    }

    return tx.serviceAvailabilityException.update({
      where: {
        id: exceptionId
      },
      data: exception
    });
  });
}

export async function removeAvailabilityException(
  resource: AvailabilityResource,
  resourceId: string,
  providerId: string,
  exceptionId: string
) {
  return runTransaction(async (tx) => {
    const current = await getOwnedCalendar(
      tx,
      resource,
      resourceId,
      providerId
    );

    const existing =
      resource === "venue"
        ? await tx.venueAvailabilityException.findFirst({
            where: {
              id: exceptionId,
              venueId: resourceId
            }
          })
        : await tx.serviceAvailabilityException.findFirst({
            where: {
              id: exceptionId,
              serviceId: resourceId
            }
          });

    if (!existing) {
      throw new AvailabilityServiceError(
        "Availability exception not found",
        404
      );
    }

    const remaining = current.exceptions.filter(
      (item) =>
        item.startAt.getTime() !== existing.startAt.getTime() ||
        item.endAt.getTime() !== existing.endAt.getTime()
    );

    await protectExistingBookings(
      tx,
      resource,
      resourceId,
      {
        ...current,
        exceptions: remaining
      }
    );

    if (resource === "venue") {
      await tx.venueAvailabilityException.delete({
        where: {
          id: exceptionId
        }
      });
    } else {
      await tx.serviceAvailabilityException.delete({
        where: {
          id: exceptionId
        }
      });
    }

    return {
      id: exceptionId,
      removed: true
    };
  });
}
