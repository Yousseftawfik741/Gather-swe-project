import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test, before, after } from "node:test";
import { prisma } from "../config/database";
import {
  createEventDraft,
  getEventDrafts,
  getEventDraftById,
  updateEventDraft,
  deleteEventDraft,
  completeEventDraft
} from "../services/event-draft.service";
import { deleteEvent } from "../services/event.service";

const ownerId = randomUUID();
const otherOwnerId = randomUUID();

let draftId: string;
let databaseVerified = false;

before(async () => {
  const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

  if (
    databaseUrl.pathname !== "/gather_pr16_test" ||
    databaseUrl.hostname !== "localhost"
  ) {
    throw new Error("Tests must use the local test database");
  }

  databaseVerified = true;

  await prisma.user.createMany({
    data: [
      {
        id: ownerId,
        firstName: "Draft",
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
      }
    ]
  });
});

after(async () => {
  try {
    if (databaseVerified) {
      await prisma.eventDraft.deleteMany({
        where: {
          ownerId: {
            in: [ownerId, otherOwnerId]
          }
        }
      });

      await prisma.event.deleteMany({
        where: {
          ownerId: {
            in: [ownerId, otherOwnerId]
          }
        }
      });

      await prisma.user.deleteMany({
        where: {
          id: {
            in: [ownerId, otherOwnerId]
          }
        }
      });
    }
  } finally {
    await prisma.$disconnect();
  }
});

test("creates an empty event draft", async () => {
  const draft = await createEventDraft(ownerId, {});

  assert.equal(draft.ownerId, ownerId);
  assert.equal(draft.title, null);
  assert.equal(draft.completedAt, null);
  assert.equal(draft.completedEventId, null);
  assert.equal(draft.currency, "EGP");
});

test("creates a partial event draft with additional details", async () => {
  const draft = await createEventDraft(ownerId, {
    title: "Wedding Draft",
    type: "WEDDING",
    guestCount: 150,
    plannedBudget: 25000.50,
    externalVenueName: "Garden Hall",
    externalVenueAddress: "Main Street",
    externalVenueCity: "Cairo"
  });

  draftId = draft.id;

  assert.equal(draft.ownerId, ownerId);
  assert.equal(draft.title, "Wedding Draft");
  assert.equal(draft.type, "WEDDING");
  assert.equal(draft.guestCount, 150);
  assert.equal(draft.plannedBudget?.toFixed(2), "25000.50");
  assert.equal(draft.externalVenueName, "Garden Hall");
  assert.equal(draft.externalVenueAddress, "Main Street");
  assert.equal(draft.externalVenueCity, "Cairo");
  assert.equal(draft.estimatedCost, null);
});

test("retrieves drafts belonging to the owner", async () => {
  const drafts = await getEventDrafts(ownerId);

  assert.equal(drafts.length, 2);
  assert.ok(drafts.every((draft) => draft.ownerId === ownerId));
});

test("retrieves an individual draft belonging to the owner", async () => {
  const draft = await getEventDraftById(draftId, ownerId);

  assert.ok(draft);
  assert.equal(draft.id, draftId);
  assert.equal(draft.ownerId, ownerId);
});

test("prevents another user from retrieving a draft", async () => {
  const draft = await getEventDraftById(draftId, otherOwnerId);

  assert.equal(draft, null);
});

test("does not expose drafts in another user's list", async () => {
  const drafts = await getEventDrafts(otherOwnerId);

  assert.equal(drafts.length, 0);
});

test("returns null for a nonexistent draft", async () => {
  const draft = await getEventDraftById(randomUUID(), ownerId);

  assert.equal(draft, null);
});

test("saving drafts does not create actual events", async () => {
  const eventCount = await prisma.event.count({
    where: {
      ownerId
    }
  });

  assert.equal(eventCount, 0);
});
test("updates an existing draft", async () => {
  const draft = await updateEventDraft(draftId, ownerId, {
    title: "Updated Wedding",
    guestCount: 200
  });

  assert.ok(draft);
  assert.equal(draft.title, "Updated Wedding");
  assert.equal(draft.guestCount, 200);
  assert.equal(draft.type, "WEDDING");
});

