import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../config/database";
import { createEvent, getEventById } from "../services/event.service";
import { eventSchema } from "../validators/event.validator";

async function run() {
  const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

  if (
    databaseUrl.pathname !== "/gather_pr16_test" ||
    databaseUrl.hostname !== "localhost"
  ) {
    throw new Error("Tests must use the local gather_pr16_test database");
  }

  const mode = process.argv[2];
  const ownerId = process.argv[3];
  const eventId = process.argv[4];

  if (mode === "create") {
    const testOwnerId = randomUUID();

    await prisma.user.create({
      data: {
        id: testOwnerId,
        firstName: "Persistence",
        lastName: "Test",
        email: `${testOwnerId}@example.test`,
        passwordHash: "TEST_ONLY_INVALID_HASH"
      }
    });

    const input = eventSchema.parse({
      title: "Persistence Test Event",
      type: "WEDDING",
      startDate: "2026-12-20T15:00:00+02:00",
      timeZone: "Africa/Cairo"
    });

    const event = await createEvent(testOwnerId, input);

    console.log("PASS: Event saved to PostgreSQL");
    console.log("Owner ID:", testOwnerId);
    console.log("Event ID:", event.id);
  } else if (mode === "verify") {
    if (!ownerId || !eventId) {
      throw new Error("Owner ID and Event ID are required");
    }

    const event = await getEventById(eventId, ownerId);

    assert.ok(event);
    assert.equal(event.title, "Persistence Test Event");
    assert.equal(event.ownerId, ownerId);

    console.log("PASS: Event survived application process restart");
  } else {
    throw new Error("Use create or verify mode");
  }
}

run()
  .catch((error) => {
    console.error("Persistence test failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });