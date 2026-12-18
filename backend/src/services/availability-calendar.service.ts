import {
  type TimeInterval,
  type WeeklyAvailabilityWindow,
  type AvailabilityExceptionWindow,
  isValidInterval,
  mergeIntervals,
  applyAvailabilityExceptions,
  isIntervalAvailable
} from "../utils/availability.utils";

const MINUTE_MS = 60 * 1000;
const MAX_RANGE_MS = 366 * 24 * 60 * 60 * 1000;

const WEEKDAYS: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6
};

export interface AvailabilityCalendar {
  timeZone: string;
  weeklyWindows: WeeklyAvailabilityWindow[];
  exceptions: AvailabilityExceptionWindow[];
}

export function getAvailableIntervals(
  requested: TimeInterval,
  calendar: AvailabilityCalendar
): TimeInterval[] {
  if (
    !isValidInterval(
      requested.startAt,
      requested.endAt
    )
  ) {
    throw new RangeError("Invalid availability period");
  }

  const start = requested.startAt.getTime();
  const end = requested.endAt.getTime();

  if (end - start > MAX_RANGE_MS) {
    throw new RangeError("Availability period is too large");
  }

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: calendar.timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });

  const weeklyWindows = calendar.weeklyWindows;

  let baseIntervals: TimeInterval[] = [];

  if (weeklyWindows.length === 0) {
    baseIntervals = [
      {
        startAt: new Date(start),
        endAt: new Date(end)
      }
    ];
  } else {
    let cursor = start;
    let activeStart: number | null = null;

    while (cursor < end) {
      const parts = formatter.formatToParts(
        new Date(cursor)
      );

      const weekday = parts.find(
        (part) => part.type === "weekday"
      )?.value;

      const hour = Number(
        parts.find(
          (part) => part.type === "hour"
        )?.value
      );

      const minute = Number(
        parts.find(
          (part) => part.type === "minute"
        )?.value
      );

      const dayOfWeek = WEEKDAYS[weekday ?? ""];
      const localMinute = hour * 60 + minute;

      const available = weeklyWindows.some(
        (window) =>
          window.dayOfWeek === dayOfWeek &&
          localMinute >= window.startMinute &&
          localMinute < window.endMinute
      );

      if (available && activeStart === null) {
        activeStart = cursor;
      }

      if (!available && activeStart !== null) {
        baseIntervals.push({
          startAt: new Date(activeStart),
          endAt: new Date(cursor)
        });

        activeStart = null;
      }

      cursor = Math.min(
        Math.floor(cursor / MINUTE_MS) *
          MINUTE_MS +
          MINUTE_MS,
        end
      );
    }

    if (activeStart !== null) {
      baseIntervals.push({
        startAt: new Date(activeStart),
        endAt: new Date(end)
      });
    }
  }

  const resolved = applyAvailabilityExceptions(
    baseIntervals,
    calendar.exceptions
  );

  return mergeIntervals(
    resolved
      .map((interval) => ({
        startAt: new Date(
          Math.max(interval.startAt.getTime(), start)
        ),
        endAt: new Date(
          Math.min(interval.endAt.getTime(), end)
        )
      }))
      .filter((interval) =>
        isValidInterval(
          interval.startAt,
          interval.endAt
        )
      )
  );
}

export function canBookAvailabilityPeriod(
  requested: TimeInterval,
  calendar: AvailabilityCalendar
): boolean {
  if (
    !isValidInterval(
      requested.startAt,
      requested.endAt
    )
  ) {
    return false;
  }

  return isIntervalAvailable(
    requested,
    getAvailableIntervals(requested, calendar)
  );
}