test("prevents another user from updating a draft", async () => {
  const draft = await updateEventDraft(draftId, otherOwnerId, {
    title: "Unauthorized Update"
  });

  assert.equal(draft, null);
});

test("validates dates against previously saved information", async () => {
  const draft = await createEventDraft(ownerId, {
    startDate: `${new Date().getUTCFullYear() + 1}-12-20T15:00:00+02:00`
  });

  await assert.rejects(
    () => updateEventDraft(draft.id, ownerId, {
      endDate: `${new Date().getUTCFullYear() + 1}-12-19T15:00:00+02:00`
    }),
    /End date must be after start date/
  );
});

test("allows optional draft fields to be cleared", async () => {
  const draft = await updateEventDraft(draftId, ownerId, {
    guestCount: null,
    plannedBudget: null
  });

  assert.ok(draft);
  assert.equal(draft.guestCount, null);
  assert.equal(draft.plannedBudget, null);
});

test("prevents another user from deleting a draft", async () => {
  const deleted = await deleteEventDraft(draftId, otherOwnerId);

  assert.equal(deleted, false);
  assert.ok(await getEventDraftById(draftId, ownerId));
});

test("deletes an incomplete draft belonging to its owner", async () => {
  const draft = await createEventDraft(ownerId, {
    title: "Draft to Delete"
  });

  const deleted = await deleteEventDraft(draft.id, ownerId);

  assert.equal(deleted, true);
  assert.equal(await getEventDraftById(draft.id, ownerId), null);
});

test("returns false when deleting a nonexistent draft", async () => {
  const deleted = await deleteEventDraft(randomUUID(), ownerId);

  assert.equal(deleted, false);
});
test("rejects conversion of an incomplete draft", async () => {
  const draft = await createEventDraft(ownerId, {
    title: "Incomplete Event"
  });

  await assert.rejects(
    () => completeEventDraft(draft.id, ownerId),
    /Event draft is incomplete or invalid/
  );

  const savedDraft = await getEventDraftById(draft.id, ownerId);

  assert.ok(savedDraft);
  assert.equal(savedDraft.completedAt, null);
  assert.equal(savedDraft.completedEventId, null);
});

test("prevents another user from completing a draft", async () => {
  await assert.rejects(
    () => completeEventDraft(draftId, otherOwnerId),
    /Event draft not found/
  );
});

test("rejects conversion of a nonexistent draft", async () => {
  await assert.rejects(
    () => completeEventDraft(randomUUID(), ownerId),
    /Event draft not found/
  );
});

test("converts a complete draft into an actual event", async () => {
  const draft = await createEventDraft(ownerId, {
    title: "Complete Wedding",
    type: "WEDDING",
    startDate: `${new Date().getUTCFullYear() + 1}-12-20T15:00:00+02:00`,
    timeZone: "Africa/Cairo",
    guestCount: 150,
    plannedBudget: 25000,
    externalVenueName: "Garden Hall"
  });

  const event = await completeEventDraft(draft.id, ownerId);

  assert.equal(event.ownerId, ownerId);
  assert.equal(event.title, "Complete Wedding");
  assert.equal(event.type, "WEDDING");

  const completedDraft = await getEventDraftById(
    draft.id,
    ownerId
  );

  assert.ok(completedDraft);
  assert.ok(completedDraft.completedAt);
  assert.equal(completedDraft.completedEventId, event.id);
  assert.equal(completedDraft.guestCount, 150);
  assert.equal(completedDraft.plannedBudget?.toFixed(2), "25000.00");
  assert.equal(completedDraft.externalVenueName, "Garden Hall");

  const activeDrafts = await getEventDrafts(ownerId);

  assert.ok(
    activeDrafts.every((item) => item.id !== draft.id)
  );
});
test("prevents updates to a completed draft", async () => {
  const draft = await createEventDraft(ownerId, {
    title: "Protected Event",
    type: "WEDDING",
    startDate: `${new Date().getUTCFullYear() + 1}-12-20T15:00:00+02:00`,
    timeZone: "Africa/Cairo"
  });

  await completeEventDraft(draft.id, ownerId);

  await assert.rejects(
    () => updateEventDraft(draft.id, ownerId, {
      title: "Modified Event"
    }),
    /Completed drafts cannot be updated/
  );

  const savedDraft = await getEventDraftById(draft.id, ownerId);

  assert.equal(savedDraft?.title, "Protected Event");
});

