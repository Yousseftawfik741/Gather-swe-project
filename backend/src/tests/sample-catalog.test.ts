import test from "node:test";
import assert from "node:assert/strict";
import { sampleVenueCatalog } from "../fixtures/sampleVenueCatalog";
import { createVenueSchema, createVenueImageSchema, venueIdSchema } from "../validators/venue.validator";

test("all ten sample venues have unique database UUIDs and valid publishable fields", () => {
  assert.equal(sampleVenueCatalog.length, 10);
  assert.equal(new Set(sampleVenueCatalog.map(row => row.id)).size, 10);
  for (const { id, images, ...venue } of sampleVenueCatalog) {
    assert.equal(venueIdSchema.safeParse(id).success, true);
    assert.equal(createVenueSchema.safeParse(venue).success, true);
    assert.match(venue.description, /Academic demonstration listing/);
    for (const url of images) {
      assert.equal(createVenueImageSchema.safeParse({
        url: new URL(url, "https://gather.example").href, isPrimary: true, sortOrder: 0
      }).success, true);
    }
  }
  assert.ok(sampleVenueCatalog.some(row => row.type === "BEACH_RESORT"));
  assert.ok(sampleVenueCatalog.some(row => row.type === "OUTDOOR"));
});
