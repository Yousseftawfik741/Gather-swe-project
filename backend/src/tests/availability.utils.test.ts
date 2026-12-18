import assert from "node:assert/strict";
import test from "node:test";

import {
  isValidInterval,
  intervalsOverlap,
  containsInterval,
  mergeIntervals,
  subtractInterval,
  applyAvailabilityExceptions,
  isIntervalAvailable
} from "../utils/availability.utils";

function interval(start: string, end: string) {
  return {
    startAt: new Date(start),
    endAt: new Date(end)
  };
}

test("accepts valid time intervals", () => {
  assert.equal(
    isValidInterval(
      new Date("2026-12-20T10:00:00Z"),
      new Date("2026-12-20T12:00:00Z")
    ),
    true
  );
});

test("rejects intervals with identical start and end", () => {
  const date = new Date("2026-12-20T10:00:00Z");

  assert.equal(isValidInterval(date, date), false);
});

test("rejects intervals with end before start", () => {
  assert.equal(
    isValidInterval(
      new Date("2026-12-20T12:00:00Z"),
      new Date("2026-12-20T10:00:00Z")
    ),
    false
  );
});

test("rejects invalid dates", () => {
  assert.equal(
    isValidInterval(
      new Date("invalid"),
      new Date("2026-12-20T12:00:00Z")
    ),
    false
  );
});

test("detects overlapping intervals", () => {
  assert.equal(
    intervalsOverlap(
      interval("2026-12-20T10:00:00Z", "2026-12-20T12:00:00Z"),
      interval("2026-12-20T11:00:00Z", "2026-12-20T13:00:00Z")
    ),
    true
  );
});

test("does not treat adjacent intervals as overlapping", () => {
  assert.equal(
    intervalsOverlap(
      interval("2026-12-20T10:00:00Z", "2026-12-20T11:00:00Z"),
      interval("2026-12-20T11:00:00Z", "2026-12-20T12:00:00Z")
    ),
    false
  );
});

test("detects when an interval contains another interval", () => {
  assert.equal(
    containsInterval(
      interval("2026-12-20T09:00:00Z", "2026-12-20T17:00:00Z"),
      interval("2026-12-20T10:00:00Z", "2026-12-20T12:00:00Z")
    ),
    true
  );
});

test("merges overlapping intervals", () => {
  const result = mergeIntervals([
    interval("2026-12-20T10:00:00Z", "2026-12-20T12:00:00Z"),
    interval("2026-12-20T11:00:00Z", "2026-12-20T14:00:00Z")
  ]);

  assert.equal(result.length, 1);
  assert.equal(result[0].startAt.toISOString(), "2026-12-20T10:00:00.000Z");
  assert.equal(result[0].endAt.toISOString(), "2026-12-20T14:00:00.000Z");
});

test("merges adjacent intervals", () => {
  const result = mergeIntervals([
    interval("2026-12-20T10:00:00Z", "2026-12-20T11:00:00Z"),
    interval("2026-12-20T11:00:00Z", "2026-12-20T12:00:00Z")
  ]);

  assert.equal(result.length, 1);
});

test("sorts intervals before merging", () => {
  const result = mergeIntervals([
    interval("2026-12-20T14:00:00Z", "2026-12-20T16:00:00Z"),
    interval("2026-12-20T09:00:00Z", "2026-12-20T11:00:00Z")
  ]);

  assert.equal(result.length, 2);
  assert.equal(result[0].startAt.toISOString(), "2026-12-20T09:00:00.000Z");
});

test("removes invalid intervals while merging", () => {
  const result = mergeIntervals([
    interval("2026-12-20T10:00:00Z", "2026-12-20T09:00:00Z"),
    interval("2026-12-20T11:00:00Z", "2026-12-20T12:00:00Z")
  ]);

  assert.equal(result.length, 1);
});

test("subtracts a booking from the middle of an available interval", () => {
  const result = subtractInterval(
    interval("2026-12-20T09:00:00Z", "2026-12-20T17:00:00Z"),
    interval("2026-12-20T12:00:00Z", "2026-12-20T14:00:00Z")
  );

  assert.equal(result.length, 2);
  assert.equal(result[0].endAt.toISOString(), "2026-12-20T12:00:00.000Z");
  assert.equal(result[1].startAt.toISOString(), "2026-12-20T14:00:00.000Z");
});

test("returns the original interval when there is no overlap", () => {
  const source = interval("2026-12-20T09:00:00Z", "2026-12-20T12:00:00Z");

  const result = subtractInterval(
    source,
    interval("2026-12-20T13:00:00Z", "2026-12-20T14:00:00Z")
  );

  assert.equal(result.length, 1);
  assert.equal(result[0], source);
});

test("removes an entirely blocked interval", () => {
  const result = subtractInterval(
    interval("2026-12-20T09:00:00Z", "2026-12-20T12:00:00Z"),
    interval("2026-12-20T08:00:00Z", "2026-12-20T13:00:00Z")
  );

  assert.equal(result.length, 0);
});

test("adds date-specific available exceptions", () => {
  const result = applyAvailabilityExceptions(
    [],
    [
      {
        ...interval("2026-12-20T10:00:00Z", "2026-12-20T14:00:00Z"),
        isAvailable: true
      }
    ]
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].startAt.toISOString(), "2026-12-20T10:00:00.000Z");
});

test("removes date-specific unavailable exceptions", () => {
  const result = applyAvailabilityExceptions(
    [
      interval("2026-12-20T09:00:00Z", "2026-12-20T17:00:00Z")
    ],
    [
      {
        ...interval("2026-12-20T12:00:00Z", "2026-12-20T14:00:00Z"),
        isAvailable: false
      }
    ]
  );

  assert.equal(result.length, 2);
});

test("unavailable exceptions override additional availability", () => {
  const result = applyAvailabilityExceptions(
    [],
    [
      {
        ...interval("2026-12-20T09:00:00Z", "2026-12-20T17:00:00Z"),
        isAvailable: true
      },
      {
        ...interval("2026-12-20T12:00:00Z", "2026-12-20T14:00:00Z"),
        isAvailable: false
      }
    ]
  );

  assert.equal(result.length, 2);
  assert.equal(result[0].endAt.toISOString(), "2026-12-20T12:00:00.000Z");
  assert.equal(result[1].startAt.toISOString(), "2026-12-20T14:00:00.000Z");
});

test("accepts a requested period fully inside available intervals", () => {
  assert.equal(
    isIntervalAvailable(
      interval("2026-12-20T10:00:00Z", "2026-12-20T12:00:00Z"),
      [
        interval("2026-12-20T09:00:00Z", "2026-12-20T17:00:00Z")
      ]
    ),
    true
  );
});

test("rejects a requested period outside available intervals", () => {
  assert.equal(
    isIntervalAvailable(
      interval("2026-12-20T18:00:00Z", "2026-12-20T20:00:00Z"),
      [
        interval("2026-12-20T09:00:00Z", "2026-12-20T17:00:00Z")
      ]
    ),
    false
  );
});

test("rejects an invalid requested period", () => {
  assert.equal(
    isIntervalAvailable(
      interval("2026-12-20T12:00:00Z", "2026-12-20T10:00:00Z"),
      [
        interval("2026-12-20T09:00:00Z", "2026-12-20T17:00:00Z")
      ]
    ),
    false
  );
});
