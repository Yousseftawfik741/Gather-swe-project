import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import app from "../app";
import { prisma } from "../config/database";
import { ACCESS_TOKEN_COOKIE } from "../config/auth";
import { generateAccessToken } from "../utils/token";

test("Event Selection HTTP API", async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/gather_event_builder_test");

  process.env.JWT_SECRET = "GatherSelectionApiTestSecret123456789!";
  const ownerId = randomUUID();
  const otherId = randomUUID();
  const providerUserId = randomUUID();
  const providerId = randomUUID();
  const serviceId = randomUUID();
  const packageId = randomUUID();
  const start = "2032-07-15T10:00:00.000Z";
  const end = "2032-07-15T14:00:00.000Z";
  const ownerCookie = ACCESS_TOKEN_COOKIE + "=" + generateAccessToken(ownerId);
  const otherCookie = ACCESS_TOKEN_COOKIE + "=" + generateAccessToken(otherId);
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

    await t.test("requires authenticated ownership on both route groups", async () => {
      for (const path of [draftPath, eventPath]) {
        assert.equal((await call("GET", path + "/selections", undefined, null)).status, 401);
        assert.equal((await call("GET", path + "/selections", undefined, otherCookie)).status, 404);
        assert.equal((await call("POST", path + "/selections", { servicePackageId: packageId }, otherCookie)).status, 404);
      }
    });

    await t.test("rejects invalid IDs, resource fields, prices and repeated review IDs", async () => {
      assert.equal((await call("GET", "/events/not-a-uuid/selections")).status, 400);
      assert.equal((await call("POST", eventPath + "/selections", { servicePackageId: packageId, estimatedPrice: 1 })).status, 400);
      assert.equal((await call("POST", draftPath + "/selections", {})).status, 400);
      assert.equal((await call("GET", eventPath + "/review?selectionIds=bad")).status, 400);
      assert.equal((await call("GET", eventPath + "/review?selectionIds=" + packageId + "&selectionIds=" + packageId)).status, 400);
    });

    await t.test("creates, lists, updates and removes a draft selection", async () => {
      const created = await call("POST", draftPath + "/selections", { servicePackageId: packageId });
      assert.equal(created.status, 201);
      assert.equal(created.body.data.scheduledAt, null);
      const path = draftPath + "/selections/" + created.body.data.id;
      const updated = await call("PATCH", path, { scheduledAt: start });
      assert.equal(updated.status, 200);
      assert.equal(updated.body.data.scheduledAt, start);
      const listed = await call("GET", draftPath + "/selections");
      assert.equal(listed.status, 200);
      assert.equal(listed.headers.get("cache-control"), "no-store");
      assert.equal(listed.body.data.length, 1);
      const reviewed = await call("GET", draftPath + "/review");
      assert.equal(reviewed.status, 200);
      assert.equal(reviewed.body.data.canSubmit, false);
      const removed = await call("DELETE", path);
      assert.equal(removed.status, 200);
      assert.equal(removed.body.data.status, "REMOVED");
      assert.equal(await prisma.eventSelection.count({ where: { id: created.body.data.id } }), 1);
    });

    const created = await call("POST", eventPath + "/selections", {
      servicePackageId: packageId, scheduledAt: start
    });
    assert.equal(created.status, 201);
    const selectionId: string = created.body.data.id;
    const reviewPath = eventPath + "/review?selectionIds=" + selectionId;
    const submitPath = eventPath + "/selections/submit";

    await t.test("returns a usable review and rejects an outdated fingerprint with fresh data", async () => {
      const reviewed = await call("GET", reviewPath);
      assert.equal(reviewed.status, 200);
      assert.equal(reviewed.body.data.canSubmit, true);
      assert.match(reviewed.body.data.reviewFingerprint, /^[a-f0-9]{64}$/);
      await prisma.servicePackage.update({ where: { id: packageId }, data: { price: "1100" } });
      const rejected = await call("POST", submitPath, {
        selectionIds: [selectionId],
        reviewFingerprint: reviewed.body.data.reviewFingerprint
      });
      assert.equal(rejected.status, 409);
      assert.equal(rejected.body.data.review.currentTotal, "1100.00");
      assert.equal(await prisma.booking.count({ where: { eventId } }), 0);
    });

    const reviewed = await call("GET", reviewPath);
    const input = { selectionIds: [selectionId], reviewFingerprint: reviewed.body.data.reviewFingerprint };
    let bookingId = "";

    await t.test("submits atomically and replays without an additional booking", async () => {
      const submitted = await call("POST", submitPath, input);
      assert.equal(submitted.status, 201);
      assert.equal(submitted.body.data.replayed, false);
      bookingId = submitted.body.data.bookings[0].id;
      const replayed = await call("POST", submitPath, input);
      assert.equal(replayed.status, 200);
      assert.equal(replayed.body.data.replayed, true);
      assert.equal(replayed.body.data.bookings[0].id, bookingId);
      assert.equal(await prisma.booking.count({ where: { eventId } }), 1);
      assert.equal((await call("DELETE", eventPath + "/selections/" + selectionId)).status, 409);
    });

    await t.test("supports explicit rebooking only after cancellation", async () => {
      const path = eventPath + "/selections/" + selectionId + "/rebook";
      assert.equal((await call("POST", path, { scheduledAt: start })).status, 409);
      await prisma.booking.update({ where: { id: bookingId }, data: { status: "CANCELLED" } });
      const rebooked = await call("POST", path, { scheduledAt: start });
      assert.equal(rebooked.status, 200);
      assert.equal(rebooked.body.data.rebookedFromSelectionId, selectionId);
      const replay = await call("POST", path, { scheduledAt: start });
      assert.equal(replay.status, 200);
      assert.equal(replay.body.data.id, rebooked.body.data.id);
      assert.equal(await prisma.booking.count({ where: { eventId } }), 1);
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
    await prisma.serviceAvailability.deleteMany({ where: { serviceId } });
    await prisma.servicePackage.deleteMany({ where: { id: packageId } });
    await prisma.service.deleteMany({ where: { id: serviceId } });
    await prisma.provider.deleteMany({ where: { id: providerId } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, otherId, providerUserId] } } });
    await prisma.$disconnect();
  }
});
