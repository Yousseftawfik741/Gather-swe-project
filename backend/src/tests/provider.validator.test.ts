import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  createProviderSchema,
  updateProviderSchema,
  updateProviderStatusSchema,
  providerIdSchema,
  providerPaginationSchema,
  providerVenueQuerySchema,
} from "../validators/provider.validator";

describe("Provider profile validation", () => {
  it("accepts valid provider data", () => {
    const result = createProviderSchema.safeParse({
      businessName: "Gather Events",
      description: "Professional event services",
      phone: "01012345678",
      address: "Cairo, Egypt",
    });

    assert.equal(result.success, true);
  });

  it("accepts a business name without optional fields", () => {
    assert.equal(
      createProviderSchema.safeParse({
        businessName: "Gather Events",
      }).success,
      true,
    );
  });

  it("trims the business name", () => {
    const result = createProviderSchema.parse({
      businessName: "  Gather Events  ",
    });

    assert.equal(result.businessName, "Gather Events");
  });

  it("rejects a missing business name", () => {
    assert.equal(
      createProviderSchema.safeParse({}).success,
      false,
    );
  });

  it("rejects a blank business name", () => {
    assert.equal(
      createProviderSchema.safeParse({
        businessName: "   ",
      }).success,
      false,
    );
  });

  it("rejects a short business name", () => {
    assert.equal(
      createProviderSchema.safeParse({
        businessName: "A",
      }).success,
      false,
    );
  });

  it("rejects an excessively long business name", () => {
    assert.equal(
      createProviderSchema.safeParse({
        businessName: "A".repeat(151),
      }).success,
      false,
    );
  });

  it("rejects an excessively long description", () => {
    assert.equal(
      createProviderSchema.safeParse({
        businessName: "Gather Events",
        description: "A".repeat(2001),
      }).success,
      false,
    );
  });

  it("rejects an excessively long phone number", () => {
    assert.equal(
      createProviderSchema.safeParse({
        businessName: "Gather Events",
        phone: "1".repeat(31),
      }).success,
      false,
    );
  });

  it("rejects an excessively long address", () => {
    assert.equal(
      createProviderSchema.safeParse({
        businessName: "Gather Events",
        address: "A".repeat(501),
      }).success,
      false,
    );
  });

  it("rejects client-supplied provider status", () => {
    assert.equal(
      createProviderSchema.safeParse({
        businessName: "Gather Events",
        status: "APPROVED",
      }).success,
      false,
    );
  });

  it("rejects client-supplied user identifiers", () => {
    assert.equal(
      createProviderSchema.safeParse({
        businessName: "Gather Events",
        userId: randomUUID(),
      }).success,
      false,
    );
  });

  it("rejects client-supplied account roles", () => {
    assert.equal(
      createProviderSchema.safeParse({
        businessName: "Gather Events",
        role: "ADMIN",
      }).success,
      false,
    );
  });

  it("rejects unexpected provider fields", () => {
    assert.equal(
      createProviderSchema.safeParse({
        businessName: "Gather Events",
        unexpected: true,
      }).success,
      false,
    );
  });
});

describe("Provider update validation", () => {
  it("accepts a partial profile update", () => {
    assert.equal(
      updateProviderSchema.safeParse({
        businessName: "Updated Events",
      }).success,
      true,
    );
  });

  it("accepts a description update", () => {
    assert.equal(
      updateProviderSchema.safeParse({
        description: "Updated description",
      }).success,
      true,
    );
  });

  it("rejects an empty update", () => {
    assert.equal(
      updateProviderSchema.safeParse({}).success,
      false,
    );
  });

  it("rejects an invalid business name update", () => {
    assert.equal(
      updateProviderSchema.safeParse({
        businessName: "",
      }).success,
      false,
    );
  });

  it("rejects unauthorized status updates", () => {
    assert.equal(
      updateProviderSchema.safeParse({
        status: "APPROVED",
      }).success,
      false,
    );
  });

  it("rejects ownership changes", () => {
    assert.equal(
      updateProviderSchema.safeParse({
        userId: randomUUID(),
      }).success,
      false,
    );
  });
});

