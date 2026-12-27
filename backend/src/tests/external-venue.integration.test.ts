import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it, before, after } from "node:test";
import request from "supertest";

import app from "../app";
import { prisma } from "../config/database";
import { generateAccessToken } from "../utils/token";
import {
  createBooking,
  BookingServiceError
} from "../services/booking.service";

describe("External Venue Integration", () => {
  const ownerId = randomUUID();
  const otherOwnerId = randomUUID();
  const providerUserId = randomUUID();
  const providerId = randomUUID();
  const serviceId = randomUUID();
  const packageId = randomUUID();

  const userIds = [
    ownerId,
    otherOwnerId,
    providerUserId
  ];

  const customerIds = [
    ownerId,
    otherOwnerId
  ];

  let ownerToken: string;
  let otherOwnerToken: string;
  let databaseVerified = false;

  const startDate = new Date(
    Date.now() + 30 * 24 * 60 * 60 * 1000
  );

  const endDate = new Date(
    startDate.getTime() + 4 * 60 * 60 * 1000
  );

  const baseEvent = {
    title: "External Venue Wedding",
    type: "WEDDING",
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    timeZone: "Africa/Cairo",
    city: "Cairo"
  };

  const externalVenue = {
    externalVenueName: "Garden Hall",
    externalVenueAddress: "15 Nile Street",
    externalVenueCity: "Giza"
  };

  const updatedVenue = {
    externalVenueName: "Grand Palace",
    externalVenueAddress: "20 Garden Street",
    externalVenueCity: "Cairo"
  };

  function assertVenue(
    event: {
      externalVenueName: string | null;
      externalVenueAddress: string | null;
      externalVenueCity: string | null;
    },
    expected: {
      externalVenueName: string | null;
      externalVenueAddress: string | null;
      externalVenueCity: string | null;
    }
  ) {
    assert.equal(
      event.externalVenueName,
      expected.externalVenueName
    );

    assert.equal(
      event.externalVenueAddress,
      expected.externalVenueAddress
    );

    assert.equal(
      event.externalVenueCity,
      expected.externalVenueCity
    );
  }

  async function createTestEvent(
    additionalData: Record<string, unknown> = {}
  ) {
    const response = await request(app)
      .post("/api/events")
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({
        ...baseEvent,
        ...additionalData
      });

    assert.equal(response.status, 201);
    assert.ok(response.body.data.id);

    return response.body.data;
  }

  before(async () => {
    const databaseUrl = new URL(
      process.env.DATABASE_URL ?? ""
    );

    if (
      databaseUrl.hostname !== "localhost" ||
      databaseUrl.pathname !== "/gather_pr16_test" ||
      !["5432", "5433"].includes(databaseUrl.port || "5432")
    ) {
      throw new Error(
        "Tests must use the local test database"
      );
    }

    databaseVerified = true;

    process.env.JWT_SECRET =
      "GatherDevelopmentTestSecret123456789!";

    await prisma.user.createMany({
      data: [
        {
          id: ownerId,
          firstName: "External",
          lastName: "Owner",
          email: `${ownerId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH"
        },
        {
          id: otherOwnerId,
          firstName: "Other",
          lastName: "Owner",
          email: `${otherOwnerId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH"
        },
        {
          id: providerUserId,
          firstName: "External",
          lastName: "Provider",
          email: `${providerUserId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH",
          role: "PROVIDER"
        }
      ]
    });

    ownerToken = generateAccessToken(ownerId);
    otherOwnerToken = generateAccessToken(otherOwnerId);

    await prisma.provider.create({
      data: {
        id: providerId,
        userId: providerUserId,
        businessName: "External Venue Test Provider",
        status: "APPROVED"
      }
    });

    await prisma.service.create({
      data: {
        id: serviceId,
        providerId,
        name: "Wedding Photography",
        description: "External venue integration test",
        category: "PHOTOGRAPHY",
        price: 1500,
        currency: "EGP"
      }
    });

    await prisma.servicePackage.create({
      data: {
        id: packageId,
        serviceId,
        name: "Wedding Photography Package",
        price: 2000,
        currency: "EGP",
        durationMinutes: 120
      }
    });
  });

  after(async () => {
    try {
      if (databaseVerified) {
        await prisma.bookingCancellation.deleteMany({
          where: {
            booking: {
              event: {
                ownerId: {
                  in: customerIds
                }
              }
            }
          }
        });

        await prisma.notification.deleteMany({
          where: {
            userId: {
              in: userIds
            }
          }
        });

        await prisma.booking.deleteMany({
          where: {
            event: {
              ownerId: {
                in: customerIds
              }
            }
          }
        });

        await prisma.eventDraft.deleteMany({
          where: {
            ownerId: {
              in: customerIds
            }
          }
        });

        await prisma.event.deleteMany({
          where: {
            ownerId: {
              in: customerIds
            }
          }
        });

        await prisma.servicePackage.deleteMany({
          where: {
            id: packageId
          }
        });

        await prisma.service.deleteMany({
          where: {
            id: serviceId
          }
        });

        await prisma.provider.deleteMany({
          where: {
            id: providerId
          }
        });

        await prisma.user.deleteMany({
          where: {
            id: {
              in: userIds
            }
          }
        });
      }
    } finally {
      await prisma.$disconnect();
    }
  });

  it("creates an event with external venue information", async () => {
    const event = await createTestEvent(externalVenue);

    assert.equal(event.ownerId, ownerId);
    assertVenue(event, externalVenue);

    const storedEvent =
      await prisma.event.findUniqueOrThrow({
        where: {
          id: event.id
        }
      });

    assertVenue(storedEvent, externalVenue);
  });

  it("retrieves external venue information", async () => {
    const event = await createTestEvent(externalVenue);

    const response = await request(app)
      .get(`/api/events/${event.id}`)
      .set("Cookie", `accessToken=${ownerToken}`);

    assert.equal(response.status, 200);
    assertVenue(response.body.data, externalVenue);

    const listResponse = await request(app)
      .get("/api/events")
      .set("Cookie", `accessToken=${ownerToken}`);

    assert.equal(listResponse.status, 200);

    const listedEvent = listResponse.body.data.find(
      (item: { id: string }) => item.id === event.id
    );

    assert.ok(listedEvent);
    assertVenue(listedEvent, externalVenue);
  });

  it("updates external venue information", async () => {
    const event = await createTestEvent(externalVenue);

    const response = await request(app)
      .put(`/api/events/${event.id}`)
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({
        ...baseEvent,
        ...updatedVenue
      });

    assert.equal(response.status, 200);
    assertVenue(response.body.data, updatedVenue);

    const storedEvent =
      await prisma.event.findUniqueOrThrow({
        where: {
          id: event.id
        }
      });

    assertVenue(storedEvent, updatedVenue);
  });

  it("preserves external venue fields when omitted", async () => {
    const event = await createTestEvent(externalVenue);

    const response = await request(app)
      .put(`/api/events/${event.id}`)
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({
        ...baseEvent,
        title: "Updated Wedding Title"
      });

    assert.equal(response.status, 200);

    assert.equal(
      response.body.data.title,
      "Updated Wedding Title"
    );

    assertVenue(response.body.data, externalVenue);
  });

  it("clears external venue fields using null", async () => {
    const event = await createTestEvent(externalVenue);

    const clearedVenue = {
      externalVenueName: null,
      externalVenueAddress: null,
      externalVenueCity: null
    };

    const response = await request(app)
      .put(`/api/events/${event.id}`)
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({
        ...baseEvent,
        ...clearedVenue
      });

    assert.equal(response.status, 200);
    assertVenue(response.body.data, clearedVenue);

    const storedEvent =
      await prisma.event.findUniqueOrThrow({
        where: {
          id: event.id
        }
      });

    assertVenue(storedEvent, clearedVenue);
  });

  it("creates an event without external venue information", async () => {
    const event = await createTestEvent();

    assertVenue(event, {
      externalVenueName: null,
      externalVenueAddress: null,
      externalVenueCity: null
    });
  });

  it("transfers external venue information during draft completion", async () => {
    const created = await request(app)
      .post("/api/event-drafts")
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({
        ...baseEvent,
        ...externalVenue
      });

    assert.equal(created.status, 201);

    const draftId = created.body.data.id;

    const completed = await request(app)
      .post(`/api/event-drafts/${draftId}/complete`)
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({});

    assert.equal(completed.status, 200);
    assertVenue(completed.body.data, externalVenue);

    const storedEvent =
      await prisma.event.findUniqueOrThrow({
        where: {
          id: completed.body.data.id
        }
      });

    assertVenue(storedEvent, externalVenue);
  });

  it("preserves external venue information during repeated completion", async () => {
    const created = await request(app)
      .post("/api/event-drafts")
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({
        ...baseEvent,
        ...externalVenue
      });

    assert.equal(created.status, 201);

    const draftId = created.body.data.id;

    const first = await request(app)
      .post(`/api/event-drafts/${draftId}/complete`)
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({});

    assert.equal(first.status, 200);

    const countBefore = await prisma.event.count({
      where: {
        ownerId
      }
    });

    const second = await request(app)
      .post(`/api/event-drafts/${draftId}/complete`)
      .set("Cookie", `accessToken=${ownerToken}`)
      .send({});

    assert.equal(second.status, 200);
    assert.equal(second.body.data.id, first.body.data.id);
    assertVenue(second.body.data, externalVenue);

    const countAfter = await prisma.event.count({
      where: {
        ownerId
      }
    });

    assert.equal(countAfter, countBefore);
  });

  it("books an independent service for an external venue event", async () => {
    const event = await createTestEvent(externalVenue);

    const booking = await createBooking(ownerId, {
      eventId: event.id,
      servicePackageId: packageId,
      scheduledAt: baseEvent.startDate
    });

    assert.equal(booking.status, "PENDING");
    assert.equal(booking.eventId, event.id);
    assert.equal(booking.servicePackageId, packageId);
    assert.equal(booking.venueId, null);
    assert.equal(Number(booking.totalPrice), 2000);
    assert.equal(booking.currency, "EGP");

    const storedEvent =
      await prisma.event.findUniqueOrThrow({
        where: {
          id: event.id
        }
      });

    assertVenue(storedEvent, externalVenue);
  });

  it("books an independent service without any venue", async () => {
    const serviceStart = new Date(
      startDate.getTime() + 24 * 60 * 60 * 1000
    );

    const serviceEnd = new Date(
      serviceStart.getTime() + 4 * 60 * 60 * 1000
    );

    const event = await createTestEvent({
      startDate: serviceStart.toISOString(),
      endDate: serviceEnd.toISOString()
    });

    const booking = await createBooking(ownerId, {
      eventId: event.id,
      servicePackageId: packageId,
      scheduledAt: serviceStart.toISOString()
    });

    assert.equal(booking.status, "PENDING");
    assert.equal(booking.eventId, event.id);
    assert.equal(booking.servicePackageId, packageId);
    assert.equal(booking.venueId, null);
  });

  it("prevents service booking for another customer's event", async () => {
    const event = await createTestEvent(externalVenue);

    await assert.rejects(
      () => createBooking(otherOwnerId, {
        eventId: event.id,
        servicePackageId: packageId,
        scheduledAt: baseEvent.startDate
      }),
      (error: unknown) =>
        error instanceof BookingServiceError &&
        error.statusCode === 404
    );

    const bookingCount = await prisma.booking.count({
      where: {
        eventId: event.id
      }
    });

    assert.equal(bookingCount, 0);
  });

  it("rejects invalid external venue information", async () => {
    const invalidValues = [
      { externalVenueName: "   " },
      { externalVenueAddress: 123 },
      { externalVenueCity: "" }
    ];

    for (const invalidValue of invalidValues) {
      const response = await request(app)
        .post("/api/events")
        .set("Cookie", `accessToken=${ownerToken}`)
        .send({
          ...baseEvent,
          ...invalidValue
        });

      assert.equal(response.status, 400);
    }
  });

  it("protects external venue events from unauthorized access", async () => {
    const event = await createTestEvent(externalVenue);

    const retrieved = await request(app)
      .get(`/api/events/${event.id}`)
      .set("Cookie", `accessToken=${otherOwnerToken}`);

    assert.equal(retrieved.status, 404);

    const updated = await request(app)
      .put(`/api/events/${event.id}`)
      .set("Cookie", `accessToken=${otherOwnerToken}`)
      .send({
        ...baseEvent,
        ...updatedVenue
      });

    assert.equal(updated.status, 404);

    const deleted = await request(app)
      .delete(`/api/events/${event.id}`)
      .set("Cookie", `accessToken=${otherOwnerToken}`);

    assert.equal(deleted.status, 404);

    const storedEvent =
      await prisma.event.findUniqueOrThrow({
        where: {
          id: event.id
        }
      });

    assertVenue(storedEvent, externalVenue);
  });
});