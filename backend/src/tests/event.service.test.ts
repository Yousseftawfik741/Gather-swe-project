import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../config/database";
import { eventSchema } from "../validators/event.validator";
import {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  deleteEvent
} from "../services/event.service";

async function runTests() {
  const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

  if (databaseUrl.pathname !== "/gather_pr16_test") {
    throw new Error("Tests must use gather_pr16_test");
  }

  const ownerId = randomUUID();
  const otherUserId = randomUUID();

  try {
    await prisma.user.createMany({
      data: [
        {
          id: ownerId,
          firstName: "Test",
          lastName: "Owner",
          email: `${ownerId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH"
        },
        {
          id: otherUserId,
          firstName: "Test",
          lastName: "User",
          email: `${otherUserId}@example.test`,
          passwordHash: "TEST_ONLY_INVALID_HASH"
        }
      ]
    });

    const input = eventSchema.parse({
      title: "Test Wedding",
      description: "Database integration test",
      type: "WEDDING",
      startDate: `${new Date().getUTCFullYear() + 1}-12-20T15:00:00+02:00`,
      endDate: `${new Date().getUTCFullYear() + 1}-12-20T22:00:00+02:00`,
      timeZone: "Africa/Cairo",
      city: "Cairo"
    });

    const event = await createEvent(ownerId, input);

    assert.equal(event.ownerId, ownerId);
    assert.equal(event.title, "Test Wedding");
    assert.equal(event.status, "DRAFT");

    console.log("PASS: Create event");

    const events = await getEvents(ownerId);

    assert.equal(events.length, 1);
    assert.equal(events[0]?.id, event.id);

    console.log("PASS: Retrieve events");

    const found = await getEventById(event.id, ownerId);

    assert.equal(found?.id, event.id);

    console.log("PASS: Retrieve single event");

    const updated = await updateEvent(
      event.id,
      ownerId,
      {
        ...input,
        title: "Updated Wedding"
      }
    );

    assert.equal(updated.title, "Updated Wedding");

    console.log("PASS: Update event");

    const otherEvents = await getEvents(otherUserId);

    assert.equal(otherEvents.length, 0);

    console.log("PASS: Event list ownership");

    const unauthorized = await getEventById(
      event.id,
      otherUserId
    );

    assert.equal(unauthorized, null);

    console.log("PASS: Prevent unauthorized retrieval");

    await assert.rejects(
      () => updateEvent(event.id, otherUserId, input),
      { code: "P2025" }
    );

    console.log("PASS: Prevent unauthorized update");

    await assert.rejects(
      () => deleteEvent(event.id, otherUserId),
      { code: "P2025" }
    );

    console.log("PASS: Prevent unauthorized deletion");

    await deleteEvent(event.id, ownerId);

    const deleted = await getEventById(event.id, ownerId);

    assert.equal(deleted, null);

    console.log("PASS: Delete event");
    console.log("All 9 integration tests passed!");
  } finally {
    await prisma.event.deleteMany({
      where: {
        ownerId: {
          in: [ownerId, otherUserId]
        }
      }
    });

    await prisma.user.deleteMany({
      where: {
        id: {
          in: [ownerId, otherUserId]
        }
      }
    });
  }
}

runTests()
  .catch((error) => {
    console.error("Integration test failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });