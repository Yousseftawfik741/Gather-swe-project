import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import request from "supertest";
import app from "../app";
import { prisma } from "../config/database";
import { generateAccessToken } from "../utils/token";

describe("Venue management integration", () => {
  const suffix = randomUUID();
  const city = `Venue Test ${suffix}`;
  const userIds: string[] = [];
  const providerIds: string[] = [];

  let ownerId: string;
  let ownerProviderId: string;
  let ownerToken: string;
  let otherToken: string;
  let pendingToken: string;
  let customerToken: string;
  let adminToken: string;

  let venueId: string;
  let secondVenueId: string;
  let thirdVenueId: string;
  let otherVenueId: string;
  let pendingVenueId: string;

  let firstImageId: string;
  let secondImageId: string;

  const missingId = randomUUID();

  const venueData = {
    name: `Alpha Hall ${suffix}`,
    description: "Premium venue for multiple occasions",
    type: "WEDDING_HALL",
    supportedEventTypes: ["WEDDING", "BIRTHDAY", "ENGAGEMENT"],
    address: "123 Test Street",
    city,
    capacity: 300,
    price: 25000,
    currency: "EGP",
  };

  function cookie(token: string): string {
    return `accessToken=${token}`;
  }

  async function createUser(
    label: string,
    role: "CUSTOMER" | "PROVIDER" | "ADMIN",
  ) {
    const user = await prisma.user.create({
      data: {
        firstName: "Venue",
        lastName: label,
        email: `${label}-${suffix}@example.com`,
        passwordHash: "test-hash",
        role,
      },
    });

    userIds.push(user.id);

    return user;
  }

  async function createProvider(
    userId: string,
    label: string,
    status: "APPROVED" | "PENDING",
  ) {
    const provider = await prisma.provider.create({
      data: {
        userId,
        businessName: `${label} ${suffix}`,
        status,
      },
    });

    providerIds.push(provider.id);

    return provider;
  }

  async function list(query: Record<string, string> = {}) {
    return request(app)
      .get("/api/venues")
      .query({
        city,
        ...query,
      });
  }

  async function primaryImages(id: string) {
    return prisma.venueImage.findMany({
      where: {
        venueId: id,
        isPrimary: true,
      },
    });
  }

  before(async () => {
    const databaseUrl = process.env.DATABASE_URL;

    assert.ok(databaseUrl, "Test database URL is required");

    const url = new URL(databaseUrl);

    assert.equal(url.hostname, "localhost");
    assert.equal(url.pathname, "/gather_pr16_test");

    process.env.JWT_SECRET = "GatherDevelopmentTestSecret123456789!";

    const owner = await createUser("owner", "PROVIDER");

    const other = await createUser("other", "PROVIDER");

    const pending = await createUser("pending", "PROVIDER");

    const customer = await createUser("customer", "CUSTOMER");

    const admin = await createUser("admin", "ADMIN");

    ownerId = owner.id;

    ownerToken = generateAccessToken(owner.id);
    otherToken = generateAccessToken(other.id);
    pendingToken = generateAccessToken(pending.id);
    customerToken = generateAccessToken(customer.id);
    adminToken = generateAccessToken(admin.id);

    const ownerProvider = await createProvider(
      owner.id,
      "Owner Business",
      "APPROVED",
    );

    const otherProvider = await createProvider(
      other.id,
      "Other Business",
      "APPROVED",
    );

    const pendingProvider = await createProvider(
      pending.id,
      "Pending Business",
      "PENDING",
    );

    ownerProviderId = ownerProvider.id;

    const secondVenue = await prisma.venue.create({
      data: {
        providerId: ownerProvider.id,
        name: `Beta Garden ${suffix}`,
        description: "Outdoor garden venue",
        type: "GARDEN",
        supportedEventTypes: ["WEDDING", "BIRTHDAY"],
        address: "456 Test Street",
        city,
        capacity: 150,
        price: 15000,
        currency: "EGP",
        createdAt: new Date("2026-01-01T10:00:00Z"),
      },
    });

    secondVenueId = secondVenue.id;

    const thirdVenue = await prisma.venue.create({
      data: {
        providerId: ownerProvider.id,
        name: `Gamma Conference ${suffix}`,
        description: "Corporate meeting venue",
        type: "CONFERENCE_HALL",
        supportedEventTypes: ["BUSINESS", "CONFERENCE"],
        address: "789 Test Street",
        city,
        capacity: 500,
        price: 40000,
        currency: "EGP",
        createdAt: new Date("2026-01-02T10:00:00Z"),
      },
    });

    thirdVenueId = thirdVenue.id;

    const otherVenue = await prisma.venue.create({
      data: {
        providerId: otherProvider.id,
        name: `Other Hotel ${suffix}`,
        description: "Another provider venue",
        type: "HOTEL",
        supportedEventTypes: ["WEDDING"],
        address: "Other Test Street",
        city,
        capacity: 200,
        price: 20000,
        currency: "EGP",
        createdAt: new Date("2026-01-03T10:00:00Z"),
      },
    });

    otherVenueId = otherVenue.id;

    const pendingVenue = await prisma.venue.create({
      data: {
        providerId: pendingProvider.id,
        name: `Pending Hall ${suffix}`,
        description: "Pending provider venue",
        type: "WEDDING_HALL",
        supportedEventTypes: ["WEDDING"],
        address: "Pending Test Street",
        city,
        capacity: 250,
        price: 10000,
        currency: "EGP",
      },
    });

    pendingVenueId = pendingVenue.id;
  });

  after(async () => {
    if (providerIds.length > 0) {
      await prisma.venueImage.deleteMany({
        where: {
          venue: {
            providerId: {
              in: providerIds,
            },
          },
        },
      });

      await prisma.venue.deleteMany({
        where: {
          providerId: {
            in: providerIds,
          },
        },
      });

      await prisma.provider.deleteMany({
        where: {
          id: {
            in: providerIds,
          },
        },
      });
    }

    if (userIds.length > 0) {
      await prisma.user.deleteMany({
        where: {
          id: {
            in: userIds,
          },
        },
      });
    }

    await prisma.$disconnect();
  });

  it("rejects unauthenticated venue creation", async () => {
    const response = await request(app).post("/api/venues").send(venueData);

    assert.equal(response.status, 401);
  });

  it("prevents customers from creating venues", async () => {
    const response = await request(app)
      .post("/api/venues")
      .set("Cookie", cookie(customerToken))
      .send(venueData);

    assert.equal(response.status, 403);
  });

  it("prevents administrators from creating provider venues", async () => {
    const response = await request(app)
      .post("/api/venues")
      .set("Cookie", cookie(adminToken))
      .send(venueData);

    assert.equal(response.status, 403);
  });

  it("prevents pending providers from creating venues", async () => {
    const response = await request(app)
      .post("/api/venues")
      .set("Cookie", cookie(pendingToken))
      .send(venueData);

    assert.equal(response.status, 403);
  });

  it("creates a venue for an approved provider", async () => {
    const response = await request(app)
      .post("/api/venues")
      .set("Cookie", cookie(ownerToken))
      .send(venueData);

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);

    const venue = response.body.data.venue;

    venueId = venue.id;
    assert.equal(venue.approvalStatus, "PENDING");
    assert.equal((await request(app).get(`/api/venues/${venueId}`)).status, 404);
    await prisma.venue.update({ where: { id: venueId }, data: { approvalStatus: "APPROVED", isModerationActive: true } });

    assert.equal(venue.providerId, ownerProviderId);

    assert.deepEqual(venue.supportedEventTypes, venueData.supportedEventTypes);
  });

  it("persists the created venue", async () => {
    const venue = await prisma.venue.findUnique({
      where: { id: venueId },
    });

    assert.ok(venue);
    assert.equal(venue.name, venueData.name);
    assert.equal(venue.capacity, 300);
    assert.equal(Number(venue.price), 25000);
    assert.equal(venue.isActive, true);
  });

  it("rejects client-supplied provider ownership", async () => {
    const response = await request(app)
      .post("/api/venues")
      .set("Cookie", cookie(ownerToken))
      .send({
        ...venueData,
        providerId: randomUUID(),
      });

    assert.equal(response.status, 400);
  });

  it("rejects prices outside database limits", async () => {
    const response = await request(app)
      .post("/api/venues")
      .set("Cookie", cookie(ownerToken))
      .send({
        ...venueData,
        price: 10000000000,
      });

    assert.equal(response.status, 400);
  });

  it("rejects excessive price precision", async () => {
    const response = await request(app)
      .post("/api/venues")
      .set("Cookie", cookie(ownerToken))
      .send({
        ...venueData,
        price: 10.123,
      });

    assert.equal(response.status, 400);
  });

  it("rejects capacity overflow", async () => {
    const response = await request(app)
      .post("/api/venues")
      .set("Cookie", cookie(ownerToken))
      .send({
        ...venueData,
        capacity: 2147483648,
      });

    assert.equal(response.status, 400);
  });

  it("retrieves public venue details", async () => {
    const response = await request(app).get(`/api/venues/${venueId}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.venue.id, venueId);
  });

  it("rejects malformed public venue identifiers", async () => {
    const response = await request(app).get("/api/venues/venue-001");

    assert.equal(response.status, 400);
  });

  it("returns 404 for nonexistent venues", async () => {
    const response = await request(app).get(`/api/venues/${missingId}`);

    assert.equal(response.status, 404);
  });

  it("hides pending provider venues", async () => {
    const response = await request(app).get(`/api/venues/${pendingVenueId}`);

    assert.equal(response.status, 404);
  });

  it("lists only publicly visible test venues", async () => {
    const response = await list();

    assert.equal(response.status, 200);

    const ids = response.body.data.venues.map(
      (venue: { id: string }) => venue.id,
    );

    assert.equal(ids.length, 4);

    assert.ok(ids.includes(venueId));
    assert.ok(ids.includes(secondVenueId));
    assert.ok(ids.includes(thirdVenueId));
    assert.ok(ids.includes(otherVenueId));
    assert.ok(!ids.includes(pendingVenueId));

    assert.equal(response.body.data.pagination.total, 4);
  });

  it("preserves default pagination", async () => {
    const response = await list();

    assert.equal(response.status, 200);

    assert.deepEqual(response.body.data.pagination, {
      page: 1,
      limit: 12,
      total: 4,
      totalPages: 1,
    });
  });

  it("supports case-insensitive name search", async () => {
    const response = await list({
      search: "alpha hall",
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.venues.length, 1);

    assert.equal(response.body.data.venues[0].id, venueId);
  });

  it("supports description search", async () => {
    const response = await list({
      search: "outdoor garden",
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.venues[0].id, secondVenueId);
  });

  it("supports case-insensitive city filtering", async () => {
    const response = await list({
      city: city.toUpperCase(),
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.pagination.total, 4);
  });

  it("filters by venue type", async () => {
    const response = await list({
      type: "GARDEN",
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.venues.length, 1);

    assert.equal(response.body.data.venues[0].id, secondVenueId);
  });

  it("filters venues supporting weddings", async () => {
    const response = await list({
      supportedEventType: "WEDDING",
    });

    assert.equal(response.status, 200);

    const ids = response.body.data.venues.map(
      (venue: { id: string }) => venue.id,
    );

    assert.equal(ids.length, 3);
    assert.ok(ids.includes(venueId));
    assert.ok(ids.includes(secondVenueId));
    assert.ok(ids.includes(otherVenueId));
  });

  it("returns the same multi-occasion venue for birthdays", async () => {
    const response = await list({
      supportedEventType: "BIRTHDAY",
    });

    assert.equal(response.status, 200);

    const ids = response.body.data.venues.map(
      (venue: { id: string }) => venue.id,
    );

    assert.equal(ids.length, 2);
    assert.ok(ids.includes(venueId));
    assert.ok(ids.includes(secondVenueId));
  });

  it("filters business venues independently", async () => {
    const response = await list({
      supportedEventType: "BUSINESS",
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.venues.length, 1);

    assert.equal(response.body.data.venues[0].id, thirdVenueId);
  });

  it("filters by minimum and maximum price", async () => {
    const response = await list({
      minPrice: "18000",
      maxPrice: "30000",
    });

    assert.equal(response.status, 200);

    const ids = response.body.data.venues.map(
      (venue: { id: string }) => venue.id,
    );

    assert.equal(ids.length, 2);
    assert.ok(ids.includes(venueId));
    assert.ok(ids.includes(otherVenueId));
  });

  it("filters by minimum and maximum capacity", async () => {
    const response = await list({
      minCapacity: "250",
      maxCapacity: "350",
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.venues.length, 1);

    assert.equal(response.body.data.venues[0].id, venueId);
  });

  it("supports combined marketplace filters", async () => {
    const response = await list({
      type: "WEDDING_HALL",
      supportedEventType: "BIRTHDAY",
      minPrice: "20000",
      maxPrice: "30000",
      minCapacity: "250",
      maxCapacity: "350",
      search: "alpha",
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.venues.length, 1);

    assert.equal(response.body.data.venues[0].id, venueId);
  });

  it("sorts venues by ascending price", async () => {
    const response = await list({
      sort: "price_asc",
    });

    assert.equal(response.status, 200);

    assert.deepEqual(
      response.body.data.venues.map((venue: { id: string }) => venue.id),
      [secondVenueId, otherVenueId, venueId, thirdVenueId],
    );
  });

  it("sorts venues by descending price", async () => {
    const response = await list({
      sort: "price_desc",
    });

    assert.equal(response.status, 200);

    assert.deepEqual(
      response.body.data.venues.map((venue: { id: string }) => venue.id),
      [thirdVenueId, venueId, otherVenueId, secondVenueId],
    );
  });

  it("sorts venues by ascending capacity", async () => {
    const response = await list({
      sort: "capacity_asc",
    });

    assert.equal(response.status, 200);

    assert.deepEqual(
      response.body.data.venues.map((venue: { id: string }) => venue.id),
      [secondVenueId, otherVenueId, venueId, thirdVenueId],
    );
  });

  it("sorts venues by descending capacity", async () => {
    const response = await list({
      sort: "capacity_desc",
    });

    assert.equal(response.status, 200);

    assert.deepEqual(
      response.body.data.venues.map((venue: { id: string }) => venue.id),
      [thirdVenueId, venueId, otherVenueId, secondVenueId],
    );
  });

  it("sorts venues by ascending name", async () => {
    const response = await list({
      sort: "name_asc",
    });

    assert.equal(response.status, 200);

    assert.deepEqual(
      response.body.data.venues.map((venue: { id: string }) => venue.id),
      [venueId, secondVenueId, thirdVenueId, otherVenueId],
    );
  });

  it("sorts venues by descending name", async () => {
    const response = await list({
      sort: "name_desc",
    });

    assert.equal(response.status, 200);

    assert.deepEqual(
      response.body.data.venues.map((venue: { id: string }) => venue.id),
      [otherVenueId, thirdVenueId, secondVenueId, venueId],
    );
  });

  it("sorts newest venues first", async () => {
    const response = await list({
      sort: "newest",
    });

    assert.equal(response.status, 200);

    assert.deepEqual(
      response.body.data.venues.map((venue: { id: string }) => venue.id),
      [venueId, otherVenueId, thirdVenueId, secondVenueId],
    );
  });

  it("sorts oldest venues first", async () => {
    const response = await list({
      sort: "oldest",
    });

    assert.equal(response.status, 200);

    assert.deepEqual(
      response.body.data.venues.map((venue: { id: string }) => venue.id),
      [secondVenueId, thirdVenueId, otherVenueId, venueId],
    );
  });

  it("paginates results without duplicates", async () => {
    const first = await list({
      page: "1",
      limit: "2",
      sort: "price_asc",
    });

    const second = await list({
      page: "2",
      limit: "2",
      sort: "price_asc",
    });

    assert.equal(first.status, 200);
    assert.equal(second.status, 200);

    const ids = [...first.body.data.venues, ...second.body.data.venues].map(
      (venue: { id: string }) => venue.id,
    );

    assert.equal(ids.length, 4);
    assert.equal(new Set(ids).size, 4);

    assert.equal(first.body.data.pagination.totalPages, 2);
  });

  it("returns an empty page beyond the final page", async () => {
    const response = await list({
      page: "3",
      limit: "2",
    });

    assert.equal(response.status, 200);
    assert.deepEqual(response.body.data.venues, []);

    assert.equal(response.body.data.pagination.total, 4);
  });

  const invalidQueries = [
    "page=0",
    "page=1.5",
    "limit=51",
    "page=1&page=2",
    "sort=invalid",
    "minPrice=500&maxPrice=100",
    "minCapacity=500&maxCapacity=100",
    "supportedEventType=INVALID",
    "isActive=false",
    "unexpected=true",
  ];

  for (const query of invalidQueries) {
    it(`rejects invalid marketplace query ${query}`, async () => {
      const response = await request(app).get(`/api/venues?${query}`);

      assert.equal(response.status, 400);
    });
  }

  it("allows the owner to update a venue", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}`)
      .set("Cookie", cookie(ownerToken))
      .send({
        name: `Updated Alpha Hall ${suffix}`,
      });

    assert.equal(response.status, 200);

    assert.equal(response.body.data.venue.name, `Updated Alpha Hall ${suffix}`);
  });

  it("preserves omitted fields during partial updates", async () => {
    const venue = await prisma.venue.findUnique({
      where: { id: venueId },
    });

    assert.ok(venue);

    assert.deepEqual(venue.supportedEventTypes, venueData.supportedEventTypes);

    assert.equal(venue.currency, "EGP");
    assert.equal(venue.capacity, 300);
    assert.equal(Number(venue.price), 25000);
  });

  it("updates supported occasions", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}`)
      .set("Cookie", cookie(ownerToken))
      .send({
        supportedEventTypes: ["WEDDING", "BIRTHDAY", "GRADUATION"],
      });

    assert.equal(response.status, 200);

    assert.deepEqual(response.body.data.venue.supportedEventTypes, [
      "WEDDING",
      "BIRTHDAY",
      "GRADUATION",
    ]);
  });

  it("rejects empty venue updates", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}`)
      .set("Cookie", cookie(ownerToken))
      .send({});

    assert.equal(response.status, 400);
  });

  it("prevents unauthorized venue updates", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}`)
      .set("Cookie", cookie(otherToken))
      .send({
        name: "Unauthorized update",
      });

    assert.equal(response.status, 404);
  });

  it("rejects malformed venue update identifiers", async () => {
    const response = await request(app)
      .patch("/api/venues/invalid")
      .set("Cookie", cookie(ownerToken))
      .send({
        name: "Updated Venue",
      });

    assert.equal(response.status, 400);
  });

  it("returns 404 when updating a missing venue", async () => {
    const response = await request(app)
      .patch(`/api/venues/${missingId}`)
      .set("Cookie", cookie(ownerToken))
      .send({
        name: "Updated Venue",
      });

    assert.equal(response.status, 404);
  });

  it("prevents direct activation status updates", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}`)
      .set("Cookie", cookie(ownerToken))
      .send({
        isActive: false,
      });

    assert.equal(response.status, 400);
  });

  it("adds a primary venue image", async () => {
    const response = await request(app)
      .post(`/api/venues/${venueId}/images`)
      .set("Cookie", cookie(ownerToken))
      .send({
        url: "https://example.com/first.jpg",
        altText: "First image",
        isPrimary: true,
        sortOrder: 0,
      });

    assert.equal(response.status, 201);

    firstImageId = response.body.data.image.id;

    assert.equal(response.body.data.image.isPrimary, true);
  });

  it("adds a second image and replaces the primary image", async () => {
    const response = await request(app)
      .post(`/api/venues/${venueId}/images`)
      .set("Cookie", cookie(ownerToken))
      .send({
        url: "https://example.com/second.jpg",
        altText: "Second image",
        isPrimary: true,
        sortOrder: 1,
      });

    assert.equal(response.status, 201);

    secondImageId = response.body.data.image.id;

    const images = await primaryImages(venueId);

    assert.equal(images.length, 1);
    assert.equal(images[0].id, secondImageId);
  });

  it("rejects unsupported image URL protocols", async () => {
    const response = await request(app)
      .post(`/api/venues/${venueId}/images`)
      .set("Cookie", cookie(ownerToken))
      .send({
        url: "ftp://example.com/image.jpg",
      });

    assert.equal(response.status, 400);
  });

  it("prevents another provider from adding images", async () => {
    const response = await request(app)
      .post(`/api/venues/${venueId}/images`)
      .set("Cookie", cookie(otherToken))
      .send({
        url: "https://example.com/unauthorized.jpg",
      });

    assert.equal(response.status, 404);
  });

  it("updates venue image metadata", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}/images/${firstImageId}`)
      .set("Cookie", cookie(ownerToken))
      .send({
        altText: "Updated first image",
        url: "https://example.com/updated.jpg",
        sortOrder: 5,
      });

    assert.equal(response.status, 200);

    const image = response.body.data.image;

    assert.equal(image.altText, "Updated first image");

    assert.equal(image.url, "https://example.com/updated.jpg");

    assert.equal(image.sortOrder, 5);
    assert.equal(image.isPrimary, false);
  });

  it("promotes an existing image to primary", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}/images/${firstImageId}`)
      .set("Cookie", cookie(ownerToken))
      .send({
        isPrimary: true,
      });

    assert.equal(response.status, 200);

    const images = await primaryImages(venueId);

    assert.equal(images.length, 1);
    assert.equal(images[0].id, firstImageId);
  });

  it("returns images in their configured order", async () => {
    assert.equal((await request(app).get(`/api/venues/${venueId}`)).status, 404);
    await prisma.venue.update({ where: { id: venueId }, data: { approvalStatus: "APPROVED", isModerationActive: true } });
    const response = await request(app).get(`/api/venues/${venueId}`);

    assert.equal(response.status, 200);

    const images = response.body.data.venue.images;

    assert.equal(images[0].id, secondImageId);
    assert.equal(images[1].id, firstImageId);
  });

  it("rejects empty image updates", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}/images/${firstImageId}`)
      .set("Cookie", cookie(ownerToken))
      .send({});

    assert.equal(response.status, 400);
  });

  it("prevents another provider from updating images", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}/images/${firstImageId}`)
      .set("Cookie", cookie(otherToken))
      .send({
        altText: "Unauthorized update",
      });

    assert.equal(response.status, 404);
  });

  it("prevents cross-venue image updates", async () => {
    const response = await request(app)
      .patch(`/api/venues/${secondVenueId}/images/${firstImageId}`)
      .set("Cookie", cookie(ownerToken))
      .send({
        sortOrder: 10,
      });

    assert.equal(response.status, 404);
  });

  it("rejects malformed image identifiers", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}/images/invalid`)
      .set("Cookie", cookie(ownerToken))
      .send({
        sortOrder: 10,
      });

    assert.equal(response.status, 400);
  });

  it("returns 404 when updating a missing image", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}/images/${missingId}`)
      .set("Cookie", cookie(ownerToken))
      .send({
        sortOrder: 10,
      });

    assert.equal(response.status, 404);
  });

  it("preserves one primary image during concurrent additions", async () => {
    const responses = await Promise.all([
      request(app)
        .post(`/api/venues/${venueId}/images`)
        .set("Cookie", cookie(ownerToken))
        .send({
          url: "https://example.com/concurrent-a.jpg",
          isPrimary: true,
        }),

      request(app)
        .post(`/api/venues/${venueId}/images`)
        .set("Cookie", cookie(ownerToken))
        .send({
          url: "https://example.com/concurrent-b.jpg",
          isPrimary: true,
        }),
    ]);

    for (const response of responses) {
      assert.equal(response.status, 201);
    }

    const images = await primaryImages(venueId);

    assert.equal(images.length, 1);

    assert.ok(
      responses.some(
        (response) => response.body.data.image.id === images[0].id,
      ),
    );
  });

  it("preserves one primary image during concurrent promotions", async () => {
    const responses = await Promise.all([
      request(app)
        .patch(`/api/venues/${venueId}/images/${firstImageId}`)
        .set("Cookie", cookie(ownerToken))
        .send({
          isPrimary: true,
        }),

      request(app)
        .patch(`/api/venues/${venueId}/images/${secondImageId}`)
        .set("Cookie", cookie(ownerToken))
        .send({
          isPrimary: true,
        }),
    ]);

    for (const response of responses) {
      assert.equal(response.status, 200);
    }

    const images = await primaryImages(venueId);

    assert.equal(images.length, 1);

    assert.ok([firstImageId, secondImageId].includes(images[0].id));
  });

  it("preserves one primary image during concurrent creation and promotion", async () => {
    const responses = await Promise.all([
      request(app)
        .post(`/api/venues/${venueId}/images`)
        .set("Cookie", cookie(ownerToken))
        .send({
          url: "https://example.com/concurrent-c.jpg",
          isPrimary: true,
        }),

      request(app)
        .patch(`/api/venues/${venueId}/images/${firstImageId}`)
        .set("Cookie", cookie(ownerToken))
        .send({
          isPrimary: true,
        }),
    ]);

    assert.equal(responses[0].status, 201);
    assert.equal(responses[1].status, 200);

    const images = await primaryImages(venueId);

    assert.equal(images.length, 1);
  });

  it("prevents unauthorized image deletion", async () => {
    const response = await request(app)
      .delete(`/api/venues/${venueId}/images/${secondImageId}`)
      .set("Cookie", cookie(otherToken));

    assert.equal(response.status, 404);
  });

  it("prevents cross-venue image deletion", async () => {
    const response = await request(app)
      .delete(`/api/venues/${secondVenueId}/images/${secondImageId}`)
      .set("Cookie", cookie(ownerToken));

    assert.equal(response.status, 404);
  });

  it("allows the owner to delete a venue image", async () => {
    const response = await request(app)
      .delete(`/api/venues/${venueId}/images/${secondImageId}`)
      .set("Cookie", cookie(ownerToken));

    assert.equal(response.status, 200);

    const image = await prisma.venueImage.findUnique({
      where: {
        id: secondImageId,
      },
    });

    assert.equal(image, null);
  });

  it("returns 404 when deleting a missing image", async () => {
    const response = await request(app)
      .delete(`/api/venues/${venueId}/images/${missingId}`)
      .set("Cookie", cookie(ownerToken));

    assert.equal(response.status, 404);
  });

  it("prevents unauthorized venue deactivation", async () => {
    const response = await request(app)
      .delete(`/api/venues/${venueId}`)
      .set("Cookie", cookie(otherToken));

    assert.equal(response.status, 404);
  });

  it("deactivates an owned venue without deleting it", async () => {
    const response = await request(app)
      .delete(`/api/venues/${venueId}`)
      .set("Cookie", cookie(ownerToken));

    assert.equal(response.status, 200);
    assert.equal(response.body.data.venue.isActive, false);

    const venue = await prisma.venue.findUnique({
      where: { id: venueId },
    });

    assert.ok(venue);
    assert.equal(venue.isActive, false);
  });

  it("hides inactive venues from public details", async () => {
    const response = await request(app).get(`/api/venues/${venueId}`);

    assert.equal(response.status, 404);
  });

  it("hides inactive venues from marketplace results", async () => {
    const response = await list();

    assert.equal(response.status, 200);

    assert.equal(response.body.data.pagination.total, 3);

    assert.ok(
      !response.body.data.venues.some(
        (venue: { id: string }) => venue.id === venueId,
      ),
    );
  });

  it("prevents adding images to inactive venues", async () => {
    const response = await request(app)
      .post(`/api/venues/${venueId}/images`)
      .set("Cookie", cookie(ownerToken))
      .send({
        url: "https://example.com/inactive.jpg",
      });

    assert.equal(response.status, 404);
  });

  it("allows owners to update existing images of inactive venues", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}/images/${firstImageId}`)
      .set("Cookie", cookie(ownerToken))
      .send({
        altText: "Inactive venue image",
      });

    assert.equal(response.status, 200);
  });

  it("prevents unauthorized venue reactivation", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}/reactivate`)
      .set("Cookie", cookie(otherToken));

    assert.equal(response.status, 404);
  });

  it("allows the owner to reactivate a venue", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}/reactivate`)
      .set("Cookie", cookie(ownerToken));

    assert.equal(response.status, 200);
    assert.equal(response.body.data.venue.isActive, true);
  });

  it("supports repeated reactivation", async () => {
    const response = await request(app)
      .patch(`/api/venues/${venueId}/reactivate`)
      .set("Cookie", cookie(ownerToken));

    assert.equal(response.status, 200);
    assert.equal(response.body.data.venue.isActive, true);
  });

  it("requires reapproval after reactivation of an edited venue", async () => {
    assert.equal((await request(app).get(`/api/venues/${venueId}`)).status, 404);
    await prisma.venue.update({ where: { id: venueId }, data: { approvalStatus: "APPROVED", isModerationActive: true } });
    const response = await request(app).get(`/api/venues/${venueId}`);

    assert.equal(response.status, 200);
  });

  it("preserves existing images after reactivation", async () => {
    const image = await prisma.venueImage.findUnique({
      where: {
        id: firstImageId,
      },
    });

    assert.ok(image);
    assert.equal(image.venueId, venueId);
  });

  it("returns 404 when reactivating a missing venue", async () => {
    const response = await request(app)
      .patch(`/api/venues/${missingId}/reactivate`)
      .set("Cookie", cookie(ownerToken));

    assert.equal(response.status, 404);
  });

  it("hides venues belonging to suspended providers", async () => {
    await prisma.provider.update({
      where: {
        id: ownerProviderId,
      },
      data: {
        status: "SUSPENDED",
      },
    });

    try {
      const response = await request(app).get(`/api/venues/${venueId}`);

      assert.equal(response.status, 404);

      const results = await list();

      assert.equal(results.status, 200);

      assert.equal(results.body.data.pagination.total, 1);

      const update = await request(app)
        .patch(`/api/venues/${venueId}`)
        .set("Cookie", cookie(ownerToken))
        .send({
          name: "Suspended provider update",
        });

      assert.equal(update.status, 403);
    } finally {
      await prisma.provider.update({
        where: {
          id: ownerProviderId,
        },
        data: {
          status: "APPROVED",
        },
      });
    }
  });

  it("rejects inactive provider accounts and hides their venues", async () => {
    await prisma.user.update({
      where: {
        id: ownerId,
      },
      data: {
        isActive: false,
      },
    });

    try {
      const response = await request(app).get(`/api/venues/${venueId}`);

      assert.equal(response.status, 404);

      const update = await request(app)
        .patch(`/api/venues/${venueId}`)
        .set("Cookie", cookie(ownerToken))
        .send({
          name: "Inactive provider update",
        });

      assert.equal(update.status, 401);

      const results = await list();

      assert.equal(results.status, 200);

      assert.equal(results.body.data.pagination.total, 1);
    } finally {
      await prisma.user.update({
        where: {
          id: ownerId,
        },
        data: {
          isActive: true,
        },
      });
    }
  });

  it("restores public access after provider account reactivation", async () => {
    const response = await request(app).get(`/api/venues/${venueId}`);

    assert.equal(response.status, 200);

    const results = await list();

    assert.equal(results.status, 200);

    assert.equal(results.body.data.pagination.total, 4);
  });
});
