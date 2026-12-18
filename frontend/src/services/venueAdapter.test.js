import {
  isBackendVenueId,
  normalizeBackendVenue,
  combineVenueSources
} from "./venueAdapter";

const backendVenue = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  name: "Test Garden",
  description: "Test venue record",
  type: "GARDEN",
  address: "Test address",
  city: "Cairo",
  capacity: 300,
  price: "45000.00",
  currency: "EGP",
  supportedEventTypes: ["WEDDING", "BIRTHDAY"],
  images: [
    {
      url: "https://example.com/second.jpg",
      isPrimary: false,
      sortOrder: 1
    },
    {
      url: "https://example.com/primary.jpg",
      isPrimary: true,
      sortOrder: 2
    }
  ],
  provider: {
    id: "test-provider",
    businessName: "Test Provider"
  }
};

test("recognizes backend UUIDs", () => {
  expect(isBackendVenueId(backendVenue.id)).toBe(true);
});

test("rejects demo IDs as backend identifiers", () => {
  expect(isBackendVenueId("venue-001")).toBe(false);
  expect(isBackendVenueId("venue-010")).toBe(false);
  expect(isBackendVenueId(undefined)).toBe(false);
});

test("normalizes backend venue types and prices", () => {
  const venue = normalizeBackendVenue(backendVenue);

  expect(venue.type).toBe("Gardens");
  expect(venue.price).toBe(45000);
  expect(venue.id).toBe(backendVenue.id);
  expect(venue.source).toBe("backend");
});

test("normalizes supported event types", () => {
  const venue = normalizeBackendVenue(backendVenue);

  expect(venue.occasions).toEqual(["wedding", "birthday"]);
});

test("places the primary image first", () => {
  const venue = normalizeBackendVenue(backendVenue);

  expect(venue.images).toEqual([
    "https://example.com/primary.jpg",
    "https://example.com/second.jpg"
  ]);
});

test("handles unavailable images and ratings", () => {
  const venue = normalizeBackendVenue({
    ...backendVenue,
    images: [],
    rating: null
  });

  expect(venue.images).toEqual([]);
  expect(venue.rating).toBeNull();
});

test("preserves provider information", () => {
  const venue = normalizeBackendVenue(backendVenue);

  expect(venue.provider).toEqual(backendVenue.provider);
});

test("rejects invalid backend identifiers", () => {
  expect(() =>
    normalizeBackendVenue({
      ...backendVenue,
      id: "venue-001"
    })
  ).toThrow("Invalid backend venue identifier.");
});

test("rejects invalid backend prices", () => {
  expect(() =>
    normalizeBackendVenue({
      ...backendVenue,
      price: "invalid"
    })
  ).toThrow("Invalid backend venue price.");
});

test("combines demo and backend records", () => {
  const demos = [
    { id: "venue-001", name: "Demo Garden" }
  ];

  const result = combineVenueSources(demos, [backendVenue]);

  expect(result).toHaveLength(2);
  expect(result[0].source).toBe("demo");
  expect(result[1].source).toBe("backend");
  expect(demos[0].source).toBeUndefined();
});

test("prevents duplicate backend identifiers", () => {
  const result = combineVenueSources(
    [],
    [backendVenue, backendVenue]
  );

  expect(result).toHaveLength(1);
});

test("preserves demo venues when the backend is empty", () => {
  const demos = [
    { id: "venue-001", name: "Demo Garden" },
    { id: "venue-002", name: "Demo Hotel" }
  ];

  expect(combineVenueSources(demos, [])).toHaveLength(2);
});
