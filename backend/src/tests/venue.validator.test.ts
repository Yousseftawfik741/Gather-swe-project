
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createVenueSchema,
  updateVenueSchema,
  venueIdSchema,
  venueImageIdSchema,
  venueParamsSchema,
  venueImageParamsSchema,
  listVenuesQuerySchema,
  createVenueImageSchema,
  updateVenueImageSchema,
  venueSortOptions,
  venueTypes,
  supportedEventTypes,
} from "../validators/venue.validator";

const validVenue = {
  name: "Gather Grand Hall",
  description: "A venue for multiple occasions",
  type: "WEDDING_HALL",
  supportedEventTypes: ["WEDDING", "ENGAGEMENT"],
  address: "123 Test Street",
  city: "Cairo",
  capacity: 300,
  price: 25000,
  currency: "EGP",
};

const validImage = {
  url: "https://example.com/venue.jpg",
  altText: "Grand Hall",
  isPrimary: true,
  sortOrder: 0,
};

const venueId = crypto.randomUUID();
const imageId = crypto.randomUUID();

describe("Venue creation validation", () => {
  it("accepts valid venue data", () => {
    assert.equal(
      createVenueSchema.safeParse(validVenue).success,
      true,
    );
  });

  it("applies default currency and supported event types", () => {
    const {
      currency,
      supportedEventTypes,
      ...data
    } = validVenue;

    const result = createVenueSchema.parse(data);

    assert.equal(result.currency, "EGP");
    assert.deepEqual(result.supportedEventTypes, []);
  });

  it("trims venue text fields", () => {
    const result = createVenueSchema.parse({
      ...validVenue,
      name: "  Gather Hall  ",
      description: "  Event venue  ",
      address: "  Test Street  ",
      city: "  Cairo  ",
    });

    assert.equal(result.name, "Gather Hall");
    assert.equal(result.description, "Event venue");
    assert.equal(result.address, "Test Street");
    assert.equal(result.city, "Cairo");
  });

  for (const type of venueTypes) {
    it(`accepts venue type ${type}`, () => {
      assert.equal(
        createVenueSchema.safeParse({
          ...validVenue,
          type,
        }).success,
        true,
      );
    });
  }

  it("accepts all supported event types together", () => {
    const result = createVenueSchema.parse({
      ...validVenue,
      supportedEventTypes: [...supportedEventTypes],
    });

    assert.deepEqual(
      result.supportedEventTypes,
      [...supportedEventTypes],
    );
  });

  it("accepts an empty supported event type list", () => {
    assert.equal(
      createVenueSchema.safeParse({
        ...validVenue,
        supportedEventTypes: [],
      }).success,
      true,
    );
  });

  const invalidFields = [
    ["missing name", { name: undefined }],
    ["blank name", { name: "   " }],
    ["short name", { name: "A" }],
    ["long name", { name: "A".repeat(151) }],
    ["empty description", { description: "" }],
    [
      "long description",
      { description: "A".repeat(3001) },
    ],
    ["invalid venue type", { type: "INVALID" }],
    [
      "duplicate event types",
      { supportedEventTypes: ["WEDDING", "WEDDING"] },
    ],
    [
      "invalid event type",
      { supportedEventTypes: ["INVALID"] },
    ],
    [
      "invalid event type format",
      { supportedEventTypes: "WEDDING" },
    ],
    ["short address", { address: "A" }],
    ["long address", { address: "A".repeat(501) }],
    ["blank city", { city: " " }],
    ["long city", { city: "A".repeat(101) }],
    ["zero capacity", { capacity: 0 }],
    ["negative capacity", { capacity: -1 }],
    ["fractional capacity", { capacity: 2.5 }],
    ["capacity overflow", { capacity: 2147483648 }],
    ["string capacity", { capacity: "300" }],
    ["negative price", { price: -1 }],
    ["infinite price", { price: Infinity }],
    ["NaN price", { price: NaN }],
    ["price overflow", { price: 10000000000 }],
    ["excessive price precision", { price: 12.345 }],
    ["string price", { price: "25000" }],
    ["short currency", { currency: "EG" }],
    ["long currency", { currency: "EGPP" }],
    ["numeric currency", { currency: "123" }],
    ["invalid currency characters", { currency: "E$P" }],
    ["client ownership", { providerId: venueId }],
    ["client venue identifier", { id: venueId }],
    ["client activation status", { isActive: false }],
    ["unknown field", { unexpected: true }],
  ] as const;

  for (const [name, fields] of invalidFields) {
    it(`rejects ${name}`, () => {
      assert.equal(
        createVenueSchema.safeParse({
          ...validVenue,
          ...fields,
        }).success,
        false,
      );
    });
  }

  it("accepts the maximum database capacity", () => {
    assert.equal(
      createVenueSchema.safeParse({
        ...validVenue,
        capacity: 2147483647,
      }).success,
      true,
    );
  });

  it("accepts zero price", () => {
    assert.equal(
      createVenueSchema.safeParse({
        ...validVenue,
        price: 0,
      }).success,
      true,
    );
  });

  it("accepts two decimal places", () => {
    assert.equal(
      createVenueSchema.safeParse({
        ...validVenue,
        price: 25000.99,
      }).success,
      true,
    );
  });

  it("accepts the maximum database price", () => {
    assert.equal(
      createVenueSchema.safeParse({
        ...validVenue,
        price: 9999999999.99,
      }).success,
      true,
    );
  });

  it("normalizes lowercase currency", () => {
    const result = createVenueSchema.parse({
      ...validVenue,
      currency: " egp ",
    });

    assert.equal(result.currency, "EGP");
  });
});

