import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import app from "../app";
import { prisma } from "../config/database";
import { ACCESS_TOKEN_COOKIE } from "../config/auth";
import { generateAccessToken } from "../utils/token";
import { createBooking, createBookingInTransaction, getCustomerBookingById } from "../services/booking.service";
import { getResourceAvailableIntervals } from "../services/availability.service";
import { createAvailabilityException, getProviderAvailability } from "../services/availability-management.service";

test("Marketplace moderation and Event Builder", async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/gather_event_builder_test");

  process.env.JWT_SECRET = "GatherSelectionApiTestSecret123456789!";
  const ownerId = randomUUID();
  const otherId = randomUUID();
  const providerUserId = randomUUID();
  const providerId = randomUUID();
  const serviceId = randomUUID();
  const venueId = randomUUID();
  const packageId = randomUUID();
  const start = "2032-07-15T10:00:00.000Z";
  const end = "2032-07-15T14:00:00.000Z";
  const ownerCookie = ACCESS_TOKEN_COOKIE + "=" + generateAccessToken(ownerId);
  const providerCookie = ACCESS_TOKEN_COOKIE + "=" + generateAccessToken(providerUserId);
  let server: ReturnType<typeof app.listen> | undefined;

  try {
    await prisma.user.createMany({
      data: [
        { id: ownerId, firstName: "Test", lastName: "Owner", email: ownerId + "@example.test", passwordHash: "TEST_ONLY_INVALID_HASH" },
        { id: otherId, firstName: "Test", lastName: "Other", email: otherId + "@example.test", passwordHash: "TEST_ONLY_INVALID_HASH" },
        { id: providerUserId, firstName: "Test", lastName: "Provider", email: providerUserId + "@example.test", passwordHash: "TEST_ONLY_INVALID_HASH", role: "PROVIDER" }
      ]
    });
    await prisma.provider.create({
      data: { id: providerId, userId: providerUserId, businessName: "HTTP Test Provider", status: "APPROVED" }
    });
    await prisma.venue.create({
      data: { id: venueId, providerId, name: "Moderation Venue", description: "Fixture", type: "WEDDING_HALL", supportedEventTypes: ["WEDDING"], address: "Test", city: "Cairo", capacity: 100, price: "5000", currency: "EGP" }
    });
    await prisma.venueAvailability.createMany({
      data: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        venueId, dayOfWeek, startMinute: 0, endMinute: 1440
      }))
    });
    await prisma.service.create({
      data: {
        id: serviceId, providerId, name: "HTTP Test Service", description: "Test fixture",
        category: "PHOTOGRAPHY", supportedEventTypes: ["WEDDING"], price: "1000", currency: "EGP"
      }
    });
    await prisma.servicePackage.create({
      data: { id: packageId, serviceId, name: "Test Package", price: "1000", currency: "EGP", durationMinutes: 60 }
    });
    await prisma.serviceAvailability.createMany({
      data: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        serviceId, dayOfWeek, startMinute: 0, endMinute: 1440
      }))
    });

    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const base = "http://127.0.0.1:" + address.port + "/api";

    async function call(
      method: string,
      path: string,
      body?: unknown,
      cookie: string | null = ownerCookie
    ) {
      const headers: Record<string, string> = {};
      if (cookie) headers.Cookie = cookie;
      if (body !== undefined) headers["Content-Type"] = "application/json";
      const response = await fetch(base + path, {
        method, headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {})
      });
      const data = await response.json() as {
        success: boolean;
        message: string;
        data: any;
      };
      return { status: response.status, headers: response.headers, body: data };
    }

    const draft = await call("POST", "/event-drafts", {});
    assert.equal(draft.status, 201);
    const draftPath = "/event-drafts/" + draft.body.data.id;
    const event = await call("POST", "/events", {
      title: "HTTP Selection Event", type: "WEDDING",
      startDate: start, endDate: end, timeZone: "Africa/Cairo"
    });
    assert.equal(event.status, 201);
    const eventId: string = event.body.data.id;
    const eventPath = "/events/" + eventId;

    const packagesPath = "/venues/" + venueId + "/packages";
    const packageInput = { name: "Moderation package", price: "6000.00", servicePackageIds: [packageId] };
    const createdPackage = await call("POST", packagesPath, packageInput, providerCookie);
    assert.equal(createdPackage.status, 201);
    const venuePackageId: string = createdPackage.body.data.id;
    assert.equal(createdPackage.body.data.approvalStatus, "PENDING");
    assert.equal((await call("GET", packagesPath, undefined, null)).body.data.length, 0);
    await prisma.venuePackage.update({ where: { id: venuePackageId }, data: { approvalStatus: "APPROVED", isModerationActive: true } });
    const packagePath = packagesPath + "/" + venuePackageId;
    const interval = { startAt: new Date(start), endAt: new Date(end) };
    const setVenue = (isModerationActive: boolean) => prisma.venue.update({ where: { id: venueId }, data: { isModerationActive } });
    const setService = (isModerationActive: boolean) => prisma.service.update({ where: { id: serviceId }, data: { isModerationActive } });

    await t.test("moderated venues cannot be booked, selected, advertised or publicly scheduled", async () => {
      await setVenue(false);
      try {
        assert.equal((await call("GET", packagesPath, undefined, null)).status, 404);
        assert.equal((await call("POST", packagesPath, packageInput, providerCookie)).status, 409);
        assert.equal((await call("PATCH", packagePath, { isActive: true }, providerCookie)).status, 409);
        for (const path of [draftPath, eventPath]) {
          assert.equal((await call("POST", path + "/selections", { venueId })).status, 404);
          assert.equal((await call("POST", path + "/selections", { venuePackageId })).status, 404);
        }
        await assert.rejects(createBooking(ownerId, { eventId, venueId, scheduledAt: start }), { statusCode: 404 });
        await assert.rejects(getResourceAvailableIntervals("venue", venueId, interval), { statusCode: 404 });
        await getProviderAvailability("venue", venueId, providerId);
        assert.equal((await call("PATCH", packagePath, { isActive: false }, providerCookie)).status, 200);
        assert.equal(await prisma.booking.count({ where: { eventId } }), 0);
      } finally {
        await setVenue(true);
      }
      assert.equal((await call("PATCH", packagePath, { isActive: true }, providerCookie)).status, 200);
      assert.equal((await call("GET", packagesPath, undefined, null)).body.data.length, 1);
    });

    await t.test("moderated services are blocked independently and inside venue packages", async () => {
      await setService(false);
      try {
        const list = await call("GET", packagesPath, undefined, null);
        assert.equal(list.status, 200);
        assert.equal(list.body.data.length, 0);
        assert.equal((await call("POST", packagesPath, packageInput, providerCookie)).status, 409);
        assert.equal((await call("PATCH", packagePath, { price: "6100.00" }, providerCookie)).status, 409);
        for (const path of [draftPath, eventPath]) {
          assert.equal((await call("POST", path + "/selections", { servicePackageId: packageId })).status, 404);
          assert.equal((await call("POST", path + "/selections", { venuePackageId })).status, 409);
        }
        await assert.rejects(createBooking(ownerId, { eventId, servicePackageId: packageId, scheduledAt: start }), { statusCode: 404 });
        await assert.rejects(prisma.$transaction(tx => createBookingInTransaction(ownerId, { eventId, venueId, venuePackageId, scheduledAt: start }, tx)), { statusCode: 409 });
        await assert.rejects(getResourceAvailableIntervals("service", serviceId, interval), { statusCode: 404 });
        await getProviderAvailability("service", serviceId, providerId);
        assert.equal((await call("PATCH", packagePath, { isActive: false }, providerCookie)).status, 200);
        assert.equal((await call("PATCH", packagePath, { isActive: true }, providerCookie)).status, 409);
        assert.equal(await prisma.booking.count({ where: { eventId } }), 0);
      } finally {
        await setService(true);
      }
      assert.equal((await call("PATCH", packagePath, { isActive: true }, providerCookie)).status, 200);
    });

    await t.test("moderation after review blocks submission without side effects", async () => {
      const created = await call("POST", eventPath + "/selections", { servicePackageId: packageId, scheduledAt: start });
      assert.equal(created.status, 201);
      const selectionId: string = created.body.data.id;
      const reviewPath = eventPath + "/review?selectionIds=" + selectionId;
      const submitPath = eventPath + "/selections/submit";
      const review = await call("GET", reviewPath);
      assert.equal(review.status, 200);
      assert.equal(review.body.data.canSubmit, true);
      const input = { selectionIds: [selectionId], reviewFingerprint: review.body.data.reviewFingerprint };
      const notifications = await prisma.notification.count({ where: { userId: providerUserId } });
      await setService(false);
      try {
        assert.equal((await call("GET", reviewPath)).status, 404);
        assert.equal((await call("POST", submitPath, input)).status, 404);
        assert.equal(await prisma.booking.count({ where: { eventId } }), 0);
        assert.equal(await prisma.notification.count({ where: { userId: providerUserId } }), notifications);
        const selection = await prisma.eventSelection.findUniqueOrThrow({ where: { id: selectionId } });
        assert.equal(selection.status, "SELECTED");
        assert.equal(selection.bookingId, null);
      } finally {
        await setService(true);
      }

      const restoredReview = await call("GET", reviewPath);
      assert.equal(restoredReview.status, 200);
      const restoredInput = { selectionIds: [selectionId], reviewFingerprint: restoredReview.body.data.reviewFingerprint };
      const submitted = await call("POST", submitPath, restoredInput);
      assert.equal(submitted.status, 201);
      const bookingId: string = submitted.body.data.bookings[0].id;
      assert.equal((await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } })).serviceDurationMinutes, 60);
      await setService(false);
      try {
        const replay = await call("POST", submitPath, restoredInput);
        assert.equal(replay.status, 200);
        assert.equal(replay.body.data.replayed, true);
        assert.equal(replay.body.data.bookings[0].id, bookingId);
        assert.ok(await getCustomerBookingById(bookingId, ownerId));
        assert.equal(await prisma.booking.count({ where: { eventId } }), 1);
        await prisma.booking.update({ where: { id: bookingId }, data: { status: "CANCELLED" } });
        assert.equal((await call("POST", eventPath + "/selections/" + selectionId + "/rebook", { scheduledAt: start })).status, 404);
      } finally {
        await setService(true);
      }
    });
    await t.test("moderated venue packages retain historical included-service snapshots", async () => {
      const created = await call("POST", eventPath + "/selections", { venuePackageId, scheduledAt: start });
      assert.equal(created.status, 201);
      const selectionId: string = created.body.data.id;
      const reviewPath = eventPath + "/review?selectionIds=" + selectionId;
      const submitPath = eventPath + "/selections/submit";
      const review = await call("GET", reviewPath);
      assert.equal(review.status, 200);
      assert.equal(review.body.data.canSubmit, true);
      const input = { selectionIds: [selectionId], reviewFingerprint: review.body.data.reviewFingerprint };
      await setService(false);
      try {
        assert.equal((await call("POST", submitPath, input)).status, 409);
        assert.equal(await prisma.booking.count({ where: { eventId, venuePackageId } }), 0);
      } finally {
        await setService(true);
      }
      const updatedReview = await call("GET", reviewPath);
      assert.equal(updatedReview.status, 200);
      const confirmedInput = { selectionIds: [selectionId], reviewFingerprint: updatedReview.body.data.reviewFingerprint };
      const submitted = await call("POST", submitPath, confirmedInput);
      assert.equal(submitted.status, 201);
      const bookingId: string = submitted.body.data.bookings[0].id;
      const snapshot = await prisma.bookingIncludedService.findFirstOrThrow({ where: { bookingId } });
      assert.equal((await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } })).serviceDurationMinutes, null);
      await setService(false);
      await setVenue(false);
      try {
        const replay = await call("POST", submitPath, confirmedInput);
        assert.equal(replay.status, 200);
        assert.equal(replay.body.data.bookings[0].id, bookingId);
        assert.ok(await getCustomerBookingById(bookingId, ownerId));
        assert.deepEqual(await prisma.bookingIncludedService.findUniqueOrThrow({ where: { id: snapshot.id } }), snapshot);
        assert.equal(await prisma.booking.count({ where: { eventId, venuePackageId } }), 1);
      } finally {
        await setService(true);
        await setVenue(true);
      }
    });
    await t.test("direct service duration snapshots protect direct and package conflicts and provider schedule edits", async () => {
      const directStart = "2032-07-16T10:00:00.000Z";
      const overlapStart = "2032-07-16T10:20:00.000Z";
      const overlapEnd = "2032-07-16T10:40:00.000Z";
      const eventEnd = "2032-07-16T14:00:00.000Z";
      const first = await prisma.event.create({
        data: { ownerId, title: "Duration Snapshot Test", type: "WEDDING", startDate: new Date(directStart), endDate: new Date(eventEnd), timeZone: "Africa/Cairo", currency: "EGP" }
      });
      const second = await prisma.event.create({
        data: { ownerId, title: "Duration Conflict Test", type: "WEDDING", startDate: new Date(overlapStart), endDate: new Date(eventEnd), timeZone: "Africa/Cairo", currency: "EGP" }
      });
      const booking = await createBooking(ownerId, { eventId: first.id, servicePackageId: packageId, scheduledAt: directStart });
      assert.equal(booking.serviceDurationMinutes, 60);
      await prisma.servicePackage.update({ where: { id: packageId }, data: { durationMinutes: 15 } });
      try {
        const persisted = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
        assert.equal(persisted.serviceDurationMinutes, 60);
        const unavailable = await getResourceAvailableIntervals("service", serviceId, {
          startAt: new Date(overlapStart), endAt: new Date(overlapEnd)
        });
        assert.equal(unavailable.intervals.length, 0);
        await assert.rejects(createBooking(ownerId, {
          eventId: second.id, servicePackageId: packageId, scheduledAt: overlapStart
        }), { statusCode: 409 });
        await assert.rejects(prisma.$transaction(tx => createBookingInTransaction(ownerId, {
          eventId: second.id, venueId, venuePackageId, scheduledAt: overlapStart
        }, tx)), { statusCode: 409 });
        await assert.rejects(createAvailabilityException("service", serviceId, providerId, {
          startAt: overlapStart, endAt: overlapEnd, isAvailable: false
        }), { statusCode: 409 });
        assert.equal(await prisma.booking.count({ where: { eventId: second.id } }), 0);
      } finally {
        await prisma.servicePackage.update({ where: { id: packageId }, data: { durationMinutes: 60 } });
      }
    });
  } finally {
    if (server) await new Promise<void>((resolve, reject) => {
      server!.close((error) => error ? reject(error) : resolve());
    });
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
    await prisma.venuePackageService.deleteMany({ where: { venuePackage: { venueId } } });
    await prisma.venuePackage.deleteMany({ where: { venueId } });
    await prisma.venueAvailability.deleteMany({ where: { venueId } });
    await prisma.venue.deleteMany({ where: { id: venueId } });
    await prisma.serviceAvailabilityException.deleteMany({ where: { serviceId } });
    await prisma.serviceAvailability.deleteMany({ where: { serviceId } });
    await prisma.servicePackage.deleteMany({ where: { id: packageId } });
    await prisma.service.deleteMany({ where: { id: serviceId } });
    await prisma.provider.deleteMany({ where: { id: providerId } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, otherId, providerUserId] } } });
    await prisma.$disconnect();
  }
});
