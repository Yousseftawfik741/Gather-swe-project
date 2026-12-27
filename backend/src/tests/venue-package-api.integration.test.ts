import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import app from "../app";
import { prisma } from "../config/database";
import { ACCESS_TOKEN_COOKIE } from "../config/auth";
import { generateAccessToken } from "../utils/token";

test("Venue Package HTTP API", async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/gather_event_builder_test");

  process.env.JWT_SECRET = "GatherVenuePackageApiTestSecret123456789!";
  const ownerId = randomUUID();
  const otherUserId = randomUUID();
  const customerId = randomUUID();
  const providerId = randomUUID();
  const otherProviderId = randomUUID();
  const venueId = randomUUID();
  const otherVenueId = randomUUID();
  const serviceA = randomUUID();
  const serviceB = randomUUID();
  const foreignService = randomUUID();
  const packageA = randomUUID();
  const packageA2 = randomUUID();
  const packageB = randomUUID();
  const foreignPackage = randomUUID();
  const usdPackage = randomUUID();
  const userIds = [ownerId, otherUserId, customerId];
  const venueIds = [venueId, otherVenueId];
  const serviceIds = [serviceA, serviceB, foreignService];
  const servicePackageIds = [packageA, packageA2, packageB, foreignPackage, usdPackage];
  const cookie = (id: string) => ACCESS_TOKEN_COOKIE + "=" + generateAccessToken(id);
  const ownerCookie = cookie(ownerId);
  const foreignCookie = cookie(otherUserId);
  const customerCookie = cookie(customerId);
  let server: ReturnType<typeof app.listen> | undefined;

  try {
    await prisma.user.createMany({
      data: [
        { id: ownerId, firstName: "Test", lastName: "Provider", email: ownerId + "@example.test", passwordHash: "TEST_ONLY_INVALID_HASH", role: "PROVIDER" },
        { id: otherUserId, firstName: "Test", lastName: "Other", email: otherUserId + "@example.test", passwordHash: "TEST_ONLY_INVALID_HASH", role: "PROVIDER" },
        { id: customerId, firstName: "Test", lastName: "Customer", email: customerId + "@example.test", passwordHash: "TEST_ONLY_INVALID_HASH" }
      ]
    });
    await prisma.provider.createMany({
      data: [
        { id: providerId, userId: ownerId, businessName: "Package Test Provider", status: "APPROVED" },
        { id: otherProviderId, userId: otherUserId, businessName: "Other Test Provider", status: "APPROVED" }
      ]
    });
    await prisma.venue.createMany({
      data: [
        { id: venueId, providerId, name: "Package Test Venue", description: "Fixture", type: "WEDDING_HALL", supportedEventTypes: ["WEDDING"], address: "Test", city: "Cairo", capacity: 100, price: "5000", currency: "EGP" },
        { id: otherVenueId, providerId: otherProviderId, name: "Other Test Venue", description: "Fixture", type: "WEDDING_HALL", supportedEventTypes: ["WEDDING"], address: "Test", city: "Cairo", capacity: 100, price: "4000", currency: "EGP" }
      ]
    });
    await prisma.service.createMany({
      data: [
        { id: serviceA, providerId, name: "Photography", description: "Fixture", category: "PHOTOGRAPHY", supportedEventTypes: ["WEDDING"], price: "1000", currency: "EGP" },
        { id: serviceB, providerId, name: "Decor", description: "Fixture", category: "DECORATION", supportedEventTypes: ["WEDDING"], price: "1000", currency: "EGP" },
        { id: foreignService, providerId: otherProviderId, name: "Foreign service", description: "Fixture", category: "PHOTOGRAPHY", supportedEventTypes: ["WEDDING"], price: "1000", currency: "EGP" }
      ]
    });
    await prisma.servicePackage.createMany({
      data: [
        { id: packageA, serviceId: serviceA, name: "Original photo package", price: "1000", currency: "EGP", durationMinutes: 60 },
        { id: packageA2, serviceId: serviceA, name: "Other photo package", price: "1500", currency: "EGP", durationMinutes: 90 },
        { id: packageB, serviceId: serviceB, name: "Decor package", price: "1000", currency: "EGP", durationMinutes: 60 },
        { id: foreignPackage, serviceId: foreignService, name: "Foreign package", price: "1000", currency: "EGP", durationMinutes: 60 },
        { id: usdPackage, serviceId: serviceB, name: "USD package", price: "100", currency: "USD", durationMinutes: 60 }
      ]
    });
    await prisma.serviceAvailability.createMany({
      data: Array.from({ length: 7 }, (_, dayOfWeek) => ({ serviceId: serviceA, dayOfWeek, startMinute: 0, endMinute: 1440 }))
    });
    await prisma.venueAvailability.createMany({
      data: Array.from({ length: 7 }, (_, dayOfWeek) => ({ venueId, dayOfWeek, startMinute: 0, endMinute: 1440 }))
    });

    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const base = "http://127.0.0.1:" + address.port + "/api";
    const packagesPath = "/venues/" + venueId + "/packages";
    const input = { name: "Wedding package", price: "6500.25", servicePackageIds: [packageA] };

    async function call(method: string, path: string, body?: unknown, auth: string | null = ownerCookie) {
      const headers: Record<string, string> = {};
      if (auth) headers.Cookie = auth;
      if (body !== undefined) headers["Content-Type"] = "application/json";
      const response = await fetch(base + path, {
        method, headers, ...(body !== undefined ? { body: JSON.stringify(body) } : {})
      });
      const data = await response.json() as { success: boolean; message: string; data: any };
      return { status: response.status, body: data };
    }

    await t.test("protects provider writes and keeps public listing available", async () => {
      assert.equal((await call("GET", packagesPath, undefined, null)).status, 200);
      assert.equal((await call("POST", packagesPath, input, null)).status, 401);
      assert.equal((await call("POST", packagesPath, input, customerCookie)).status, 403);
      assert.equal((await call("POST", packagesPath, input, foreignCookie)).status, 404);
      await prisma.provider.update({ where: { id: providerId }, data: { status: "PENDING" } });
      try {
        assert.equal((await call("POST", packagesPath, input)).status, 403);
        assert.equal((await call("GET", packagesPath, undefined, null)).status, 404);
      } finally {
        await prisma.provider.update({ where: { id: providerId }, data: { status: "APPROVED" } });
      }
    });

    await t.test("validates price precision, request fields and inclusion IDs", async () => {
      for (const price of ["-1", "1.001", "10000000000", "1e3", 2]) {
        assert.equal((await call("POST", packagesPath, { ...input, price })).status, 400);
      }
      assert.equal((await call("POST", packagesPath, { ...input, currency: "USD" })).status, 400);
      assert.equal((await call("POST", packagesPath, { ...input, servicePackageIds: [packageA, packageA] })).status, 400);
      assert.equal((await call("POST", packagesPath, { ...input, name: "   " })).status, 400);
      assert.equal((await call("GET", "/venues/invalid/packages", undefined, null)).status, 400);
    });

    await t.test("rejects foreign, inactive, mismatched-currency and duplicate-service inclusions", async () => {
      for (const ids of [[foreignPackage], [usdPackage], [packageA, packageA2], [randomUUID()]]) {
        assert.equal((await call("POST", packagesPath, { ...input, servicePackageIds: ids })).status, 409);
      }
      await prisma.servicePackage.update({ where: { id: packageA }, data: { isActive: false } });
      try {
        assert.equal((await call("POST", packagesPath, input)).status, 409);
      } finally {
        await prisma.servicePackage.update({ where: { id: packageA }, data: { isActive: true } });
      }
      assert.equal(await prisma.venuePackage.count({ where: { venueId } }), 0);
    });

    const created = await call("POST", packagesPath, input);
    assert.equal(created.status, 201);
    const id: string = created.body.data.id;
    const packagePath = packagesPath + "/" + id;

    await t.test("creates packages with authoritative currency and exact decimal prices", async () => {
      assert.equal(created.body.data.currency, "EGP");
      assert.equal(created.body.data.price, "6500.25");
      assert.equal(created.body.data.services[0].servicePackageId, packageA);
      assert.equal(created.body.data.approvalStatus, "PENDING");
      assert.equal((await call("GET", packagesPath, undefined, null)).body.data.length, 0);
      await prisma.venuePackage.update({ where: { id }, data: { approvalStatus: "APPROVED", isModerationActive: true } });
      const list = await call("GET", packagesPath, undefined, null);
      assert.equal(list.status, 200);
      assert.equal(list.body.data.length, 1);
      assert.equal(list.body.data[0].id, id);
      assert.equal((await call("PATCH", packagePath, { price: "1" }, foreignCookie)).status, 404);
      assert.equal((await call("PATCH", "/venues/" + otherVenueId + "/packages/" + id, { price: "1" }, foreignCookie)).status, 404);
    });

    await t.test("package membership and price changes preserve submitted booking history", async () => {
      const event = await call("POST", "/events", {
        title: "Package history test", type: "WEDDING",
        startDate: "2032-07-15T10:00:00.000Z",
        endDate: "2032-07-15T14:00:00.000Z", timeZone: "Africa/Cairo"
      }, customerCookie);
      assert.equal(event.status, 201);
      const eventPath = "/events/" + event.body.data.id;
      const selection = await call("POST", eventPath + "/selections", {
        venuePackageId: id, scheduledAt: "2032-07-15T10:00:00.000Z"
      }, customerCookie);
      assert.equal(selection.status, 201);
      const review = await call("GET", eventPath + "/review", undefined, customerCookie);
      assert.equal(review.body.data.canSubmit, true);
      const submitted = await call("POST", eventPath + "/selections/submit", {
        selectionIds: [selection.body.data.id], reviewFingerprint: review.body.data.reviewFingerprint
      }, customerCookie);
      assert.equal(submitted.status, 201);
      const bookingId = submitted.body.data.bookings[0].id;
      const before = await prisma.bookingIncludedService.findFirstOrThrow({ where: { bookingId } });
      assert.equal(before.servicePackageId, packageA);
      assert.equal((await call("PATCH", packagePath, { servicePackageIds: [foreignPackage] })).status, 409);
      const updated = await call("PATCH", packagePath, {
        name: "Updated offering", price: "7000.00", servicePackageIds: [packageB]
      });
      assert.equal(updated.status, 200);
      assert.equal(updated.body.data.price, "7000.00");
      assert.equal(updated.body.data.services.length, 1);
      assert.equal(updated.body.data.services[0].servicePackageId, packageB);
      const after = await prisma.bookingIncludedService.findUniqueOrThrow({ where: { id: before.id } });
      assert.equal(after.servicePackageId, packageA);
      assert.equal(after.servicePackageName, before.servicePackageName);
      assert.equal(after.startAt.toISOString(), before.startAt.toISOString());
      assert.equal(after.endAt.toISOString(), before.endAt.toISOString());
      const booking = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
      assert.ok(booking.totalPrice.equals("6500.25"));
      assert.equal(booking.venuePackageId, id);
    });

    await t.test("deactivates without deleting historical packages and hides unavailable listings", async () => {
      const result = await call("PATCH", packagePath, { isActive: false });
      assert.equal(result.status, 200);
      assert.equal(result.body.data.isActive, false);
      assert.equal((await call("GET", packagesPath, undefined, null)).body.data.length, 0);
      assert.equal(await prisma.venuePackage.count({ where: { id } }), 1);
      assert.equal((await call("PATCH", packagePath, { isActive: true })).status, 200);
      await prisma.servicePackage.update({ where: { id: packageB }, data: { isActive: false } });
      assert.equal((await call("GET", packagesPath, undefined, null)).body.data.length, 0);
      assert.equal((await call("PATCH", packagePath, { isActive: false })).status, 200);
      assert.equal((await call("PATCH", packagePath, { isActive: true })).status, 409);
      await prisma.servicePackage.update({ where: { id: packageB }, data: { isActive: true } });
      assert.equal((await call("PATCH", packagePath, { isActive: true })).status, 200);
    });

    await t.test("supports a venue-only package and protects inactive providers and venues", async () => {
      const venueOnly = await call("POST", packagesPath, { name: "Venue only", price: "5000", servicePackageIds: [] });
      assert.equal(venueOnly.status, 201);
      assert.equal(venueOnly.body.data.services.length, 0);
      await prisma.venue.update({ where: { id: venueId }, data: { isActive: false } });
      assert.equal((await call("GET", packagesPath, undefined, null)).status, 404);
      assert.equal((await call("POST", packagesPath, input)).status, 409);
      await prisma.venue.update({ where: { id: venueId }, data: { isActive: true } });
      await prisma.user.update({ where: { id: ownerId }, data: { isActive: false } });
      assert.equal((await call("GET", packagesPath, undefined, null)).status, 404);
      assert.equal((await call("POST", packagesPath, input)).status, 401);
    });
  } finally {
    if (server) await new Promise<void>((resolve, reject) => {
      server!.close(error => error ? reject(error) : resolve());
    });
    const events = await prisma.event.findMany({ where: { ownerId: customerId }, select: { id: true } });
    const eventIds = events.map(event => event.id);
    await prisma.eventSelection.deleteMany({ where: { eventId: { in: eventIds } } });
    await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.bookingIncludedService.deleteMany({ where: { booking: { eventId: { in: eventIds } } } });
    await prisma.booking.deleteMany({ where: { eventId: { in: eventIds } } });
    await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
    const venuePackages = await prisma.venuePackage.findMany({ where: { venueId: { in: venueIds } }, select: { id: true } });
    const venuePackageIds = venuePackages.map(pkg => pkg.id);
    await prisma.venuePackageService.deleteMany({ where: { venuePackageId: { in: venuePackageIds } } });
    await prisma.venuePackage.deleteMany({ where: { id: { in: venuePackageIds } } });
    await prisma.venueAvailability.deleteMany({ where: { venueId: { in: venueIds } } });
    await prisma.serviceAvailability.deleteMany({ where: { serviceId: { in: serviceIds } } });
    await prisma.servicePackage.deleteMany({ where: { id: { in: servicePackageIds } } });
    await prisma.service.deleteMany({ where: { id: { in: serviceIds } } });
    await prisma.venue.deleteMany({ where: { id: { in: venueIds } } });
    await prisma.provider.deleteMany({ where: { id: { in: [providerId, otherProviderId] } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  }
});
