import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { prisma } from "../config/database";
import { createEvent } from "../services/event.service";
import { createEventDraft } from "../services/event-draft.service";
import {
  createEventSelection,
  updateEventSelection,
  removeEventSelection,
  getEventSelections
} from "../services/event-selection.service";
import { getEventSelectionReview } from "../services/event-selection-review.service";
import { submitEventSelections } from "../services/event-selection-submission.service";
import { rebookEventSelection } from "../services/event-selection-rebooking.service";

function conflict(error: unknown) {
  return typeof error === "object" && error !== null &&
    "statusCode" in error && error.statusCode === 409;
}

test("Event Builder selection and atomic booking", async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/gather_event_builder_test");

  const ownerId = randomUUID();
  const otherId = randomUUID();
  const providerUserId = randomUUID();
  const providerId = randomUUID();
  const venueId = randomUUID();
  const serviceId = randomUUID();
  const packageA = randomUUID();
  const packageB = randomUUID();
  const venuePackageId = randomUUID();
  const start = "2032-07-15T10:00:00.000Z";
  const end = "2032-07-15T14:00:00.000Z";
  const later = "2032-07-16T10:00:00.000Z";
  const eventInput = {
    title: "Selection integration",
    type: "WEDDING" as const,
    startDate: start,
    endDate: end,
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
      data: { id: providerId, userId: providerUserId, businessName: "Selection Test Provider", status: "APPROVED" }
    });

    await prisma.venue.create({
      data: {
        id: venueId, providerId, name: "Selection Test Venue", description: "Test fixture",
        type: "WEDDING_HALL", supportedEventTypes: ["WEDDING"], address: "Test Address",
        city: "Cairo", capacity: 100, price: "5000", currency: "EGP"
      }
    });

    await prisma.service.create({
      data: {
        id: serviceId, providerId, name: "Selection Test Photography", description: "Test fixture",
        category: "PHOTOGRAPHY", supportedEventTypes: ["WEDDING"], price: "1000", currency: "EGP"
      }
    });

    await prisma.servicePackage.createMany({
      data: [
        { id: packageA, serviceId, name: "Package A", price: "1000", currency: "EGP", durationMinutes: 60 },
        { id: packageB, serviceId, name: "Package B", price: "1200", currency: "EGP", durationMinutes: 60 }
      ]
    });

    await prisma.serviceAvailability.createMany({
      data: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        serviceId, dayOfWeek, startMinute: 0, endMinute: 1440
      }))
    });
    await prisma.venueAvailability.createMany({
      data: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        venueId, dayOfWeek, startMinute: 0, endMinute: 1440
      }))
    });

    await prisma.venuePackage.create({
      data: {
        id: venuePackageId, venueId, name: "Venue plus photography",
        price: "6000", currency: "EGP",
        services: { create: [{ servicePackageId: packageA }] }
      }
    });

    const draft = await createEventDraft(ownerId, {});
    await t.test("supports unscheduled draft selections, server prices and estimates", async () => {
      const selected = await createEventSelection("draft", draft.id, ownerId, { servicePackageId: packageA });
      assert.equal(selected.scheduledAt, null);
      assert.ok(selected.estimatedPrice.equals("1000"));
      assert.equal(selected.originDraftId, draft.id);
      const stored = await prisma.eventDraft.findUniqueOrThrow({ where: { id: draft.id } });
      assert.ok(stored.estimatedCost?.equals("1000"));
      assert.equal((await getEventSelectionReview("draft", draft.id, ownerId)).canSubmit, false);
      await assert.rejects(() => createEventSelection("draft", draft.id, ownerId, { servicePackageId: packageA }), conflict);
      await removeEventSelection("draft", draft.id, selected.id, ownerId);
      const cleared = await prisma.eventDraft.findUniqueOrThrow({ where: { id: draft.id } });
      assert.ok(cleared.estimatedCost?.equals(0));
    });

    const event = await createEvent(ownerId, eventInput);
    await t.test("protects selection ownership", async () => {
      await assert.rejects(() => getEventSelections("event", event.id, otherId),
        (e: unknown) => typeof e === "object" && e !== null && "statusCode" in e && e.statusCode === 404);
    });

    const first = await createEventSelection("event", event.id, ownerId, { servicePackageId: packageA });
    await t.test("rejects submission of an unscheduled selection", async () => {
      const review = await getEventSelectionReview("event", event.id, ownerId, [first.id]);
      assert.equal(review.canSubmit, false);
      await assert.rejects(() => submitEventSelections(event.id, ownerId, {
        selectionIds: [first.id], reviewFingerprint: review.reviewFingerprint
      }), conflict);
    });

    await updateEventSelection("event", event.id, first.id, ownerId, { scheduledAt: start });

    await t.test("detects stale price fingerprints without creating bookings", async () => {
      const review = await getEventSelectionReview("event", event.id, ownerId, [first.id]);
      await prisma.servicePackage.update({ where: { id: packageA }, data: { price: "1100" } });
      await assert.rejects(() => submitEventSelections(event.id, ownerId, {
        selectionIds: [first.id], reviewFingerprint: review.reviewFingerprint
      }), conflict);
      assert.equal(await prisma.booking.count({ where: { eventId: event.id } }), 0);
      const fresh = await getEventSelectionReview("event", event.id, ownerId, [first.id]);
      assert.equal(fresh.hasPriceChanges, true);
      assert.equal(fresh.currentTotal, "1100.00");
    });

    const second = await createEventSelection("event", event.id, ownerId, {
      servicePackageId: packageB, scheduledAt: start
    });

    await t.test("rolls back all bookings, selection changes and notifications on overlap", async () => {
      const ids = [first.id, second.id];
      const review = await getEventSelectionReview("event", event.id, ownerId, ids);
      assert.equal(review.canSubmit, true);
      const before = await prisma.notification.count({ where: { userId: providerUserId } });
      await assert.rejects(() => submitEventSelections(event.id, ownerId, {
        selectionIds: ids, reviewFingerprint: review.reviewFingerprint
      }), conflict);
      assert.equal(await prisma.booking.count({ where: { eventId: event.id } }), 0);
      const unchanged = await prisma.eventSelection.findMany({ where: { id: { in: ids } } });
      assert.ok(unchanged.every(s => s.status === "SELECTED" && s.bookingId === null));
      assert.equal(await prisma.notification.count({ where: { userId: providerUserId } }), before);
    });

    await removeEventSelection("event", event.id, second.id, ownerId);
    const review = await getEventSelectionReview("event", event.id, ownerId, [first.id]);
    const request = { selectionIds: [first.id], reviewFingerprint: review.reviewFingerprint };
    const result = await submitEventSelections(event.id, ownerId, request);
    const booking = result.bookings[0];

    await t.test("creates one booking at the confirmed live price and replays safely", async () => {
      assert.equal(result.replayed, false);
      assert.ok(booking.totalPrice.equals("1100"));
      assert.equal(booking.status, "PENDING");
      const replay = await submitEventSelections(event.id, ownerId, request);
      assert.equal(replay.replayed, true);
      assert.equal(replay.bookings[0].id, booking.id);
      assert.equal(await prisma.booking.count({ where: { eventId: event.id } }), 1);
      await assert.rejects(() => removeEventSelection("event", event.id, first.id, ownerId), conflict);
      await assert.rejects(() => rebookEventSelection(event.id, first.id, ownerId, { scheduledAt: later }), conflict);
    });

    await t.test("requires explicit rebooking of cancelled selections and preserves predecessor", async () => {
      await prisma.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED" } });
      await assert.rejects(() => createEventSelection("event", event.id, ownerId, {
        servicePackageId: packageA, scheduledAt: later
      }), conflict);
      const replacement = await rebookEventSelection(event.id, first.id, ownerId, { scheduledAt: later });
      assert.equal(replacement.rebookedFromSelectionId, first.id);
      const original = await prisma.eventSelection.findUniqueOrThrow({ where: { id: first.id } });
      assert.equal(original.status, "SUBMITTED");
      assert.ok(original.supersededAt);
      assert.equal(original.bookingId, booking.id);
      const repeated = await rebookEventSelection(event.id, first.id, ownerId, { scheduledAt: later });
      assert.equal(repeated.id, replacement.id);
    });

    await t.test("books a venue package and preserves immutable included-service snapshots", async () => {
      const packageEvent = await createEvent(ownerId, eventInput);
      const selection = await createEventSelection("event", packageEvent.id, ownerId, {
        venuePackageId, scheduledAt: start
      });
      const quote = await getEventSelectionReview("event", packageEvent.id, ownerId, [selection.id]);
      assert.equal(quote.canSubmit, true);
      const submission = await submitEventSelections(packageEvent.id, ownerId, {
        selectionIds: [selection.id], reviewFingerprint: quote.reviewFingerprint
      });
      const booked = submission.bookings[0];
      assert.equal(booked.venueId, venueId);
      assert.equal(booked.venuePackageId, venuePackageId);
      assert.ok(booked.totalPrice.equals("6000"));
      assert.equal(booked.includedServices.length, 1);
      const snapshot = booked.includedServices[0];
      assert.equal(snapshot.servicePackageId, packageA);
      assert.equal(snapshot.startAt.toISOString(), start);
      assert.equal(snapshot.endAt.getTime() - snapshot.startAt.getTime(), 60 * 60 * 1000);
      await prisma.servicePackage.update({
        where: { id: packageA }, data: { name: "Updated Package A", durationMinutes: 90 }
      });
      const kept = await prisma.bookingIncludedService.findUniqueOrThrow({ where: { id: snapshot.id } });
      assert.equal(kept.servicePackageName, "Package A");
      assert.equal(kept.endAt.toISOString(), snapshot.endAt.toISOString());
    });
  } finally {
    const events = await prisma.event.findMany({ where: { ownerId }, select: { id: true } });
    const drafts = await prisma.eventDraft.findMany({ where: { ownerId }, select: { id: true } });
    const eventIds = events.map(e => e.id);
    const draftIds = drafts.map(d => d.id);
    await prisma.eventSelection.deleteMany({ where: { eventId: { in: eventIds }, rebookedFromSelectionId: { not: null } } });
    await prisma.eventSelection.deleteMany({ where: { OR: [
      { eventId: { in: eventIds } }, { eventDraftId: { in: draftIds } }, { originDraftId: { in: draftIds } }
    ] } });
    await prisma.notification.deleteMany({ where: { userId: { in: [ownerId, otherId, providerUserId] } } });
    await prisma.bookingIncludedService.deleteMany({ where: { booking: { eventId: { in: eventIds } } } });
    await prisma.booking.deleteMany({ where: { eventId: { in: eventIds } } });
    await prisma.eventDraft.deleteMany({ where: { id: { in: draftIds } } });
    await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
    await prisma.venuePackageService.deleteMany({ where: { venuePackageId } });
    await prisma.venuePackage.deleteMany({ where: { id: venuePackageId } });
    await prisma.serviceAvailability.deleteMany({ where: { serviceId } });
    await prisma.venueAvailability.deleteMany({ where: { venueId } });
    await prisma.servicePackage.deleteMany({ where: { id: { in: [packageA, packageB] } } });
    await prisma.service.deleteMany({ where: { id: serviceId } });
    await prisma.venue.deleteMany({ where: { id: venueId } });
    await prisma.provider.deleteMany({ where: { id: providerId } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, otherId, providerUserId] } } });
    await prisma.$disconnect();
  }
});
