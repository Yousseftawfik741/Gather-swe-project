export interface TimeInterval {
  startAt: Date;
  endAt: Date;
}

export interface WeeklyAvailabilityWindow {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
}

export interface AvailabilityExceptionWindow
  extends TimeInterval {
  isAvailable: boolean;
}

export function isValidInterval(
  startAt: Date,
  endAt: Date
): boolean {
  return (
    Number.isFinite(startAt.getTime()) &&
    Number.isFinite(endAt.getTime()) &&
    startAt.getTime() < endAt.getTime()
  );
}

export function intervalsOverlap(
  first: TimeInterval,
  second: TimeInterval
): boolean {
  return (
    first.startAt.getTime() < second.endAt.getTime() &&
    first.endAt.getTime() > second.startAt.getTime()
  );
}

export function containsInterval(
  outer: TimeInterval,
  inner: TimeInterval
): boolean {
  return (
    outer.startAt.getTime() <= inner.startAt.getTime() &&
    outer.endAt.getTime() >= inner.endAt.getTime()
  );
}

export function mergeIntervals(
  intervals: TimeInterval[]
): TimeInterval[] {
  const sorted = intervals
    .filter((interval) =>
      isValidInterval(interval.startAt, interval.endAt)
    )
    .map((interval) => ({
      startAt: new Date(interval.startAt),
      endAt: new Date(interval.endAt)
    }))
    .sort(
      (first, second) =>
        first.startAt.getTime() -
        second.startAt.getTime()
    );

  const merged: TimeInterval[] = [];

  for (const interval of sorted) {
    const previous = merged[merged.length - 1];

    if (
      previous &&
      interval.startAt.getTime() <= previous.endAt.getTime()
    ) {
      if (
        interval.endAt.getTime() >
        previous.endAt.getTime()
      ) {
        previous.endAt = interval.endAt;
      }
    } else {
      merged.push(interval);
    }
  }

  return merged;
}

export function subtractInterval(
  source: TimeInterval,
  blocked: TimeInterval
): TimeInterval[] {
  if (!intervalsOverlap(source, blocked)) {
    return [source];
  }

  const result: TimeInterval[] = [];

  if (source.startAt < blocked.startAt) {
    result.push({
      startAt: source.startAt,
      endAt: blocked.startAt
    });
  }

  if (source.endAt > blocked.endAt) {
    result.push({
      startAt: blocked.endAt,
      endAt: source.endAt
    });
  }

  return result;
}

export function applyAvailabilityExceptions(
  available: TimeInterval[],
  exceptions: AvailabilityExceptionWindow[]
): TimeInterval[] {
  const additionalAvailability = exceptions
    .filter((exception) => exception.isAvailable)
    .map((exception) => ({
      startAt: exception.startAt,
      endAt: exception.endAt
    }));

  let result = mergeIntervals([
    ...available,
    ...additionalAvailability
  ]);

  const blockedIntervals = exceptions.filter(
    (exception) => !exception.isAvailable
  );

  for (const blocked of blockedIntervals) {
    result = result.flatMap((interval) =>
      subtractInterval(interval, blocked)
    );
  }

  return mergeIntervals(result);
}

export function isIntervalAvailable(
  requested: TimeInterval,
  available: TimeInterval[]
): boolean {
  if (
    !isValidInterval(
      requested.startAt,
      requested.endAt
    )
  ) {
    return false;
  }

  return mergeIntervals(available).some((interval) =>
    containsInterval(interval, requested)
  );
}