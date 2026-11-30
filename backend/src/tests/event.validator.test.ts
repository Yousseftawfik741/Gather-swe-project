import assert from "node:assert/strict";
import {
  eventSchema,
  eventIdSchema
} from "../validators/event.validator";

const validEvent = {
  title: "Wedding Event",
  description: "Wedding celebration",
  type: "WEDDING",
  startDate: "2026-12-20T15:00:00+02:00",
  endDate: "2026-12-20T22:00:00+02:00",
  timeZone: "Africa/Cairo",
  city: "Cairo"
};

assert.equal(eventSchema.safeParse(validEvent).success, true);
console.log("PASS: Valid event");

assert.equal(
  eventSchema.safeParse({
    ...validEvent,
    title: ""
  }).success,
  false
);
console.log("PASS: Reject empty title");

assert.equal(
  eventSchema.safeParse({
    ...validEvent,
    type: "INVALID_TYPE"
  }).success,
  false
);
console.log("PASS: Reject invalid event type");

assert.equal(
  eventSchema.safeParse({
    ...validEvent,
    startDate: "invalid-date"
  }).success,
  false
);
console.log("PASS: Reject invalid start date");

assert.equal(
  eventSchema.safeParse({
    ...validEvent,
    endDate: "2026-12-19T22:00:00+02:00"
  }).success,
  false
);
console.log("PASS: Reject end date before start date");

assert.equal(
  eventSchema.safeParse({
    ...validEvent,
    timeZone: "Invalid/Zone"
  }).success,
  false
);
console.log("PASS: Reject invalid time zone");

assert.equal(
  eventSchema.safeParse({
    ...validEvent,
    ownerId: "550e8400-e29b-41d4-a716-446655440000"
  }).success,
  false
);
console.log("PASS: Reject client-supplied owner ID");

assert.equal(
  eventSchema.safeParse({
    ...validEvent,
    status: "CONFIRMED"
  }).success,
  false
);
console.log("PASS: Reject client-supplied status");

assert.equal(
  eventIdSchema.safeParse(
    "550e8400-e29b-41d4-a716-446655440000"
  ).success,
  true
);
console.log("PASS: Accept valid UUID");

assert.equal(eventIdSchema.safeParse("123").success, false);
console.log("PASS: Reject invalid UUID");

console.log("All 10 validation tests passed!");