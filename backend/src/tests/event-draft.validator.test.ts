import { test } from "node:test";
import assert from "node:assert/strict";
import {
  eventDraftIdSchema,
  eventDraftSchema,
  eventDraftUpdateSchema,
  eventDraftCompletionSchema
} from "../validators/event-draft.validator";

test("accepts an empty event draft", () => {
  assert.equal(eventDraftSchema.safeParse({}).success, true);
});

test("accepts a draft with only a title", () => {
  assert.equal(
    eventDraftSchema.safeParse({ title: "My Wedding" }).success,
    true
  );
});

test("accepts a draft with only an event type", () => {
  assert.equal(
    eventDraftSchema.safeParse({ type: "WEDDING" }).success,
    true
  );
});

test("trims the draft title", () => {
  const result = eventDraftSchema.parse({
    title: "  My Wedding  "
  });

  assert.equal(result.title, "My Wedding");
});

test("rejects an empty title", () => {
  assert.equal(
    eventDraftSchema.safeParse({ title: "   " }).success,
    false
  );
});

test("rejects an invalid event type", () => {
  assert.equal(
    eventDraftSchema.safeParse({ type: "INVALID" }).success,
    false
  );
});

test("accepts a start date without an end date", () => {
  assert.equal(
    eventDraftSchema.safeParse({
      startDate: "2027-06-15T18:00:00+02:00"
    }).success,
    true
  );
});

test("accepts an end date without a start date", () => {
  assert.equal(
    eventDraftSchema.safeParse({
      endDate: "2027-06-15T22:00:00+02:00"
    }).success,
    true
  );
});

test("rejects an invalid date", () => {
  assert.equal(
    eventDraftSchema.safeParse({
      startDate: "invalid-date"
    }).success,
    false
  );
});

test("accepts valid date order", () => {
  assert.equal(
    eventDraftSchema.safeParse({
      startDate: "2027-06-15T18:00:00+02:00",
      endDate: "2027-06-15T22:00:00+02:00"
    }).success,
    true
  );
});

test("rejects an end date before the start date", () => {
  assert.equal(
    eventDraftSchema.safeParse({
      startDate: "2027-06-15T18:00:00+02:00",
      endDate: "2027-06-15T16:00:00+02:00"
    }).success,
    false
  );
});

test("rejects equal start and end dates", () => {
  assert.equal(
    eventDraftSchema.safeParse({
      startDate: "2027-06-15T18:00:00+02:00",
      endDate: "2027-06-15T18:00:00+02:00"
    }).success,
    false
  );
});

test("accepts a valid time zone", () => {
  assert.equal(
    eventDraftSchema.safeParse({
      timeZone: "Africa/Cairo"
    }).success,
    true
  );
});

test("rejects an invalid time zone", () => {
  assert.equal(
    eventDraftSchema.safeParse({
      timeZone: "Invalid/Zone"
    }).success,
    false
  );
});

test("accepts nullable optional fields", () => {
  assert.equal(
    eventDraftSchema.safeParse({
      description: null,
      city: null,
      address: null,
      endDate: null
    }).success,
    true
  );
});

test("rejects unknown fields", () => {
  assert.equal(
    eventDraftSchema.safeParse({
      ownerId: "another-user"
    }).success,
    false
  );
});

test("rejects an empty draft update", () => {
  assert.equal(
    eventDraftUpdateSchema.safeParse({}).success,
    false
  );
});

test("accepts a partial draft update", () => {
  assert.equal(
    eventDraftUpdateSchema.safeParse({
      city: "Cairo"
    }).success,
    true
  );
});

test("accepts a valid draft ID", () => {
  assert.equal(
    eventDraftIdSchema.safeParse(
      "550e8400-e29b-41d4-a716-446655440000"
    ).success,
    true
  );
});

test("rejects an invalid draft ID", () => {
  assert.equal(
    eventDraftIdSchema.safeParse("invalid-id").success,
    false
  );
});

const completeDraft = {
  title: "My Wedding",
  type: "WEDDING",
  startDate: "2027-06-15T18:00:00+02:00",
  timeZone: "Africa/Cairo"
};

test("accepts a complete event draft", () => {
  assert.equal(
    eventDraftCompletionSchema.safeParse(completeDraft).success,
    true
  );
});

test("rejects completion of an empty draft", () => {
  assert.equal(
    eventDraftCompletionSchema.safeParse({}).success,
    false
  );
});

test("rejects completion without a title", () => {
  assert.equal(
    eventDraftCompletionSchema.safeParse({
      ...completeDraft,
      title: undefined
    }).success,
    false
  );
});

test("rejects completion without an event type", () => {
  assert.equal(
    eventDraftCompletionSchema.safeParse({
      ...completeDraft,
      type: undefined
    }).success,
    false
  );
});

test("rejects completion without a start date", () => {
  assert.equal(
    eventDraftCompletionSchema.safeParse({
      ...completeDraft,
      startDate: undefined
    }).success,
    false
  );
});

test("rejects completion without a time zone", () => {
  assert.equal(
    eventDraftCompletionSchema.safeParse({
      ...completeDraft,
      timeZone: undefined
    }).success,
    false
  );
});

test("rejects completion with invalid date order", () => {
  assert.equal(
    eventDraftCompletionSchema.safeParse({
      ...completeDraft,
      endDate: "2027-06-15T16:00:00+02:00"
    }).success,
    false
  );
});

test("rejects completion with client-supplied ownership", () => {
  assert.equal(
    eventDraftCompletionSchema.safeParse({
      ...completeDraft,
      ownerId: "another-user"
    }).success,
    false
  );
});