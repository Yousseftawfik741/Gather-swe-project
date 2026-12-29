import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../config/database";
import { eventSchema } from "../validators/event.validator";
import {
  createEvent,
  deleteEvent,
  getEventById
} from "../services/event.service";

async function runTests() {
  const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

  if (
    databaseUrl.pathname !== "/gather_pr16_test" ||
    databaseUrl.hostname !== "localhost"
  ) {
    throw new Error("Tests must use the local test database");
  }

  const ownerId = randomUUID();
  const memberId = randomUUID();
  const providerUserId = randomUUID();
  const providerId = randomUUID();
  const venueId = randomUUID();

  try {
    await prisma.user.createMany({
      data: [
        {
          id: ownerId,
          firstName: "Deletion",
          lastName: "Owner",
          email: `${ownerId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH"
        },
        {
          id: memberId,
          firstName: "Deletion",
          lastName: "Member",
          email: `${memberId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH"
        },
        {
          id: providerUserId,
          firstName: "Deletion",
          lastName: "Provider",
          email: `${providerUserId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH",
          role: "PROVIDER"
        }
      ]
    });

    const input = eventSchema.parse({
      title: "Deletion Test Event",
      type: "WEDDING",
      startDate: `${new Date().getUTCFullYear() + 1}-12-20T15:00:00+02:00`,
      timeZone: "Africa/Cairo"
    });

    const draft = await createEvent(ownerId, input);

    await deleteEvent(draft.id, ownerId);

    assert.equal(
      await getEventById(draft.id, ownerId),
      null
    );

    console.log("PASS: Allow draft event deletion");

    const statuses = [
      "PLANNING",
      "CONFIRMED",
      "COMPLETED",
      "CANCELLED"
    ] as const;

    for (const status of statuses) {
      const event = await createEvent(ownerId, input);

      await prisma.event.update({
        where: { id: event.id },
        data: { status }
      });

      await assert.rejects(
        () => deleteEvent(event.id, ownerId),
        { code: "P2025" }
      );

      const existing = await getEventById(event.id, ownerId);

      assert.ok(existing);
      assert.equal(existing.status, status);

      console.log(`PASS: Prevent ${status} event deletion`);
    }

    const memberEvent = await createEvent(ownerId, input);

    await prisma.eventMember.create({
      data: {
        eventId: memberEvent.id,
        userId: memberId,
        invitedById: ownerId,
        status: "ACTIVE"
      }
    });

    await assert.rejects(
      () => deleteEvent(memberEvent.id, ownerId),
      { code: "P2025" }
    );

    assert.ok(
      await getEventById(memberEvent.id, ownerId)
    );

    console.log("PASS: Prevent deletion with linked members");

    const requestEvent = await createEvent(ownerId, input);

    await prisma.eventChangeRequest.create({
      data: {
        eventId: requestEvent.id,
        requesterId: memberId,
        requestType: "EVENT_UPDATE",
        beforeData: {
          title: requestEvent.title
        },
        proposedData: {
          title: "Updated Event Title"
        },
        status: "PENDING"
      }
    });

    await assert.rejects(
      () => deleteEvent(requestEvent.id, ownerId),
      { code: "P2025" }
    );

    assert.ok(
      await getEventById(requestEvent.id, ownerId)
    );

    console.log("PASS: Prevent deletion with linked change requests");

    await prisma.provider.create({
      data: {
        id: providerId,
        userId: providerUserId,
        businessName: "Deletion Test Provider",
        status: "APPROVED"
      }
    });

    await prisma.venue.create({
      data: {
        id: venueId,
        providerId,
        name: "Deletion Test Venue",
        description: "Temporary test venue",
        type: "WEDDING_HALL",
        address: "Test Address",
        city: "Cairo",
        capacity: 100,
        price: 5000,
        currency: "EGP",
        isActive: true
      }
    });

    const bookingEvent = await createEvent(ownerId, input);

    await prisma.booking.create({
      data: {
        eventId: bookingEvent.id,
        venueId,
        status: "PENDING",
        totalPrice: 5000,
        currency: "EGP",
        scheduledAt: new Date(input.startDate)
      }
    });

    await assert.rejects(
      () => deleteEvent(bookingEvent.id, ownerId),
      { code: "P2025" }
    );

    assert.ok(
      await getEventById(bookingEvent.id, ownerId)
    );

    console.log("PASS: Prevent deletion with linked bookings");

    console.log("All 8 deletion restriction tests passed!");
  } finally {
    await prisma.eventChangeRequest.deleteMany({
      where: {
        event: { ownerId }
      }
    });

    await prisma.booking.deleteMany({
      where: {
        event: { ownerId }
      }
    });

    await prisma.eventMember.deleteMany({
      where: {
        event: { ownerId }
      }
    });

    await prisma.event.deleteMany({
      where: { ownerId }
    });

    await prisma.venue.deleteMany({
      where: { id: venueId }
    });

    await prisma.provider.deleteMany({
      where: { id: providerId }
    });

    await prisma.user.deleteMany({
      where: {
        id: {
          in: [ownerId, memberId, providerUserId]
        }
      }
    });
  }
}

runTests()
  .catch((error) => {
    console.error("Deletion restriction test failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });