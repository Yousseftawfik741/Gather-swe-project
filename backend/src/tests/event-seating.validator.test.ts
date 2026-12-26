import test from "node:test";
import assert from "node:assert/strict";
import { seatingPlanSchema } from "../validators/event-seating.validator";
const guest = "4f55c859-2938-47f9-838b-96c84842cb09";
const other = "81a2ba7d-edc8-4396-aa3e-ffcd0bf484f1";

test("accepts a valid seating plan", () => {
  assert.ok(seatingPlanSchema.safeParse({ tables: [{ name: "Table 1", capacity: 2, guestIds: [guest, other] }] }).success);
});
test("rejects over-capacity tables", () => {
  assert.equal(seatingPlanSchema.safeParse({ tables: [{ name: "Table 1", capacity: 1, guestIds: [guest, other] }] }).success, false);
});
test("rejects duplicate guest assignments", () => {
  assert.equal(seatingPlanSchema.safeParse({ tables: [{ name: "Table 1", capacity: 1, guestIds: [guest] }, { name: "Table 2", capacity: 1, guestIds: [guest] }] }).success, false);
});
test("rejects duplicate table names", () => {
  assert.equal(seatingPlanSchema.safeParse({ tables: [{ name: "Table 1", capacity: 1, guestIds: [] }, { name: "table 1", capacity: 1, guestIds: [] }] }).success, false);
});
