import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { prisma } from "../config/database";
import { eventSchema } from "../validators/event.validator";
import {
  createEvent,
  deleteEvent,
  getEventById
} from "../services/event.service";

test("deletes a completed draft's event while preserving draft completion", async () => {
  const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

  if (
    databaseUrl.pathname !== "/gather_pr16_test" ||
    databaseUrl.hostname !== "localhost"
  ) {
    throw new Error("Tests must use the local test database");
  }

  const ownerId = randomUUID();

  try {
    await prisma.user.create({
      data: {
        id: ownerId,
        firstName: "Draft",
        lastName: "Owner",
        email: `${ownerId}@example.test`,
        passwordHash: "TEST_ONLY_INVALID_HASH"
      }
    });

    const input = eventSchema.parse({
      title: "Completed Draft Event",
      type: "WEDDING",
      startDate: `${new Date().getUTCFullYear() + 1}-12-20T15:00:00+02:00`,
      timeZone: "Africa/Cairo"
    });

    const event = await createEvent(ownerId, input);
    const completedAt = new Date();

    const draft = await prisma.eventDraft.create({
      data: {
        ownerId,
        title: input.title,
        type: input.type,
        startDate: new Date(input.startDate),
        timeZone: input.timeZone,
        completedEventId: event.id,
        completedAt
      }
    });

    await deleteEvent(event.id, ownerId);

    assert.equal(
      await getEventById(event.id, ownerId),
      null
    );

    const retainedDraft = await prisma.eventDraft.findUnique({
      where: { id: draft.id }
    });

    assert.ok(retainedDraft);
    assert.equal(retainedDraft.completedEventId, null);
    assert.deepEqual(retainedDraft.completedAt, completedAt);
    assert.equal(retainedDraft.ownerId, ownerId);
  } finally {
    try {
      await prisma.eventDraft.deleteMany({
        where: { ownerId }
      });

      await prisma.event.deleteMany({
        where: { ownerId }
      });

      await prisma.user.deleteMany({
        where: { id: ownerId }
      });
    } finally {
      await prisma.$disconnect();
    }
  }
});