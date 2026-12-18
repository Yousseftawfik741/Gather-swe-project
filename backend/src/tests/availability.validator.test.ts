import assert from "node:assert/strict";
import test from "node:test";

import {
  availabilityTimeZoneSchema,
  weeklyAvailabilitySchema,
  weeklyAvailabilityListSchema,
  updateWeeklyAvailabilitySchema,
  availabilityExceptionSchema,
  availabilityQuerySchema
} from "../validators/availability.validator";

test("accepts valid Cairo timezone", () => {
  assert.equal(availabilityTimeZoneSchema.safeParse("Africa/Cairo").success, true);
});

test("rejects invalid timezone", () => {
  assert.equal(availabilityTimeZoneSchema.safeParse("Invalid/Timezone").success, false);
});

test("accepts valid weekly availability", () => {
  assert.equal(
    weeklyAvailabilitySchema.safeParse({
      dayOfWeek: 0,
      startMinute: 600,
      endMinute: 840
    }).success,
    true
  );
});

test("rejects invalid weekday", () => {
  assert.equal(
    weeklyAvailabilitySchema.safeParse({
      dayOfWeek: 7,
      startMinute: 600,
      endMinute: 840
    }).success,
    false
  );
});

test("rejects invalid weekly time range", () => {
  assert.equal(
    weeklyAvailabilitySchema.safeParse({
      dayOfWeek: 1,
      startMinute: 900,
      endMinute: 600
    }).success,
    false
  );
});

test("rejects overlapping weekly windows", () => {
  assert.equal(
    weeklyAvailabilityListSchema.safeParse([
      { dayOfWeek: 0, startMinute: 600, endMinute: 840 },
      { dayOfWeek: 0, startMinute: 720, endMinute: 900 }
    ]).success,
    false
  );
});

test("accepts non-overlapping weekly windows", () => {
  assert.equal(
    weeklyAvailabilityListSchema.safeParse([
      { dayOfWeek: 0, startMinute: 600, endMinute: 720 },
      { dayOfWeek: 0, startMinute: 780, endMinute: 900 }
    ]).success,
    true
  );
});

test("accepts valid weekly availability update", () => {
  assert.equal(
    updateWeeklyAvailabilitySchema.safeParse({
      timeZone: "Africa/Cairo",
      windows: [
        { dayOfWeek: 0, startMinute: 600, endMinute: 840 }
      ]
    }).success,
    true
  );
});

test("accepts valid available exception", () => {
  assert.equal(
    availabilityExceptionSchema.safeParse({
      startAt: "2026-12-20T10:00:00+02:00",
      endAt: "2026-12-20T12:00:00+02:00",
      isAvailable: true
    }).success,
    true
  );
});

test("accepts valid unavailable exception", () => {
  assert.equal(
    availabilityExceptionSchema.safeParse({
      startAt: "2026-12-20T10:00:00+02:00",
      endAt: "2026-12-20T12:00:00+02:00",
      isAvailable: false
    }).success,
    true
  );
});

test("rejects exception with end before start", () => {
  assert.equal(
    availabilityExceptionSchema.safeParse({
      startAt: "2026-12-20T12:00:00+02:00",
      endAt: "2026-12-20T10:00:00+02:00",
      isAvailable: false
    }).success,
    false
  );
});

test("accepts valid availability query", () => {
  assert.equal(
    availabilityQuerySchema.safeParse({
      startAt: "2026-12-20T10:00:00+02:00",
      endAt: "2026-12-20T12:00:00+02:00"
    }).success,
    true
  );
});

test("rejects availability query exceeding 31 days", () => {
  assert.equal(
    availabilityQuerySchema.safeParse({
      startAt: "2026-12-01T00:00:00Z",
      endAt: "2027-01-05T00:00:00Z"
    }).success,
    false
  );
});

test("rejects availability query with invalid date order", () => {
  assert.equal(
    availabilityQuerySchema.safeParse({
      startAt: "2026-12-20T12:00:00Z",
      endAt: "2026-12-20T10:00:00Z"
    }).success,
    false
  );
});
