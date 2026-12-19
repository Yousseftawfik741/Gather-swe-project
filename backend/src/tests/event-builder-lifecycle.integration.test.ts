import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { prisma } from "../config/database";
import {
  createEvent,
  updateEvent,
  deleteEvent,
  EventLifecycleError
} from "../services/event.service";
import {
  createEventDraft,
  completeEventDraft,
  deleteEventDraft,
  EventDraftServiceError
} from "../services/event-draft.service";

test("Event Builder lifecycle in isolated database", async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/gather_event_builder_test");

  const ownerId = randomUUID();
  const otherId = randomUUID();
  const providerUserId = randomUUID();
  const providerId = randomUUID();
  const venueId = randomUUID();

  const eventInput = {
    title: "Event Builder integration",
    type: "WEDDING" as const,
    startDate: "2032-06-15T16:00:00.000Z",
    endDate: "2032-06-15T20:00:00.000Z",
    timeZone: "Africa/Cairo"
  };

  try {
    await prisma.user.createMany({
      data: [
        { id: ownerId, firstName: "Test", lastName: "Owner", email: ownerId + "@example.test", passwordHash: "TEST_ONLY_INVALID_HASH" },
        { id: otherId, firstName: "Test", lastName: "Other", email: otherId + "@example.test", passwordHash: "TEST_ONLY_INVALID_HASH" },
        { id: providerUserId, firstName: "Test", lastName: "Provider", email: providerUserId + "@example.test", passwordHash: "TEST_ONLY_INVALID_HASH", role: "PROVIDER" }
      ]
    });

    await prisma.provider.create({
      data: { id: providerId, userId: providerUserId, businessName: "Lifecycle Test Provider", status: "APPROVED" }
    });

    await prisma.venue.create({
      data: {
        id: venueId, providerId, name: "Lifecycle Test Venue",
        description: "Isolated test fixture", type: "WEDDING_HALL",
        supportedEventTypes: ["WEDDING"], address: "Test Address",
        city: "Cairo", capacity: 100, price: "5000.00", currency: "EGP"
      }
    });

    const draft = await createEventDraft(ownerId, {
      ...eventInput,
      plannedBudget: 12000.25,
      externalVenueName: "External Test Venue"
    });

    const selected = await prisma.eventSelection.create({
      data: {
        eventDraftId: draft.id, originDraftId: draft.id,
        venueId, estimatedPrice: "5000.00", currency: "EGP",
        status: "SELECTED"
      }
    });
    const removed = await prisma.eventSelection.create({
      data: {
        eventDraftId: draft.id, originDraftId: draft.id,
        venueId, estimatedPrice: "5000.00", currency: "EGP",
        status: "REMOVED"
      }
    });

    await t.test("rejects unauthorized completion and deletion", async () => {
      await assert.rejects(() => completeEventDraft(draft.id, otherId),
        (e: unknown) => e instanceof EventDraftServiceError && e.statusCode === 404);
      assert.equal(await deleteEventDraft(draft.id, otherId), false);
    });

    await t.test("rejects deleting an incomplete draft with selection history", async () => {
      await assert.rejects(() => deleteEventDraft(draft.id, ownerId),
        (e: unknown) => e instanceof EventDraftServiceError && e.statusCode === 409);
      assert.equal(await prisma.eventSelection.count({ where: { eventDraftId: draft.id } }), 2);
    });

    const event = await completeEventDraft(draft.id, ownerId);

    await t.test("transfers budget, currency, venue information and all selection history without bookings", async () => {
      assert.ok(event.plannedBudget?.equals("12000.25"));
      assert.equal(event.currency, "EGP");
      assert.equal(event.externalVenueName, "External Test Venue");
      const history = await prisma.eventSelection.findMany({ where: { eventId: event.id } });
      assert.equal(history.length, 2);
      for (const selection of history) {
        assert.equal(selection.originDraftId, draft.id);
        assert.equal(selection.eventDraftId, null);
        assert.equal(selection.bookingId, null);
        assert.equal(selection.scheduledAt, null);
      }
      assert.equal(history.find(s => s.id === selected.id)?.status, "SELECTED");
      assert.equal(history.find(s => s.id === removed.id)?.status, "REMOVED");
      assert.equal(await prisma.booking.count({ where: { eventId: event.id } }), 0);
    });

    await t.test("repeated completion returns the same event and does not duplicate selections", async () => {
      const again = await completeEventDraft(draft.id, ownerId);
      assert.equal(again.id, event.id);
      assert.equal(await prisma.eventSelection.count({ where: { eventId: event.id } }), 2);
    });

    await t.test("protects completed draft and event selection history from deletion", async () => {
      await assert.rejects(() => deleteEventDraft(draft.id, ownerId),
        (e: unknown) => e instanceof EventDraftServiceError && e.statusCode === 409);
      await assert.rejects(() => deleteEvent(event.id, ownerId), { code: "P2025" });
      assert.equal(await prisma.eventSelection.count({ where: { eventId: event.id } }), 2);
    });

    await t.test("blocks date and type changes with an active booking but permits a title edit", async () => {
      await prisma.booking.create({
        data: {
          eventId: event.id, venueId, status: "PENDING",
          totalPrice: "5000.00", currency: "EGP",
          scheduledAt: new Date(eventInput.startDate)
        }
      });
      await assert.rejects(() => updateEvent(event.id, ownerId, {
        ...eventInput, startDate: "2032-06-15T17:00:00.000Z"
      }), (e: unknown) => e instanceof EventLifecycleError && e.statusCode === 409);
      await assert.rejects(() => updateEvent(event.id, ownerId, {
        ...eventInput, type: "BIRTHDAY"
      }), (e: unknown) => e instanceof EventLifecycleError && e.statusCode === 409);
      const edited = await updateEvent(event.id, ownerId, { ...eventInput, title: "Updated title" });
      assert.equal(edited.title, "Updated title");
      assert.equal(edited.startDate.toISOString(), eventInput.startDate);
    });

    await t.test("preserves deletion of events and drafts without history", async () => {
      const emptyDraft = await createEventDraft(ownerId, {});
      assert.equal(await deleteEventDraft(emptyDraft.id, ownerId), true);
      const cleanEvent = await createEvent(ownerId, eventInput);
      assert.equal((await deleteEvent(cleanEvent.id, ownerId)).id, cleanEvent.id);
    });
  } finally {
    const ownedEvents = await prisma.event.findMany({
      where: { ownerId }, select: { id: true }
    });
    const ownedDrafts = await prisma.eventDraft.findMany({
      where: { ownerId }, select: { id: true }
    });
    const eventIds = ownedEvents.map(e => e.id);
    const draftIds = ownedDrafts.map(d => d.id);
    await prisma.eventSelection.deleteMany({
      where: { OR: [
        { eventId: { in: eventIds } },
        { eventDraftId: { in: draftIds } },
        { originDraftId: { in: draftIds } }
      ] }
    });
    await prisma.booking.deleteMany({ where: { eventId: { in: eventIds } } });
    await prisma.eventDraft.deleteMany({ where: { id: { in: draftIds } } });
    await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
    await prisma.venue.deleteMany({ where: { id: venueId } });
    await prisma.provider.deleteMany({ where: { id: providerId } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, otherId, providerUserId] } } });
    await prisma.$disconnect();
  }
});
