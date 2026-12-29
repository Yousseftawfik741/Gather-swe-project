
import assert from "node:assert/strict";
import {
  eventSchema,
  eventIdSchema
} from "../validators/event.validator";

const validEvent = {
  title: "Wedding Event",
  description: "Wedding celebration",
  type: "WEDDING",
  startDate: `${new Date().getUTCFullYear() + 1}-12-20T15:00:00+02:00`,
  endDate: `${new Date().getUTCFullYear() + 1}-12-20T22:00:00+02:00`,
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
    endDate: `${new Date().getUTCFullYear() + 1}-12-19T22:00:00+02:00`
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

const externalVenueFields = [
  "externalVenueName",
  "externalVenueAddress",
  "externalVenueCity"
] as const;

const externalVenue = {
  externalVenueName: "Garden Hall",
  externalVenueAddress: "15 Nile Street",
  externalVenueCity: "Giza"
};

const completeExternalVenueEvent = eventSchema.parse({
  ...validEvent,
  ...externalVenue
});

for (const field of externalVenueFields) {
  assert.equal(
    completeExternalVenueEvent[field],
    externalVenue[field]
  );
}
console.log("PASS: Accept complete external venue details");

for (const field of externalVenueFields) {
  const result = eventSchema.parse({
    ...validEvent,
    [field]: externalVenue[field]
  });

  assert.equal(result[field], externalVenue[field]);
}
console.log("PASS: Accept independent external venue fields");

const eventWithoutExternalVenue = eventSchema.parse(validEvent);

for (const field of externalVenueFields) {
  assert.equal(eventWithoutExternalVenue[field], undefined);
}
console.log("PASS: Accept event without external venue details");

const nullableExternalVenueEvent = eventSchema.parse({
  ...validEvent,
  externalVenueName: null,
  externalVenueAddress: null,
  externalVenueCity: null
});

for (const field of externalVenueFields) {
  assert.equal(nullableExternalVenueEvent[field], null);
}
console.log("PASS: Accept nullable external venue fields");

const trimmedExternalVenueEvent = eventSchema.parse({
  ...validEvent,
  externalVenueName: "  Garden Hall  ",
  externalVenueAddress: "  15 Nile Street  ",
  externalVenueCity: "  Giza  "
});

for (const field of externalVenueFields) {
  assert.equal(
    trimmedExternalVenueEvent[field],
    externalVenue[field]
  );
}
console.log("PASS: Trim external venue details");

for (const field of externalVenueFields) {
  assert.equal(
    eventSchema.safeParse({
      ...validEvent,
      [field]: ""
    }).success,
    false
  );
}
console.log("PASS: Reject empty external venue fields");

for (const field of externalVenueFields) {
  assert.equal(
    eventSchema.safeParse({
      ...validEvent,
      [field]: "   "
    }).success,
    false
  );
}
console.log("PASS: Reject whitespace-only external venue fields");

for (const field of externalVenueFields) {
  for (const invalidValue of [
    123,
    true,
    [],
    {}
  ]) {
    assert.equal(
      eventSchema.safeParse({
        ...validEvent,
        [field]: invalidValue
      }).success,
      false
    );
  }
}
console.log("PASS: Reject invalid external venue data types");

console.log("All 18 validation checks passed!");

assert.equal(eventSchema.safeParse({ ...validEvent, startDate: "2020-01-01T00:00:00Z" }).success, false);
