import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import app from "../app";
import { prisma } from "../config/database";
import { ACCESS_TOKEN_COOKIE } from "../config/auth";
import { generateAccessToken } from "../utils/token";

test("Event Expense HTTP API", async t => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/gather_event_builder_test");

  process.env.JWT_SECRET = "GatherEventExpenseTestSecret123456789!";
  const ownerId = randomUUID();
  const otherId = randomUUID();
  const eventId = randomUUID();
  const otherEventId = randomUUID();
  const legacyId = randomUUID();
  const eventIds = [eventId, otherEventId, legacyId];
  const start = new Date("2032-07-15T10:00:00.000Z");
  const end = new Date("2032-07-15T14:00:00.000Z");
  const ownerCookie = ACCESS_TOKEN_COOKIE + "=" + generateAccessToken(ownerId);
  const otherCookie = ACCESS_TOKEN_COOKIE + "=" + generateAccessToken(otherId);
  let server: ReturnType<typeof app.listen> | undefined;
  const input = { category: "Transport", description: "Manual transport expense", amount: "125.50" };

  try {
    await prisma.user.createMany({
      data: [
        { id: ownerId, firstName: "Test", lastName: "Owner", email: ownerId + "@example.test", passwordHash: "TEST_ONLY_INVALID_HASH" },
        { id: otherId, firstName: "Test", lastName: "Other", email: otherId + "@example.test", passwordHash: "TEST_ONLY_INVALID_HASH" }
      ]
    });
    await prisma.event.createMany({
      data: [
        { id: eventId, ownerId, title: "Expense test", type: "WEDDING", startDate: start, endDate: end, timeZone: "Africa/Cairo", plannedBudget: "1000" },
        { id: otherEventId, ownerId, title: "Other event", type: "WEDDING", startDate: start, endDate: end, timeZone: "Africa/Cairo" },
        { id: legacyId, ownerId, title: "Legacy expense test", type: "WEDDING", startDate: start, endDate: end, timeZone: "Africa/Cairo", currency: "USD" }
      ]
    });

    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const base = "http://127.0.0.1:" + address.port + "/api/events/";

    async function call(method: string, path: string, body?: unknown, cookie: string | null = ownerCookie) {
      const headers: Record<string, string> = {};
      if (cookie) headers.Cookie = cookie;
      if (body !== undefined) headers["Content-Type"] = "application/json";
      const response = await fetch(base + path, {
        method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) })
      });
      const contentType = response.headers.get("content-type") ?? "";
      const data = contentType.includes("application/json")
        ? await response.json() as { success: boolean; message: string; data: any }
        : null;
      return { status: response.status, headers: response.headers, body: data };
    }

    const route = eventId + "/expenses";

    async function createExpense(overrides: Record<string, unknown> = {}, target = eventId) {
      const result = await call("POST", target + "/expenses", { ...input, ...overrides });
      assert.equal(result.status, 201);
      return result.body!.data as { id: string; amount: string; currency: string; status: string; createdById: string; paid: string };
    }

    await t.test("enforces authentication and event ownership", async () => {
      assert.equal((await call("GET", route, undefined, null)).status, 401);
      assert.equal((await call("POST", route, input, otherCookie)).status, 404);
      assert.equal((await call("GET", route, undefined, otherCookie)).status, 404);
      assert.equal((await call("GET", "invalid/expenses")).status, 400);
      const own = await call("GET", route);
      assert.equal(own.status, 200);
      assert.equal(own.headers.get("cache-control"), "no-store");
      assert.deepEqual(own.body!.data, []);
    });

    await t.test("rejects invalid amounts, fields and timestamps", async () => {
      for (const amount of ["0", "-1", "1.001", "10000000000", "1e2", 10]) {
        assert.equal((await call("POST", route, { ...input, amount })).status, 400);
      }
      for (const extra of [
        { currency: "USD" }, { createdById: otherId }, { status: "VOIDED" },
        { bookingId: randomUUID() }, { category: " " }, { description: " " },
        { incurredAt: "not a date" }
      ]) {
        assert.equal((await call("POST", route, { ...input, ...extra })).status, 400);
      }
      assert.equal(await prisma.expense.count({ where: { eventId } }), 0);
    });

    await t.test("creates and retrieves exact expenses using the event currency", async () => {
      const record = await createExpense({ amount: "125.50" });
      assert.equal(record.amount, "125.50");
      assert.equal(record.currency, "EGP");
      assert.equal(record.createdById, ownerId);
      assert.equal(record.status, "ACTIVE");
      assert.equal(record.paid, "0.00");
      const single = await call("GET", route + "/" + record.id);
      assert.equal(single.status, 200);
      assert.equal(single.body!.data.outstandingAmount, "125.50");
      const list = await call("GET", route);
      assert.equal(list.body!.data.length, 1);
      assert.equal(list.body!.data[0].id, record.id);
      const legacy = await createExpense({ amount: "9999999999.99" }, legacyId);
      assert.equal(legacy.currency, "USD");
      assert.equal(legacy.amount, "9999999999.99");
      assert.equal((await call("GET", route + "/" + record.id, undefined, otherCookie)).status, 404);
      assert.equal((await call("GET", otherEventId + "/expenses/" + record.id)).status, 404);
    });

    await t.test("updates expense details and budget totals without double counting", async () => {
      const expense = await prisma.expense.findFirstOrThrow({ where: { eventId } });
      const path = route + "/" + expense.id;
      assert.equal((await call("PATCH", path, {})).status, 400);
      assert.equal((await call("PATCH", path, { currency: "USD" })).status, 400);
      assert.equal((await call("PATCH", path, { amount: "200" }, otherCookie)).status, 404);
      const updated = await call("PATCH", path, { amount: "200.25", incurredAt: start.toISOString(), category: "Travel" });
      assert.equal(updated.status, 200);
      assert.equal(updated.body!.data.amount, "200.25");
      assert.equal(updated.body!.data.category, "Travel");
      const budget = (await call("GET", eventId + "/budget")).body!.data;
      assert.equal(budget.activeManualExpenseCost, "200.25");
      assert.equal(budget.incurredManualExpenseCost, "200.25");
      assert.equal(budget.forecastCost, "200.25");
      assert.equal(budget.remainingBudget, "799.75");
      assert.equal((await call("PATCH", path, { incurredAt: null })).status, 200);
      const planned = (await call("GET", eventId + "/budget")).body!.data;
      assert.equal(planned.plannedManualExpenseCost, "200.25");
      assert.equal(planned.incurredManualExpenseCost, "0.00");
    });

    await t.test("preserves paid expenses and prevents reductions below effective payments", async () => {
      const expense = await createExpense({ amount: "100" });
      const payment = await prisma.expensePayment.create({
        data: { expenseId: expense.id, recordedById: ownerId, amount: "60", paidAt: start, idempotencyKey: randomUUID() }
      });
      await prisma.expensePaymentAdjustment.create({
        data: { expensePaymentId: payment.id, recordedById: ownerId, amountDelta: "10", reason: "Fixture", idempotencyKey: randomUUID() }
      });
      await prisma.expenseRefund.create({
        data: { expensePaymentId: payment.id, recordedById: ownerId, amount: "20", reason: "Fixture", status: "SUCCEEDED", refundedAt: start, idempotencyKey: randomUUID() }
      });
      const path = route + "/" + expense.id;
      assert.equal((await call("PATCH", path, { amount: "49.99" })).status, 409);
      assert.equal((await call("PATCH", path, { amount: "50" })).status, 200);
      const fetched = (await call("GET", path)).body!.data;
      assert.equal(fetched.paid, "50.00");
      assert.equal(fetched.outstandingAmount, "0.00");
      assert.equal((await call("POST", path + "/void", { reason: "Duplicate" })).status, 409);
      assert.equal((await prisma.expensePayment.findUniqueOrThrow({ where: { id: payment.id } })).amount.toFixed(2), "60.00");
    });

    await t.test("retains payment and refund history when voiding a fully refunded expense", async () => {
      const expense = await createExpense({ amount: "100" });
      const payment = await prisma.expensePayment.create({
        data: { expenseId: expense.id, recordedById: ownerId, amount: "30", paidAt: start, idempotencyKey: randomUUID() }
      });
      const refund = await prisma.expenseRefund.create({
        data: { expensePaymentId: payment.id, recordedById: ownerId, amount: "30", reason: "Fixture", status: "PENDING", idempotencyKey: randomUUID() }
      });
      const path = route + "/" + expense.id;
      assert.equal((await call("GET", path)).body!.data.pendingRefunds, "30.00");
      assert.equal((await call("POST", path + "/void", { reason: "Cancelled expense" })).status, 409);
      await prisma.expenseRefund.update({ where: { id: refund.id }, data: { status: "SUCCEEDED", refundedAt: start } });
      const result = await call("POST", path + "/void", { reason: "Cancelled expense" });
      assert.equal(result.status, 200);
      assert.equal(result.body!.data.status, "VOIDED");
      assert.equal(result.body!.data.voidedById, ownerId);
      assert.ok(result.body!.data.voidedAt);
      assert.equal(await prisma.expensePayment.count({ where: { id: payment.id } }), 1);
      assert.equal(await prisma.expenseRefund.count({ where: { id: refund.id } }), 1);
      assert.equal((await call("PATCH", path, { description: "Changed" })).status, 409);
      const replay = await call("POST", path + "/void", { reason: "Cancelled expense" });
      assert.equal(replay.status, 200);
      assert.equal(replay.body!.data.voidedAt, result.body!.data.voidedAt);
      assert.equal((await call("POST", path + "/void", { reason: "Different" })).status, 409);
    });

    await t.test("voids unpaid expenses without deleting them or counting them in the budget", async () => {
      const expenses = await prisma.expense.findMany({ where: { eventId, amount: "200.25" } });
      assert.equal(expenses.length, 1);
      const path = route + "/" + expenses[0].id;
      assert.equal((await call("POST", path + "/void", { reason: " " })).status, 400);
      assert.equal((await call("POST", path + "/void", { reason: "Not needed" }, otherCookie)).status, 404);
      const result = await call("POST", path + "/void", { reason: "Not needed" });
      assert.equal(result.status, 200);
      const budget = (await call("GET", eventId + "/budget")).body!.data;
      assert.equal(budget.activeManualExpenseCost, "50.00");
      assert.equal(budget.forecastCost, "50.00");
      assert.equal(budget.manualPaid, "50.00");
      assert.equal((await call("GET", path)).body!.data.status, "VOIDED");
      assert.equal((await call("DELETE", path)).status, 404);
      assert.equal((await call("DELETE", eventId)).status, 409);
      assert.equal((await prisma.expense.findUniqueOrThrow({ where: { id: expenses[0].id } })).voidReason, "Not needed");
    });
  } finally {
    if (server) await new Promise<void>((resolve, reject) => server!.close(error => error ? reject(error) : resolve()));
    const payments = await prisma.expensePayment.findMany({
      where: { expense: { eventId: { in: eventIds } } },
      select: { id: true }
    });
    const paymentIds = payments.map(payment => payment.id);
    await prisma.expenseRefund.deleteMany({ where: { expensePaymentId: { in: paymentIds } } });
    await prisma.expensePaymentAdjustment.deleteMany({ where: { expensePaymentId: { in: paymentIds } } });
    await prisma.expensePayment.deleteMany({ where: { id: { in: paymentIds } } });
    await prisma.expense.deleteMany({ where: { eventId: { in: eventIds } } });
    await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, otherId] } } });
    await prisma.$disconnect();
  }
});