describe("Provider status validation", () => {
  for (const status of [
    "PENDING",
    "APPROVED",
    "REJECTED",
    "SUSPENDED",
  ]) {
    it(`accepts ${status} status`, () => {
      assert.equal(
        updateProviderStatusSchema.safeParse({
          status,
        }).success,
        true,
      );
    });
  }

  it("rejects an invalid status", () => {
    assert.equal(
      updateProviderStatusSchema.safeParse({
        status: "UNKNOWN",
      }).success,
      false,
    );
  });

  it("rejects a missing status", () => {
    assert.equal(
      updateProviderStatusSchema.safeParse({}).success,
      false,
    );
  });

  it("rejects additional status update fields", () => {
    assert.equal(
      updateProviderStatusSchema.safeParse({
        status: "APPROVED",
        role: "ADMIN",
      }).success,
      false,
    );
  });
});

describe("Provider identifier validation", () => {
  it("accepts a valid provider UUID", () => {
    assert.equal(
      providerIdSchema.safeParse(randomUUID()).success,
      true,
    );
  });

  it("rejects an invalid provider UUID", () => {
    assert.equal(
      providerIdSchema.safeParse("invalid-id").success,
      false,
    );
  });

  it("rejects an empty provider identifier", () => {
    assert.equal(
      providerIdSchema.safeParse("").success,
      false,
    );
  });
});

describe("Provider pagination validation", () => {
  it("applies default pagination", () => {
    const result = providerPaginationSchema.parse({});

    assert.deepEqual(result, {
      page: 1,
      limit: 20,
    });
  });

  it("accepts valid pagination parameters", () => {
    const result = providerPaginationSchema.parse({
      page: "2",
      limit: "50",
    });

    assert.deepEqual(result, {
      page: 2,
      limit: 50,
    });
  });

  it("accepts maximum pagination values", () => {
    const result = providerPaginationSchema.parse({
      page: "100000",
      limit: "100",
    });

    assert.equal(result.page, 100000);
    assert.equal(result.limit, 100);
  });

  for (const page of [
    "0",
    "-1",
    "1.5",
    "abc",
    "100001",
    "Infinity",
    "",
  ]) {
    it(`rejects invalid page value ${JSON.stringify(page)}`, () => {
      assert.equal(
        providerPaginationSchema.safeParse({
          page,
        }).success,
        false,
      );
    });
  }

  for (const limit of [
    "0",
    "-1",
    "1.5",
    "101",
    "abc",
  ]) {
    it(`rejects invalid limit value ${limit}`, () => {
      assert.equal(
        providerPaginationSchema.safeParse({
          limit,
        }).success,
        false,
      );
    });
  }

  it("rejects repeated pagination parameters", () => {
    assert.equal(
      providerPaginationSchema.safeParse({
        page: ["1", "2"],
      }).success,
      false,
    );
  });

  it("rejects unexpected pagination parameters", () => {
    assert.equal(
      providerPaginationSchema.safeParse({
        unexpected: "true",
      }).success,
      false,
    );
  });
});

describe("Provider venue query validation", () => {
  it("accepts default venue query parameters", () => {
    const result = providerVenueQuerySchema.parse({});

    assert.equal(result.page, 1);
    assert.equal(result.limit, 20);
    assert.equal(result.isActive, undefined);
  });

  it("accepts active venue filtering", () => {
    const result = providerVenueQuerySchema.parse({
      isActive: "true",
    });

    assert.equal(result.isActive, true);
  });

  it("accepts inactive venue filtering", () => {
    const result = providerVenueQuerySchema.parse({
      isActive: "false",
    });

    assert.equal(result.isActive, false);
  });

  it("accepts pagination with venue filtering", () => {
    const result = providerVenueQuerySchema.parse({
      page: "2",
      limit: "10",
      isActive: "true",
    });

    assert.deepEqual(result, {
      page: 2,
      limit: 10,
      isActive: true,
    });
  });

  it("rejects invalid active filters", () => {
    assert.equal(
      providerVenueQuerySchema.safeParse({
        isActive: "yes",
      }).success,
      false,
    );
  });

  it("rejects repeated active filters", () => {
    assert.equal(
      providerVenueQuerySchema.safeParse({
        isActive: ["true", "false"],
      }).success,
      false,
    );
  });

  it("rejects invalid venue pagination", () => {
    assert.equal(
      providerVenueQuerySchema.safeParse({
        page: "0",
      }).success,
      false,
    );
  });

  it("rejects client-supplied provider ownership", () => {
    assert.equal(
      providerVenueQuerySchema.safeParse({
        providerId: randomUUID(),
      }).success,
      false,
    );
  });
});