test("prevents deletion of a completed draft", async () => {
  const draft = await createEventDraft(ownerId, {
    title: "Protected Draft",
    type: "BIRTHDAY",
    startDate: `${new Date().getUTCFullYear() + 1}-12-21T15:00:00+02:00`,
    timeZone: "Africa/Cairo"
  });

  await completeEventDraft(draft.id, ownerId);

  const deleted = await deleteEventDraft(draft.id, ownerId);

  assert.equal(deleted, false);
  assert.ok(await getEventDraftById(draft.id, ownerId));
});

test("repeated conversion returns the same event", async () => {
  const draft = await createEventDraft(ownerId, {
    title: "Repeated Conversion Event",
    type: "WEDDING",
    startDate: `${new Date().getUTCFullYear() + 1}-12-22T15:00:00+02:00`,
    timeZone: "Africa/Cairo"
  });

  const countBefore = await prisma.event.count({
    where: { ownerId }
  });

  const firstEvent = await completeEventDraft(draft.id, ownerId);
  const secondEvent = await completeEventDraft(draft.id, ownerId);

  assert.equal(firstEvent.id, secondEvent.id);

  const countAfter = await prisma.event.count({
    where: { ownerId }
  });

  assert.equal(countAfter, countBefore + 1);
});
test("concurrent conversion creates only one event", async () => {
  const draft = await createEventDraft(ownerId, {
    title: "Concurrent Conversion Event",
    type: "WEDDING",
    startDate: `${new Date().getUTCFullYear() + 1}-12-23T15:00:00+02:00`,
    timeZone: "Africa/Cairo"
  });

  const countBefore = await prisma.event.count({
    where: { ownerId }
  });

  const events = await Promise.all([
    completeEventDraft(draft.id, ownerId),
    completeEventDraft(draft.id, ownerId),
    completeEventDraft(draft.id, ownerId)
  ]);

  assert.ok(
    events.every((event) => event.id === events[0].id)
  );

  const countAfter = await prisma.event.count({
    where: { ownerId }
  });

  assert.equal(countAfter, countBefore + 1);

  const savedDraft = await getEventDraftById(
    draft.id,
    ownerId
  );

  assert.ok(savedDraft?.completedAt);
  assert.equal(savedDraft.completedEventId, events[0].id);
});

test("prevents repeated conversion after event deletion", async () => {
  const draft = await createEventDraft(ownerId, {
    title: "Deleted Completed Event",
    type: "BIRTHDAY",
    startDate: `${new Date().getUTCFullYear() + 1}-12-24T15:00:00+02:00`,
    timeZone: "Africa/Cairo"
  });

  const event = await completeEventDraft(draft.id, ownerId);

  const completedDraft = await getEventDraftById(
    draft.id,
    ownerId
  );

  assert.ok(completedDraft?.completedAt);

  await deleteEvent(event.id, ownerId);

  const savedDraft = await getEventDraftById(
    draft.id,
    ownerId
  );

  assert.ok(savedDraft);
  assert.equal(savedDraft.completedEventId, null);
  assert.deepEqual(
    savedDraft.completedAt,
    completedDraft.completedAt
  );

  const countBefore = await prisma.event.count({
    where: { ownerId }
  });

  await assert.rejects(
    () => completeEventDraft(draft.id, ownerId),
    /This draft has already been completed/
  );

  const countAfter = await prisma.event.count({
    where: { ownerId }
  });

  assert.equal(countAfter, countBefore);
});
