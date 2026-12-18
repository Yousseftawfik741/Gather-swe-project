
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  supportedEventTypesSchema,
  updateServiceEventTypesSchema,
} from "../validators/service.validator";

describe("Service event types validation", () => {
  it("accepts multiple valid event types", () => {
    const result = supportedEventTypesSchema.safeParse([
      "WEDDING",
      "BIRTHDAY",
      "ENGAGEMENT",
    ]);

    assert.equal(result.success, true);
  });

  it("accepts an empty array", () => {
    const result = supportedEventTypesSchema.safeParse([]);

    assert.equal(result.success, true);
  });

  it("rejects invalid event types", () => {
    const result = supportedEventTypesSchema.safeParse([
      "WEDDING",
      "INVALID_EVENT",
    ]);

    assert.equal(result.success, false);
  });

  it("rejects duplicate event types", () => {
    const result = supportedEventTypesSchema.safeParse([
      "WEDDING",
      "WEDDING",
    ]);

    assert.equal(result.success, false);
  });

  it("rejects more than seven event types", () => {
    const result = supportedEventTypesSchema.safeParse([
      "WEDDING",
      "BIRTHDAY",
      "ENGAGEMENT",
      "BUSINESS",
      "CONFERENCE",
      "GRADUATION",
      "OTHER",
      "WEDDING",
    ]);

    assert.equal(result.success, false);
  });

  it("accepts a valid service update", () => {
    const result = updateServiceEventTypesSchema.safeParse({
      supportedEventTypes: ["WEDDING", "CONFERENCE"],
    });

    assert.equal(result.success, true);
  });

  it("rejects unexpected update fields", () => {
    const result = updateServiceEventTypesSchema.safeParse({
      supportedEventTypes: ["WEDDING"],
      providerId: "unexpected",
    });

    assert.equal(result.success, false);
  });

  it("rejects missing supportedEventTypes", () => {
    const result = updateServiceEventTypesSchema.safeParse({});

    assert.equal(result.success, false);
  });
});