describe("Venue update validation", () => {
  it("accepts a partial name update", () => {
    const result = updateVenueSchema.parse({
      name: "Updated Hall",
    });

    assert.deepEqual(result, {
      name: "Updated Hall",
    });
  });

  it("does not introduce currency defaults", () => {
    const result = updateVenueSchema.parse({
      capacity: 500,
    });

    assert.equal("currency" in result, false);
  });

  it("does not introduce event type defaults", () => {
    const result = updateVenueSchema.parse({
      price: 30000,
    });

    assert.equal("supportedEventTypes" in result, false);
  });

  it("accepts clearing supported event types", () => {
    assert.deepEqual(
      updateVenueSchema.parse({
        supportedEventTypes: [],
      }),
      { supportedEventTypes: [] },
    );
  });

  it("accepts a multi-occasion update", () => {
    const result = updateVenueSchema.parse({
      supportedEventTypes: [
        "WEDDING",
        "BIRTHDAY",
        "BUSINESS",
      ],
    });

    assert.deepEqual(result.supportedEventTypes, [
      "WEDDING",
      "BIRTHDAY",
      "BUSINESS",
    ]);
  });

  const invalidUpdates = [
    ["empty update", {}],
    ["blank name", { name: " " }],
    ["invalid capacity", { capacity: -1 }],
    ["invalid price", { price: -1 }],
    ["price overflow", { price: 10000000000 }],
    ["invalid currency", { currency: "123" }],
    [
      "duplicate event types",
      { supportedEventTypes: ["WEDDING", "WEDDING"] },
    ],
    ["ownership change", { providerId: venueId }],
    ["identifier change", { id: venueId }],
    ["activation change", { isActive: true }],
    ["unknown field", { unexpected: true }],
  ] as const;

  for (const [name, data] of invalidUpdates) {
    it(`rejects ${name}`, () => {
      assert.equal(
        updateVenueSchema.safeParse(data).success,
        false,
      );
    });
  }
});

describe("Venue identifier validation", () => {
  it("accepts a valid venue UUID", () => {
    assert.equal(
      venueIdSchema.safeParse(venueId).success,
      true,
    );
  });

  it("accepts a valid image UUID", () => {
    assert.equal(
      venueImageIdSchema.safeParse(imageId).success,
      true,
    );
  });

  for (const value of [
    "",
    "invalid",
    "venue-001",
    "123",
  ]) {
    it(`rejects invalid venue UUID "${value}"`, () => {
      assert.equal(
        venueIdSchema.safeParse(value).success,
        false,
      );
    });

    it(`rejects invalid image UUID "${value}"`, () => {
      assert.equal(
        venueImageIdSchema.safeParse(value).success,
        false,
      );
    });
  }

  it("accepts valid venue route parameters", () => {
    assert.equal(
      venueParamsSchema.safeParse({ venueId }).success,
      true,
    );
  });

  it("accepts valid image route parameters", () => {
    assert.equal(
      venueImageParamsSchema.safeParse({
        venueId,
        imageId,
      }).success,
      true,
    );
  });

  it("rejects missing venue route parameters", () => {
    assert.equal(
      venueParamsSchema.safeParse({}).success,
      false,
    );
  });

  it("rejects missing image route parameters", () => {
    assert.equal(
      venueImageParamsSchema.safeParse({
        venueId,
      }).success,
      false,
    );
  });
});

