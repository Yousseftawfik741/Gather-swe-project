import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import app from "../app";
import { prisma } from "../config/database";
import { ACCESS_TOKEN_COOKIE } from "../config/auth";
import { generateAccessToken } from "../utils/token";

test("Event Budget HTTP API", async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/gather_event_builder_test");

  process.env.JWT_SECRET = "GatherEventBudgetTestSecret123456789!";
  const ownerId = randomUUID();
  const otherId = randomUUID();
  const providerUserId = randomUUID();
  const providerId = randomUUID();
  const venueId = randomUUID();
  const serviceId = randomUUID();
  const servicePackageId = randomUUID();
  const venuePackageId = randomUUID();
  const confirmedServicePackageId = randomUUID();
  const cancellingServicePackageId = randomUUID();
  const eventId = randomUUID();
  const emptyId = randomUUID();
  const legacyId = randomUUID();
  const eventIds = [eventId, emptyId, legacyId];
  const pending = randomUUID();
  const confirmed = randomUUID();
  const cancelling = randomUUID();
  const completed = randomUUID();
  const rejected = randomUUID();
  const cancelled = randomUUID();
  const bookingIds = [pending, confirmed, cancelling, completed, rejected, cancelled];
  const incurred = randomUUID();
  const planned = randomUUID();
  const voided = randomUUID();
  const expenseIds = [incurred, planned, voided];
  const paid = randomUUID();
  const voidedPaid = randomUUID();
  const paymentIds = [paid, voidedPaid];
  const start = new Date("2032-07-15T10:00:00.000Z");
  const end = new Date("2032-07-15T14:00:00.000Z");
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
      data: { id: providerId, userId: providerUserId, status: "APPROVED", businessName: "Budget Fixture" }
    });
    await prisma.venue.create({
      data: { id: venueId, providerId, name: "Budget Venue", description: "Fixture", type: "WEDDING_HALL", supportedEventTypes: ["WEDDING"], address: "Test", city: "Cairo", capacity: 100, price: "1000", currency: "EGP" }
    });
    await prisma.service.create({
      data: { id: serviceId, providerId, name: "Photo service", description: "Fixture", category: "PHOTOGRAPHY", supportedEventTypes: ["WEDDING"], price: "200", currency: "EGP" }
    });
    await prisma.servicePackage.create({
      data: { id: servicePackageId, serviceId, name: "Photo package", price: "200", currency: "EGP", durationMinutes: 60 }
    });
    await prisma.servicePackage.createMany({
      data: [
        { id: confirmedServicePackageId, serviceId, name: "Confirmed service package", price: "200", currency: "EGP", durationMinutes: 60 },
        { id: cancellingServicePackageId, serviceId, name: "Cancelling service package", price: "300", currency: "EGP", durationMinutes: 60 }
      ]
    });
    await prisma.venuePackage.create({
      data: { id: venuePackageId, venueId, name: "Bundle", price: "1000", currency: "EGP", services: { create: [{ servicePackageId }] } }
    });
    await prisma.event.createMany({
      data: [
        { id: eventId, ownerId, title: "Budget test", type: "WEDDING", startDate: start, endDate: end, timeZone: "Africa/Cairo" },
        { id: emptyId, ownerId, title: "Empty budget", type: "WEDDING", startDate: start, endDate: end, timeZone: "Africa/Cairo" },
        { id: legacyId, ownerId, title: "Legacy currency", type: "WEDDING", startDate: start, endDate: end, timeZone: "Africa/Cairo", currency: "USD" }
      ]
    });
    await prisma.booking.createMany({
      data: [
        { id: pending, eventId, venueId, venuePackageId, status: "PENDING", totalPrice: "1000", currency: "EGP", scheduledAt: start },
        { id: confirmed, eventId, servicePackageId: confirmedServicePackageId, status: "CONFIRMED", totalPrice: "200", currency: "EGP", scheduledAt: new Date(start.getTime() + 86400000) },
        { id: cancelling, eventId, servicePackageId: cancellingServicePackageId, status: "CANCELLATION_REQUESTED", totalPrice: "300", currency: "EGP", scheduledAt: new Date(start.getTime() + 172800000) },
        { id: completed, eventId, servicePackageId: servicePackageId, status: "COMPLETED", totalPrice: "500", currency: "EGP", scheduledAt: new Date(start.getTime() + 259200000) },
        { id: rejected, eventId, servicePackageId: servicePackageId, status: "REJECTED", totalPrice: "900", currency: "EGP", scheduledAt: new Date(start.getTime() + 345600000) },
        { id: cancelled, eventId, servicePackageId: servicePackageId, status: "CANCELLED", totalPrice: "700", currency: "EGP", scheduledAt: new Date(start.getTime() + 432000000) }
      ]
    });
    await prisma.bookingIncludedService.create({
      data: { bookingId: pending, servicePackageId, serviceName: "Photo service", servicePackageName: "Photo package", startAt: start, endAt: new Date(start.getTime() + 3600000) }
    });
    await prisma.eventSelection.createMany({
      data: [
        { eventId, venuePackageId, currency: "EGP", estimatedPrice: "1000", status: "SUBMITTED", bookingId: pending, scheduledAt: start },
        { eventId, servicePackageId, currency: "EGP", estimatedPrice: "200", status: "SELECTED" },
        { eventId, servicePackageId, currency: "EGP", estimatedPrice: "999", status: "REMOVED" }
      ]
    });
    await prisma.bookingCancellation.createMany({
      data: [
        { bookingId: cancelled, requestedById: ownerId, status: "COMPLETED", previousBookingStatus: "CONFIRMED", finalCancellationFee: "50", completedAt: start, providerRespondedAt: start },
        { bookingId: cancelled, requestedById: ownerId, status: "PROVIDER_REJECTED", previousBookingStatus: "CONFIRMED", estimatedCancellationFee: "99", providerRespondedAt: start },
        { bookingId: cancelling, requestedById: ownerId, status: "REQUESTED", previousBookingStatus: "CONFIRMED", estimatedCancellationFee: "150" }
      ]
    });
    await prisma.payment.createMany({
      data: [
        { bookingId: confirmed, status: "SUCCEEDED", type: "FULL", amount: "200", currency: "EGP", paidAt: start },
        { bookingId: cancelled, status: "SUCCEEDED", type: "DEPOSIT", amount: "100", currency: "EGP", paidAt: start },
        { bookingId: completed, status: "SUCCEEDED", type: "DEPOSIT", amount: "150", currency: "EGP", paidAt: start },
        { bookingId: rejected, status: "FAILED", type: "FULL", amount: "900", currency: "EGP" }
      ]
    });
    await prisma.expense.createMany({
      data: [
        { id: incurred, eventId, createdById: ownerId, category: "Travel", description: "Incurred expense", amount: "300", currency: "EGP", incurredAt: start },
        { id: planned, eventId, createdById: ownerId, category: "Decor", description: "Planned expense", amount: "400", currency: "EGP" },
        { id: voided, eventId, createdById: ownerId, category: "Other", description: "Voided expense", amount: "50", currency: "EGP", status: "VOIDED", voidedAt: start, voidedById: ownerId, voidReason: "Fixture refund complete" }
      ]
    });
    await prisma.expensePayment.createMany({
      data: [
        { id: paid, expenseId: incurred, recordedById: ownerId, amount: "100", paidAt: start, idempotencyKey: randomUUID() },
        { id: voidedPaid, expenseId: voided, recordedById: ownerId, amount: "50", paidAt: start, idempotencyKey: randomUUID() }
      ]
    });
    await prisma.expensePaymentAdjustment.create({
      data: { expensePaymentId: paid, recordedById: ownerId, amountDelta: "20", reason: "Fixture correction", idempotencyKey: randomUUID() }
    });
    await prisma.expenseRefund.createMany({
      data: [
        { expensePaymentId: paid, recordedById: ownerId, amount: "30", reason: "Fixture", status: "SUCCEEDED", refundedAt: start, idempotencyKey: randomUUID() },
        { expensePaymentId: paid, recordedById: ownerId, amount: "10", reason: "Fixture", status: "PENDING", idempotencyKey: randomUUID() },
        { expensePaymentId: paid, recordedById: ownerId, amount: "15", reason: "Fixture", status: "FAILED", idempotencyKey: randomUUID() },
        { expensePaymentId: voidedPaid, recordedById: ownerId, amount: "50", reason: "Fixture", status: "SUCCEEDED", refundedAt: start, idempotencyKey: randomUUID() }
      ]
    });

    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const base = "http://127.0.0.1:" + address.port + "/api/events/";
    async function call(method: string, id: string, body?: unknown, cookie: string | null = ownerCookie) {
      const headers: Record<string, string> = {};
      if (cookie) headers.Cookie = cookie;
      if (body !== undefined) headers["Content-Type"] = "application/json";
      const response = await fetch(base + id + "/budget", {
        method, headers, ...(body !== undefined ? { body: JSON.stringify(body) } : {})
      });
      const data = await response.json() as { success: boolean; message: string; data: any };
      return { status: response.status, headers: response.headers, body: data };
    }

    await t.test("restricts reads and writes to the authenticated owner", async () => {
      assert.equal((await call("GET", eventId, undefined, null)).status, 401);
      assert.equal((await call("GET", eventId, undefined, otherCookie)).status, 404);
      assert.equal((await call("PATCH", eventId, { plannedBudget: "1" }, otherCookie)).status, 404);
      assert.equal((await call("GET", "invalid")).status, 400);
    });

    await t.test("handles an empty event and an unset budget", async () => {
      const result = await call("GET", emptyId);
      assert.equal(result.status, 200);
      assert.equal(result.headers.get("cache-control"), "no-store");
      assert.equal(result.body.data.plannedBudget, null);
      assert.equal(result.body.data.remainingBudget, null);
      assert.equal(result.body.data.overBudget, null);
      assert.equal(result.body.data.forecastCost, "0.00");
      assert.equal(result.body.data.totalPaid, "0.00");
    });

    await t.test("counts selection, committed, completed, cancelled and expense costs exactly once", async () => {
      const result = await call("GET", eventId);
      assert.equal(result.status, 200);
      const budget = result.body.data;
      assert.equal(budget.unsubmittedEstimatedCost, "200.00");
      assert.equal(budget.committedBookingCost, "1500.00");
      assert.equal(budget.completedBookingCost, "500.00");
      assert.equal(budget.cancellationFees, "50.00");
      assert.equal(budget.activeManualExpenseCost, "700.00");
      assert.equal(budget.incurredManualExpenseCost, "300.00");
      assert.equal(budget.plannedManualExpenseCost, "400.00");
      assert.equal(budget.actualRecordedCost, "850.00");
      assert.equal(budget.forecastCost, "2950.00");
    });

    await t.test("accounts for succeeded online payments, adjustments and refunds separately from costs", async () => {
      const budget = (await call("GET", eventId)).body.data;
      assert.equal(budget.manualPaid, "90.00");
      assert.equal(budget.pendingManualRefunds, "10.00");
      assert.equal(budget.onlinePaid, "450.00");
      assert.equal(budget.totalPaid, "540.00");
      assert.equal(budget.forecastCost, "2950.00");
    });

    await t.test("supports decimal budgets, over-budget totals, zero and clearing", async () => {
      const result = await call("PATCH", eventId, { plannedBudget: "2500.25" });
      assert.equal(result.status, 200);
      assert.equal(result.body.data.plannedBudget, "2500.25");
      assert.equal(result.body.data.remainingBudget, "-449.75");
      assert.equal(result.body.data.overBudget, true);
      assert.equal((await call("PATCH", eventId, { plannedBudget: "0" })).body.data.remainingBudget, "-2950.00");
      assert.equal((await call("PATCH", eventId, { plannedBudget: "3000" })).body.data.remainingBudget, "50.00");
      const cleared = await call("PATCH", eventId, { plannedBudget: null });
      assert.equal(cleared.status, 200);
      assert.equal(cleared.body.data.remainingBudget, null);
    });

    await t.test("rejects invalid amounts and injected financial fields, preserving legacy currency", async () => {
      for (const plannedBudget of ["-1", "0.001", "10000000000", "1e3", 10]) {
        assert.equal((await call("PATCH", eventId, { plannedBudget })).status, 400);
      }
      assert.equal((await call("PATCH", eventId, { plannedBudget: "1", currency: "USD" })).status, 400);
      assert.equal((await call("PATCH", eventId, {})).status, 400);
      const legacy = await call("PATCH", legacyId, { plannedBudget: "123.45" });
      assert.equal(legacy.status, 200);
      assert.equal(legacy.body.data.currency, "USD");
      assert.equal(legacy.body.data.remainingBudget, "123.45");
    });

    await t.test("blocks planned budget edits on finalized events but preserves budget access", async () => {
      await prisma.event.update({ where: { id: emptyId }, data: { status: "COMPLETED" } });
      assert.equal((await call("PATCH", emptyId, { plannedBudget: "100" })).status, 409);
      assert.equal((await call("GET", emptyId)).status, 200);
    });
  } finally {
    if (server) await new Promise<void>((resolve, reject) => {
      server!.close(error => error ? reject(error) : resolve());
    });
    await prisma.expenseRefund.deleteMany({ where: { expensePaymentId: { in: paymentIds } } });
    await prisma.expensePaymentAdjustment.deleteMany({ where: { expensePaymentId: { in: paymentIds } } });
    await prisma.expensePayment.deleteMany({ where: { id: { in: paymentIds } } });
    await prisma.expense.deleteMany({ where: { id: { in: expenseIds } } });
    await prisma.eventSelection.deleteMany({ where: { eventId: { in: eventIds } } });
    await prisma.bookingIncludedService.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.bookingCancellation.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.payment.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
    await prisma.venuePackageService.deleteMany({ where: { venuePackageId } });
    await prisma.venuePackage.deleteMany({ where: { id: venuePackageId } });
    await prisma.servicePackage.deleteMany({ where: { id: { in: [servicePackageId, confirmedServicePackageId, cancellingServicePackageId] } } });
    await prisma.service.deleteMany({ where: { id: serviceId } });
    await prisma.venue.deleteMany({ where: { id: venueId } });
    await prisma.provider.deleteMany({ where: { id: providerId } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, otherId, providerUserId] } } });
    await prisma.$disconnect();
  }
});
