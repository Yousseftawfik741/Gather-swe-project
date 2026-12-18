import assert from "node:assert/strict";
import test from "node:test";

import {
  getAvailableIntervals,
  canBookAvailabilityPeriod
} from "../services/availability-calendar.service";

import type { AvailabilityCalendar } from "../services/availability-calendar.service";

function interval(start: string, end: string) {
  return {
    startAt: new Date(start),
    endAt: new Date(end)
  };
}

const cairoCalendar: AvailabilityCalendar = {
  timeZone: "Africa/Cairo",
  weeklyWindows: [
    {
      dayOfWeek: 0,
      startMinute: 600,
      endMinute: 840
    }
  ],
  exceptions: []
};

test("returns all requested time when no weekly schedule exists", () => {
  const requested = interval(
    "2026-12-20T08:00:00Z",
    "2026-12-20T16:00:00Z"
  );

  const result = getAvailableIntervals(requested, {
    timeZone: "Africa/Cairo",
    weeklyWindows: [],
    exceptions: []
  });

  assert.equal(result.length, 1);
  assert.equal(result[0].startAt.toISOString(), requested.startAt.toISOString());
  assert.equal(result[0].endAt.toISOString(), requested.endAt.toISOString());
});

test("recognizes Sunday recurring availability in Cairo timezone", () => {
  const result = getAvailableIntervals(
    interval("2026-12-20T07:00:00Z", "2026-12-20T15:00:00Z"),
    cairoCalendar
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].startAt.toISOString(), "2026-12-20T08:00:00.000Z");
  assert.equal(result[0].endAt.toISOString(), "2026-12-20T12:00:00.000Z");
});

test("rejects availability on a weekday without a schedule", () => {
  const result = getAvailableIntervals(
    interval("2026-12-21T07:00:00Z", "2026-12-21T15:00:00Z"),
    cairoCalendar
  );

  assert.equal(result.length, 0);
});

test("converts recurring availability using the configured timezone", () => {
  const result = getAvailableIntervals(
    interval("2026-12-20T07:00:00Z", "2026-12-20T15:00:00Z"),
    {
      timeZone: "UTC",
      weeklyWindows: [
        {
          dayOfWeek: 0,
          startMinute: 600,
          endMinute: 720
        }
      ],
      exceptions: []
    }
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].startAt.toISOString(), "2026-12-20T10:00:00.000Z");
  assert.equal(result[0].endAt.toISOString(), "2026-12-20T12:00:00.000Z");
});

test("handles availability crossing midnight in UTC", () => {
  const result = getAvailableIntervals(
    interval("2026-12-20T22:00:00Z", "2026-12-21T03:00:00Z"),
    {
      timeZone: "UTC",
      weeklyWindows: [
        {
          dayOfWeek: 0,
          startMinute: 1380,
          endMinute: 1440
        },
        {
          dayOfWeek: 1,
          startMinute: 0,
          endMinute: 120
        }
      ],
      exceptions: []
    }
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].startAt.toISOString(), "2026-12-20T23:00:00.000Z");
  assert.equal(result[0].endAt.toISOString(), "2026-12-21T02:00:00.000Z");
});

test("limits availability to the requested period", () => {
  const result = getAvailableIntervals(
    interval("2026-12-20T09:00:00Z", "2026-12-20T11:00:00Z"),
    cairoCalendar
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].startAt.toISOString(), "2026-12-20T09:00:00.000Z");
  assert.equal(result[0].endAt.toISOString(), "2026-12-20T11:00:00.000Z");
});

test("applies unavailable date-specific exceptions", () => {
  const result = getAvailableIntervals(
    interval("2026-12-20T07:00:00Z", "2026-12-20T15:00:00Z"),
    {
      ...cairoCalendar,
      exceptions: [
        {
          ...interval("2026-12-20T09:00:00Z", "2026-12-20T10:00:00Z"),
          isAvailable: false
        }
      ]
    }
  );

  assert.equal(result.length, 2);
  assert.equal(result[0].endAt.toISOString(), "2026-12-20T09:00:00.000Z");
  assert.equal(result[1].startAt.toISOString(), "2026-12-20T10:00:00.000Z");
});

test("adds date-specific availability outside the weekly schedule", () => {
  const result = getAvailableIntervals(
    interval("2026-12-21T07:00:00Z", "2026-12-21T15:00:00Z"),
    {
      ...cairoCalendar,
      exceptions: [
        {
          ...interval("2026-12-21T09:00:00Z", "2026-12-21T11:00:00Z"),
          isAvailable: true
        }
      ]
    }
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].startAt.toISOString(), "2026-12-21T09:00:00.000Z");
  assert.equal(result[0].endAt.toISOString(), "2026-12-21T11:00:00.000Z");
});

test("rejects invalid requested periods", () => {
  assert.throws(
    () => getAvailableIntervals(
      interval("2026-12-20T12:00:00Z", "2026-12-20T10:00:00Z"),
      cairoCalendar
    ),
    RangeError
  );
});

test("rejects availability requests exceeding 366 days", () => {
  assert.throws(
    () => getAvailableIntervals(
      interval("2026-01-01T00:00:00Z", "2027-01-03T00:00:00Z"),
      cairoCalendar
    ),
    RangeError
  );
});

test("rejects invalid timezone configuration", () => {
  assert.throws(
    () => getAvailableIntervals(
      interval("2026-12-20T07:00:00Z", "2026-12-20T15:00:00Z"),
      {
        ...cairoCalendar,
        timeZone: "Invalid/Timezone"
      }
    ),
    RangeError
  );
});

test("allows booking fully inside recurring availability", () => {
  assert.equal(
    canBookAvailabilityPeriod(
      interval("2026-12-20T09:00:00Z", "2026-12-20T11:00:00Z"),
      cairoCalendar
    ),
    true
  );
});

test("rejects booking outside recurring availability", () => {
  assert.equal(
    canBookAvailabilityPeriod(
      interval("2026-12-20T13:00:00Z", "2026-12-20T14:00:00Z"),
      cairoCalendar
    ),
    false
  );
});

test("rejects booking overlapping an unavailable exception", () => {
  assert.equal(
    canBookAvailabilityPeriod(
      interval("2026-12-20T08:30:00Z", "2026-12-20T09:30:00Z"),
      {
        ...cairoCalendar,
        exceptions: [
          {
            ...interval("2026-12-20T09:00:00Z", "2026-12-20T10:00:00Z"),
            isAvailable: false
          }
        ]
      }
    ),
    false
  );
});

test("rejects invalid booking periods", () => {
  assert.equal(
    canBookAvailabilityPeriod(
      interval("2026-12-20T12:00:00Z", "2026-12-20T10:00:00Z"),
      cairoCalendar
    ),
    false
  );
});