describe("Venue marketplace query validation", () => {
  it("applies default pagination and sorting", () => {
    const result = listVenuesQuerySchema.parse({});

    assert.equal(result.page, 1);
    assert.equal(result.limit, 12);
    assert.equal(result.sort, "newest");
  });

  it("accepts valid pagination", () => {
    const result = listVenuesQuerySchema.parse({
      page: "2",
      limit: "20",
    });

    assert.equal(result.page, 2);
    assert.equal(result.limit, 20);
  });

  it("accepts maximum pagination values", () => {
    const result = listVenuesQuerySchema.parse({
      page: "100000",
      limit: "50",
    });

    assert.equal(result.page, 100000);
    assert.equal(result.limit, 50);
  });

  it("trims search and city filters", () => {
    const result = listVenuesQuerySchema.parse({
      search: "  Grand Hall  ",
      city: "  Cairo  ",
    });

    assert.equal(result.search, "Grand Hall");
    assert.equal(result.city, "Cairo");
  });

  it("accepts combined marketplace filters", () => {
    const result = listVenuesQuerySchema.parse({
      search: "Hall",
      city: "Cairo",
      type: "WEDDING_HALL",
      supportedEventType: "WEDDING",
      minPrice: "10000",
      maxPrice: "50000.50",
      minCapacity: "100",
      maxCapacity: "500",
      sort: "price_asc",
    });

    assert.equal(result.minPrice, 10000);
    assert.equal(result.maxPrice, 50000.5);
    assert.equal(result.minCapacity, 100);
    assert.equal(result.maxCapacity, 500);
    assert.equal(result.supportedEventType, "WEDDING");
  });

  it("accepts equal price boundaries", () => {
    assert.equal(
      listVenuesQuerySchema.safeParse({
        minPrice: "100",
        maxPrice: "100",
      }).success,
      true,
    );
  });

  it("accepts equal capacity boundaries", () => {
    assert.equal(
      listVenuesQuerySchema.safeParse({
        minCapacity: "100",
        maxCapacity: "100",
      }).success,
      true,
    );
  });

  it("accepts zero minimum price", () => {
    assert.equal(
      listVenuesQuerySchema.safeParse({
        minPrice: "0",
      }).success,
      true,
    );
  });

  for (const sort of venueSortOptions) {
    it(`accepts sorting option ${sort}`, () => {
      assert.equal(
        listVenuesQuerySchema.safeParse({ sort }).success,
        true,
      );
    });
  }

  for (const value of [
    "",
    "0",
    "-1",
    "1.5",
    "abc",
    "Infinity",
    "100001",
    "1e2",
  ]) {
    it(`rejects invalid page "${value}"`, () => {
      assert.equal(
        listVenuesQuerySchema.safeParse({
          page: value,
        }).success,
        false,
      );
    });
  }

  for (const value of [
    "",
    "0",
    "-1",
    "1.5",
    "abc",
    "51",
    "Infinity",
  ]) {
    it(`rejects invalid limit "${value}"`, () => {
      assert.equal(
        listVenuesQuerySchema.safeParse({
          limit: value,
        }).success,
        false,
      );
    });
  }

  const invalidQueries = [
    ["repeated page", { page: ["1", "2"] }],
    ["repeated limit", { limit: ["10", "20"] }],
    ["numeric page input", { page: 1 }],
    ["invalid venue type", { type: "INVALID" }],
    [
      "invalid event type",
      { supportedEventType: "INVALID" },
    ],
    [
      "repeated event type",
      { supportedEventType: ["WEDDING", "BIRTHDAY"] },
    ],
    ["invalid sort", { sort: "INVALID" }],
    ["negative minimum price", { minPrice: "-1" }],
    ["negative maximum price", { maxPrice: "-1" }],
    ["empty price", { minPrice: "" }],
    ["invalid price", { minPrice: "abc" }],
    ["infinite price", { maxPrice: "Infinity" }],
    ["price overflow", { maxPrice: "10000000000" }],
    ["price precision", { minPrice: "10.123" }],
    [
      "reversed price range",
      { minPrice: "500", maxPrice: "100" },
    ],
    ["zero capacity", { minCapacity: "0" }],
    ["negative capacity", { minCapacity: "-1" }],
    ["fractional capacity", { maxCapacity: "2.5" }],
    ["capacity overflow", { maxCapacity: "2147483648" }],
    [
      "reversed capacity range",
      { minCapacity: "500", maxCapacity: "100" },
    ],
    ["long search", { search: "A".repeat(151) }],
    ["long city", { city: "A".repeat(101) }],
    ["repeated search", { search: ["Hall", "Garden"] }],
    ["ownership override", { providerId: venueId }],
    ["activation override", { isActive: "false" }],
    ["unknown filter", { unexpected: "true" }],
  ] as const;

  for (const [name, query] of invalidQueries) {
    it(`rejects ${name}`, () => {
      assert.equal(
        listVenuesQuerySchema.safeParse(query).success,
        false,
      );
    });
  }
});

