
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

test("accepts a valid guest count", () => {
  assert.equal(eventDraftSchema.safeParse({
    guestCount: 150
  }).success, true);
});

test("accepts zero guests", () => {
  assert.equal(eventDraftSchema.safeParse({
    guestCount: 0
  }).success, true);
});

test("rejects a negative guest count", () => {
  assert.equal(eventDraftSchema.safeParse({
    guestCount: -1
  }).success, false);
});

test("rejects a fractional guest count", () => {
  assert.equal(eventDraftSchema.safeParse({
    guestCount: 10.5
  }).success, false);
});

test("rejects a guest count above the database limit", () => {
  assert.equal(eventDraftSchema.safeParse({
    guestCount: 2147483648
  }).success, false);
});

test("accepts a valid planned budget", () => {
  assert.equal(eventDraftSchema.safeParse({
    plannedBudget: 25000.50
  }).success, true);
});

test("accepts a zero planned budget", () => {
  assert.equal(eventDraftSchema.safeParse({
    plannedBudget: 0
  }).success, true);
});

test("rejects a negative planned budget", () => {
  assert.equal(eventDraftSchema.safeParse({
    plannedBudget: -100
  }).success, false);
});

test("rejects a budget with excessive decimal places", () => {
  assert.equal(eventDraftSchema.safeParse({
    plannedBudget: 100.123
  }).success, false);
});

test("rejects a budget above the database limit", () => {
  assert.equal(eventDraftSchema.safeParse({
    plannedBudget: 10000000000
  }).success, false);
});

test("accepts external venue details", () => {
  assert.equal(eventDraftSchema.safeParse({
    externalVenueName: "Garden Hall",
    externalVenueAddress: "Main Street",
    externalVenueCity: "Cairo"
  }).success, true);
});

test("accepts partial external venue details", () => {
  assert.equal(eventDraftSchema.safeParse({
    externalVenueName: "Garden Hall"
  }).success, true);
});

test("rejects blank external venue details", () => {
  for (const field of [
    "externalVenueName",
    "externalVenueAddress",
    "externalVenueCity"
  ]) {
    assert.equal(eventDraftSchema.safeParse({
      [field]: "   "
    }).success, false);
  }
});

test("trims external venue details", () => {
  const result = eventDraftSchema.parse({
    externalVenueName: "  Garden Hall  "
  });

  assert.equal(result.externalVenueName, "Garden Hall");
});

test("accepts nullable additional draft fields", () => {
  assert.equal(eventDraftUpdateSchema.safeParse({
    guestCount: null,
    plannedBudget: null,
    externalVenueName: null,
    externalVenueAddress: null,
    externalVenueCity: null
  }).success, true);
});

test("rejects client-supplied estimated cost", () => {
  assert.equal(eventDraftSchema.safeParse({
    estimatedCost: 5000
  }).success, false);
});

test("rejects client-supplied currency", () => {
  assert.equal(eventDraftSchema.safeParse({
    currency: "USD"
  }).success, false);
});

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

test("accepts each external venue field independently", () => {
  for (const field of externalVenueFields) {
    const result = eventDraftSchema.parse({
      [field]: externalVenue[field]
    });

    assert.equal(result[field], externalVenue[field]);
  }
});

test("rejects invalid external venue data types in drafts", () => {
  for (const field of externalVenueFields) {
    for (const invalidValue of [123, true, [], {}]) {
      assert.equal(
        eventDraftSchema.safeParse({
          [field]: invalidValue
        }).success,
        false
      );
    }
  }
});

test("accepts null external venue fields during draft creation", () => {
  const result = eventDraftSchema.parse({
    externalVenueName: null,
    externalVenueAddress: null,
    externalVenueCity: null
  });

  for (const field of externalVenueFields) {
    assert.equal(result[field], null);
  }
});

test("accepts external venue updates independently", () => {
  for (const field of externalVenueFields) {
    const result = eventDraftUpdateSchema.parse({
      [field]: externalVenue[field]
    });

    assert.equal(result[field], externalVenue[field]);
  }
});

test("rejects invalid external venue updates", () => {
  for (const field of externalVenueFields) {
    for (const invalidValue of ["", "   ", 123, true, [], {}]) {
      assert.equal(
        eventDraftUpdateSchema.safeParse({
          [field]: invalidValue
        }).success,
        false
      );
    }
  }
});

test("accepts completion with complete external venue details", () => {
  const result = eventDraftCompletionSchema.parse({
    ...completeDraft,
    ...externalVenue
  });

  for (const field of externalVenueFields) {
    assert.equal(result[field], externalVenue[field]);
  }
});

test("accepts completion with partial external venue details", () => {
  for (const field of externalVenueFields) {
    const result = eventDraftCompletionSchema.parse({
      ...completeDraft,
      [field]: externalVenue[field]
    });

    assert.equal(result[field], externalVenue[field]);
  }
});

test("accepts completion with null external venue details", () => {
  const result = eventDraftCompletionSchema.parse({
    ...completeDraft,
    externalVenueName: null,
    externalVenueAddress: null,
    externalVenueCity: null
  });

  for (const field of externalVenueFields) {
    assert.equal(result[field], null);
  }
});

test("trims external venue details during completion", () => {
  const result = eventDraftCompletionSchema.parse({
    ...completeDraft,
    externalVenueName: "  Garden Hall  ",
    externalVenueAddress: "  15 Nile Street  ",
    externalVenueCity: "  Giza  "
  });

  for (const field of externalVenueFields) {
    assert.equal(result[field], externalVenue[field]);
  }
});

test("rejects invalid external venue details during completion", () => {
  for (const field of externalVenueFields) {
    for (const invalidValue of ["", "   ", 123, true, [], {}]) {
      assert.equal(
        eventDraftCompletionSchema.safeParse({
          ...completeDraft,
          [field]: invalidValue
        }).success,
        false
      );
    }
  }
});
