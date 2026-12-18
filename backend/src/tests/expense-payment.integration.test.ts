import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import app from "../app";
import { prisma } from "../config/database";
import { ACCESS_TOKEN_COOKIE } from "../config/auth";
import { generateAccessToken } from "../utils/token";

test("Expense Payment, Refund and Adjustment HTTP API", async t => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/gather_event_builder_test");
  process.env.JWT_SECRET = "GatherExpenseLedgerTestSecret123456789!";

  const ownerId = randomUUID();
  const otherId = randomUUID();
  const eventId = randomUUID();
  const otherEventId = randomUUID();
  const legacyId = randomUUID();
  const eventIds = [eventId, otherEventId, legacyId];
  const expenseId = randomUUID();
  const concurrentId = randomUUID();
  const otherExpenseId = randomUUID();
  const legacyExpenseId = randomUUID();
  const expenseIds = [expenseId, concurrentId, otherExpenseId, legacyExpenseId];
  const ownerCookie = ACCESS_TOKEN_COOKIE + "=" + generateAccessToken(ownerId);
  const otherCookie = ACCESS_TOKEN_COOKIE + "=" + generateAccessToken(otherId);
  const paidAt = "2026-01-01T10:00:00.000Z";
  const refundedAt = "2026-01-02T10:00:00.000Z";
  const startDate = new Date("2032-07-15T10:00:00.000Z");
  const endDate = new Date("2032-07-15T14:00:00.000Z");
  let server: ReturnType<typeof app.listen> | undefined;
  let paymentId = "";
  let refundId = "";
  const paymentInput = { amount: "60.25", paidAt, idempotencyKey: "payment-1" };
  const refundInput = { amount: "20.25", reason: "Returned deposit", idempotencyKey: "refund-1" };
  const adjustInput = { amountDelta: "-10", reason: "Recorded amount correction", idempotencyKey: "adjust-1" };

  try {
    await prisma.user.createMany({ data: [
      { id: ownerId, firstName: "Test", lastName: "Owner", email: ownerId + "@example.test", passwordHash: "TEST_ONLY_INVALID_HASH" },
      { id: otherId, firstName: "Test", lastName: "Other", email: otherId + "@example.test", passwordHash: "TEST_ONLY_INVALID_HASH" }
    ] });
    await prisma.event.createMany({ data: [
      { id: eventId, ownerId, title: "Ledger test", type: "WEDDING", startDate, endDate, timeZone: "Africa/Cairo", plannedBudget: "1000" },
      { id: otherEventId, ownerId: otherId, title: "Other event", type: "WEDDING", startDate, endDate, timeZone: "Africa/Cairo" },
      { id: legacyId, ownerId, title: "Legacy event", type: "WEDDING", startDate, endDate, timeZone: "Africa/Cairo", currency: "USD" }
    ] });
    await prisma.expense.createMany({ data: [
      { id: expenseId, eventId, createdById: ownerId, category: "Travel", description: "Fixture", amount: "100", currency: "EGP" },
      { id: concurrentId, eventId, createdById: ownerId, category: "Travel", description: "Concurrency fixture", amount: "100", currency: "EGP" },
      { id: otherExpenseId, eventId: otherEventId, createdById: otherId, category: "Travel", description: "Other fixture", amount: "100", currency: "EGP" },
      { id: legacyExpenseId, eventId: legacyId, createdById: ownerId, category: "Travel", description: "Legacy fixture", amount: "150", currency: "USD" }
    ] });

    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const base = "http://127.0.0.1:" + address.port + "/api/events/";
    const expensePath = eventId + "/expenses/" + expenseId;
    const path = expensePath + "/payments";
    async function call(method: string, target: string, body?: unknown, cookie: string | null = ownerCookie) {
      const headers: Record<string, string> = {};
      if (cookie) headers.Cookie = cookie;
      if (body !== undefined) headers["Content-Type"] = "application/json";
      const response = await fetch(base + target, {
        method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) })
      });
      const contentType = response.headers.get("content-type") ?? "";
      const data = contentType.includes("application/json")
        ? await response.json() as { success: boolean; message: string; data: any }
        : null;
      return { status: response.status, body: data, headers: response.headers };
    }

    await t.test("requires ownership and validates scope and request fields", async () => {
      assert.equal((await call("GET", path, undefined, null)).status, 401);
      assert.equal((await call("POST", path, paymentInput, otherCookie)).status, 404);
      assert.equal((await call("GET", eventId + "/expenses/" + otherExpenseId + "/payments")).status, 404);
      assert.equal((await call("GET", eventId + "/expenses/invalid/payments")).status, 400);
      for (const body of [
        { ...paymentInput, amount: "0" }, { ...paymentInput, amount: "1.001" },
        { ...paymentInput, amount: 10 }, { ...paymentInput, idempotencyKey: "" },
        { ...paymentInput, currency: "USD" }, { ...paymentInput, paidAt: "bad" }
      ]) assert.equal((await call("POST", path, body)).status, 400);
      const result = await call("GET", path);
      assert.equal(result.headers.get("cache-control"), "no-store");
      assert.equal(result.body!.data.paid, "0.00");
    });

    await t.test("records exact payments and rejects overpayment or conflicting idempotency keys", async () => {
      const created = await call("POST", path, paymentInput);
      assert.equal(created.status, 201);
      paymentId = created.body!.data.id;
      assert.equal(created.body!.data.amount, "60.25");
      assert.equal(created.body!.data.currency, "EGP");
      const replay = await call("POST", path, paymentInput);
      assert.equal(replay.status, 200);
      assert.equal(replay.body!.data.id, paymentId);
      assert.equal((await call("POST", path, { ...paymentInput, amount: "60.26" })).status, 409);
      assert.equal((await call("POST", path, { ...paymentInput, amount: "40", idempotencyKey: "overpay" })).status, 409);
      const ledger = (await call("GET", path)).body!.data;
      assert.equal(ledger.outstandingAmount, "39.75");
      assert.equal(ledger.payments.length, 1);
    });

    await t.test("reserves pending refunds without reducing paid totals", async () => {
      const target = path + "/" + paymentId + "/refunds";
      const created = await call("POST", target, refundInput);
      assert.equal(created.status, 201);
      refundId = created.body!.data.id;
      assert.equal(created.body!.data.status, "PENDING");
      assert.equal((await call("POST", target, refundInput)).status, 200);
      assert.equal((await call("POST", target, { ...refundInput, reason: "Changed" })).status, 409);
      assert.equal((await call("POST", target, { ...refundInput, amount: "40.01", idempotencyKey: "too-much" })).status, 409);
      assert.equal((await call("POST", target, { ...refundInput, status: "SUCCEEDED" })).status, 400);
      assert.equal((await call("POST", target, refundInput, otherCookie)).status, 404);
      assert.equal((await call("POST", path + "/" + randomUUID() + "/refunds", refundInput)).status, 404);
      const ledger = (await call("GET", path)).body!.data;
      assert.equal(ledger.paid, "60.25");
      assert.equal(ledger.pendingRefunds, "20.25");
      assert.equal(ledger.payments[0].refundableAmount, "40.00");
      const budget = (await call("GET", eventId + "/budget")).body!.data;
      assert.equal(budget.manualPaid, "60.25");
      assert.equal(budget.pendingManualRefunds, "20.25");
    });

    await t.test("finalizes refunds atomically and preserves terminal records", async () => {
      const target = path + "/" + paymentId + "/refunds/" + refundId;
      assert.equal((await call("PATCH", target, { status: "SUCCEEDED" })).status, 400);
      assert.equal((await call("PATCH", target, { status: "SUCCEEDED", refundedAt: "2025-01-01T00:00:00Z" })).status, 409);
      assert.equal((await call("PATCH", target, { status: "SUCCEEDED", refundedAt }, otherCookie)).status, 404);
      const result = await call("PATCH", target, { status: "SUCCEEDED", refundedAt });
      assert.equal(result.status, 200);
      assert.equal(result.body!.data.refundedAt, refundedAt);
      assert.equal((await call("PATCH", target, { status: "SUCCEEDED", refundedAt })).status, 200);
      assert.equal((await call("PATCH", target, { status: "CANCELLED" })).status, 409);
      assert.equal((await call("PATCH", target, { status: "SUCCEEDED", refundedAt: "2026-01-03T10:00:00Z" })).status, 409);
      const ledger = (await call("GET", path)).body!.data;
      assert.equal(ledger.paid, "40.00");
      assert.equal(ledger.pendingRefunds, "0.00");
    });

    await t.test("failed and cancelled refunds release reservations", async () => {
      const target = path + "/" + paymentId + "/refunds";
      for (const status of ["FAILED", "CANCELLED"]) {
        const result = await call("POST", target, { amount: "40", reason: "Fixture", idempotencyKey: status });
        assert.equal(result.status, 201);
        assert.equal((await call("PATCH", target + "/" + result.body!.data.id, { status })).status, 200);
        assert.equal((await call("PATCH", target + "/" + result.body!.data.id, { status: "SUCCEEDED", refundedAt })).status, 409);
      }
      const ledger = (await call("GET", path)).body!.data;
      assert.equal(ledger.paid, "40.00");
      assert.equal(ledger.pendingRefunds, "0.00");
      assert.equal(ledger.payments[0].refundableAmount, "40.00");
    });

    await t.test("records signed corrections while protecting original payment and refund reservations", async () => {
      const target = path + "/" + paymentId + "/adjustments";
      assert.equal((await call("POST", target, { ...adjustInput, amountDelta: "0" })).status, 400);
      assert.equal((await call("POST", target, { ...adjustInput, amountDelta: "-40.01" })).status, 409);
      assert.equal((await call("POST", target, { ...adjustInput, amountDelta: "60.01" })).status, 409);
      const created = await call("POST", target, adjustInput);
      assert.equal(created.status, 201);
      assert.equal(created.body!.data.amountDelta, "-10.00");
      assert.equal((await call("POST", target, adjustInput)).status, 200);
      assert.equal((await call("POST", target, { ...adjustInput, amountDelta: "-9" })).status, 409);
      const refundsPath = path + "/" + paymentId + "/refunds";
      const reserve = await call("POST", refundsPath, { amount: "30", reason: "Reserve", idempotencyKey: "reserve" });
      assert.equal(reserve.status, 201);
      assert.equal((await call("POST", target, { ...adjustInput, amountDelta: "-0.01", idempotencyKey: "invalid-reserve" })).status, 409);
      assert.equal((await call("PATCH", refundsPath + "/" + reserve.body!.data.id, { status: "CANCELLED" })).status, 200);
      assert.equal((await call("POST", target, { ...adjustInput, amountDelta: "5", idempotencyKey: "positive" })).status, 201);
      const original = await prisma.expensePayment.findUniqueOrThrow({ where: { id: paymentId } });
      assert.equal(original.amount.toFixed(2), "60.25");
      const ledger = (await call("GET", path)).body!.data;
      assert.equal(ledger.paid, "35.00");
      assert.equal(ledger.payments[0].adjustedAmount, "55.25");
      assert.equal(ledger.payments[0].adjustments.length, 2);
      const budget = (await call("GET", eventId + "/budget")).body!.data;
      assert.equal(budget.manualPaid, "35.00");
      assert.equal(budget.activeManualExpenseCost, "200.00");
    });

    await t.test("preserves history during voiding and permits safe replays after void", async () => {
      assert.equal((await call("POST", expensePath + "/void", { reason: "Done" })).status, 409);
      const target = path + "/" + paymentId + "/refunds";
      const last = await call("POST", target, { amount: "35", reason: "Final return", idempotencyKey: "last" });
      assert.equal(last.status, 201);
      assert.equal((await call("PATCH", target + "/" + last.body!.data.id, { status: "SUCCEEDED", refundedAt })).status, 200);
      assert.equal((await call("POST", expensePath + "/void", { reason: "Done" })).status, 200);
      assert.equal((await call("POST", path, paymentInput)).status, 200);
      assert.equal((await call("POST", path, { ...paymentInput, idempotencyKey: "new" })).status, 409);
      assert.equal((await call("POST", target, { ...refundInput, idempotencyKey: "new" })).status, 409);
      assert.equal((await call("POST", path + "/" + paymentId + "/adjustments", { ...adjustInput, idempotencyKey: "new" })).status, 409);
      const ledger = (await call("GET", path)).body!.data;
      assert.equal(ledger.status, "VOIDED");
      assert.equal(ledger.paid, "0.00");
      assert.equal(ledger.payments.length, 1);
      assert.equal(ledger.payments[0].refunds.length, 5);
    });

    await t.test("prevents concurrent payments from exceeding the expense amount", async () => {
      const target = eventId + "/expenses/" + concurrentId + "/payments";
      const results = await Promise.all([
        call("POST", target, { amount: "70", paidAt, idempotencyKey: "concurrent-a" }),
        call("POST", target, { amount: "70", paidAt, idempotencyKey: "concurrent-b" })
      ]);
      assert.deepEqual(results.map(item => item.status).sort((a,b) => a-b), [201,409]);
      const ledger = (await call("GET", target)).body!.data;
      assert.equal(ledger.paid, "70.00");
      assert.equal(ledger.payments.length, 1);
    });

    await t.test("concurrent duplicate keys return one record and one replay", async () => {
      const target = eventId + "/expenses/" + concurrentId + "/payments";
      const input = { amount: "10", paidAt, idempotencyKey: "same-key" };
      const results = await Promise.all([call("POST", target, input), call("POST", target, input)]);
      assert.deepEqual(results.map(item => item.status).sort((a,b) => a-b), [200,201]);
      assert.equal(results[0].body!.data.id, results[1].body!.data.id);
      assert.equal((await call("GET", target)).body!.data.paid, "80.00");
    });

    await t.test("prevents concurrent refund reservations from exceeding the original payment", async () => {
      const target = eventId + "/expenses/" + concurrentId + "/payments";
      const ledger = (await call("GET", target)).body!.data;
      const payment = ledger.payments.find((item: { amount: string }) => item.amount === "70.00");
      assert.ok(payment);
      const refundPath = target + "/" + payment.id + "/refunds";
      const results = await Promise.all([
        call("POST", refundPath, { amount: "50", reason: "First", idempotencyKey: "refund-concurrent-a" }),
        call("POST", refundPath, { amount: "50", reason: "Second", idempotencyKey: "refund-concurrent-b" })
      ]);
      assert.deepEqual(results.map(item => item.status).sort((a,b) => a-b), [201,409]);
      const updated = (await call("GET", target)).body!.data;
      assert.equal(updated.pendingRefunds, "50.00");
      assert.equal(updated.paid, "80.00");
    });

    await t.test("prevents concurrent adjustments from exceeding the expense amount", async () => {
      const target = eventId + "/expenses/" + concurrentId + "/payments";
      const ledger = (await call("GET", target)).body!.data;
      const payment = ledger.payments.find((item: { amount: string }) => item.amount === "10.00");
      assert.ok(payment);
      const adjustPath = target + "/" + payment.id + "/adjustments";
      const results = await Promise.all([
        call("POST", adjustPath, { amountDelta: "15", reason: "First", idempotencyKey: "adjust-concurrent-a" }),
        call("POST", adjustPath, { amountDelta: "15", reason: "Second", idempotencyKey: "adjust-concurrent-b" })
      ]);
      assert.deepEqual(results.map(item => item.status).sort((a,b) => a-b), [201,409]);
      assert.equal((await call("GET", target)).body!.data.paid, "95.00");
    });

    await t.test("preserves legacy expense currency and does not create online payments", async () => {
      const target = legacyId + "/expenses/" + legacyExpenseId + "/payments";
      const result = await call("POST", target, { amount: "125.50", paidAt, idempotencyKey: "legacy" });
      assert.equal(result.status, 201);
      assert.equal(result.body!.data.currency, "USD");
      assert.equal((await call("GET", target)).body!.data.paid, "125.50");
      assert.equal(await prisma.booking.count({ where: { eventId: { in: eventIds } } }), 0);
      assert.equal(await prisma.payment.count({ where: { booking: { eventId: { in: eventIds } } } }), 0);
    });
  } finally {
    if (server) await new Promise<void>((resolve, reject) => server!.close(error => error ? reject(error) : resolve()));
    const payments = await prisma.expensePayment.findMany({ where: { expenseId: { in: expenseIds } }, select: { id: true } });
    const paymentIds = payments.map(payment => payment.id);
    await prisma.expenseRefund.deleteMany({ where: { expensePaymentId: { in: paymentIds } } });
    await prisma.expensePaymentAdjustment.deleteMany({ where: { expensePaymentId: { in: paymentIds } } });
    await prisma.expensePayment.deleteMany({ where: { id: { in: paymentIds } } });
    await prisma.expense.deleteMany({ where: { id: { in: expenseIds } } });
    await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, otherId] } } });
    await prisma.$disconnect();
  }
});