describe("Venue image creation validation", () => {
  it("accepts valid image data", () => {
    assert.equal(
      createVenueImageSchema.safeParse(validImage).success,
      true,
    );
  });

  it("applies image creation defaults", () => {
    const result = createVenueImageSchema.parse({
      url: validImage.url,
    });

    assert.equal(result.isPrimary, false);
    assert.equal(result.sortOrder, 0);
  });

  it("accepts HTTP image URLs", () => {
    assert.equal(
      createVenueImageSchema.safeParse({
        url: "http://example.com/image.jpg",
      }).success,
      true,
    );
  });

  it("trims image URL and alternative text", () => {
    const result = createVenueImageSchema.parse({
      url: "  https://example.com/image.jpg  ",
      altText: "  Venue image  ",
    });

    assert.equal(
      result.url,
      "https://example.com/image.jpg",
    );

    assert.equal(result.altText, "Venue image");
  });

  it("accepts the maximum database sort order", () => {
    assert.equal(
      createVenueImageSchema.safeParse({
        ...validImage,
        sortOrder: 2147483647,
      }).success,
      true,
    );
  });

  const invalidImages = [
    ["missing URL", { url: undefined }],
    ["empty URL", { url: "" }],
    ["invalid URL", { url: "not-a-url" }],
    ["relative URL", { url: "/images/venue.jpg" }],
    ["FTP URL", { url: "ftp://example.com/image.jpg" }],
    ["file URL", { url: "file:///image.jpg" }],
    ["JavaScript URL", { url: "javascript:alert(1)" }],
    ["data URL", { url: "data:image/png;base64,AAAA" }],
    [
      "URL with credentials",
      { url: "https://user:pass@example.com/image.jpg" },
    ],
    [
      "excessively long URL",
      { url: `https://example.com/${"a".repeat(2049)}` },
    ],
    ["long alternative text", { altText: "A".repeat(301) }],
    ["negative sort order", { sortOrder: -1 }],
    ["fractional sort order", { sortOrder: 1.5 }],
    ["sort order overflow", { sortOrder: 2147483648 }],
    ["string sort order", { sortOrder: "1" }],
    ["invalid primary flag", { isPrimary: "true" }],
    ["client venue identifier", { venueId }],
    ["client image identifier", { id: imageId }],
    ["unknown field", { unexpected: true }],
  ] as const;

  for (const [name, data] of invalidImages) {
    it(`rejects ${name}`, () => {
      assert.equal(
        createVenueImageSchema.safeParse({
          ...validImage,
          ...data,
        }).success,
        false,
      );
    });
  }
});

describe("Venue image update validation", () => {
  it("accepts a partial alternative text update", () => {
    assert.deepEqual(
      updateVenueImageSchema.parse({
        altText: "Updated image",
      }),
      { altText: "Updated image" },
    );
  });

  it("accepts image reordering", () => {
    assert.deepEqual(
      updateVenueImageSchema.parse({
        sortOrder: 5,
      }),
      { sortOrder: 5 },
    );
  });

  it("accepts primary image promotion", () => {
    assert.deepEqual(
      updateVenueImageSchema.parse({
        isPrimary: true,
      }),
      { isPrimary: true },
    );
  });

  it("accepts primary image demotion", () => {
    assert.deepEqual(
      updateVenueImageSchema.parse({
        isPrimary: false,
      }),
      { isPrimary: false },
    );
  });

  it("accepts a valid URL update", () => {
    assert.equal(
      updateVenueImageSchema.safeParse({
        url: "https://example.com/new-image.jpg",
      }).success,
      true,
    );
  });

  it("does not introduce image creation defaults", () => {
    const result = updateVenueImageSchema.parse({
      altText: "New description",
    });

    assert.equal("isPrimary" in result, false);
    assert.equal("sortOrder" in result, false);
  });

  const invalidUpdates = [
    ["empty update", {}],
    ["invalid URL", { url: "invalid" }],
    ["FTP URL", { url: "ftp://example.com/image.jpg" }],
    ["negative sort order", { sortOrder: -1 }],
    ["invalid primary flag", { isPrimary: "true" }],
    ["venue ownership change", { venueId }],
    ["image identifier change", { id: imageId }],
    ["unknown field", { unexpected: true }],
  ] as const;

  for (const [name, data] of invalidUpdates) {
    it(`rejects ${name}`, () => {
      assert.equal(
        updateVenueImageSchema.safeParse(data).success,
        false,
      );
    });
  }
});
