import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import app from "../app";
import { prisma } from "../config/database";
import { ACCESS_TOKEN_COOKIE } from "../config/auth";
import { generateAccessToken } from "../utils/token";

test("Guest, group, checklist and draft planning HTTP API", async t => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/gather_event_builder_test");
  process.env.JWT_SECRET = "GatherGuestPlanningTestSecret123456789!";
  const ownerId = randomUUID(), otherId = randomUUID();
  const cookie = ACCESS_TOKEN_COOKIE + "=" + generateAccessToken(ownerId);
  const otherCookie = ACCESS_TOKEN_COOKIE + "=" + generateAccessToken(otherId);
  let server: ReturnType<typeof app.listen> | undefined;
  const eventInput = { title: "Guest planning fixture", type: "WEDDING", startDate: "2032-07-15T10:00:00.000Z", endDate: "2032-07-15T14:00:00.000Z", timeZone: "Africa/Cairo", guestCount: 25 };
  try {
    await prisma.user.createMany({ data: [ownerId, otherId].map(id => ({ id, firstName: "Test", lastName: "Owner", email: id + "@example.test", passwordHash: "TEST_ONLY_INVALID_HASH" })) });
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const base = "http://127.0.0.1:" + address.port + "/api";
    async function call(method: string, path: string, body?: unknown, auth: string | null = cookie, csv = false) {
      const headers: Record<string, string> = {};
      if (auth) headers.Cookie = auth;
      if (body !== undefined) headers["Content-Type"] = csv ? "text/csv" : "application/json";
      const res = await fetch(base + path, { method, headers, ...(body !== undefined ? { body: csv ? String(body) : JSON.stringify(body) } : {}) });
      const data: any = res.headers.get("content-type")?.includes("json") ? await res.json() : await res.text();
      return { status: res.status, data: data.data, raw: data, headers: res.headers };
    }
    const draft = await call("POST", "/event-drafts", eventInput);
    assert.equal(draft.status, 201);
    const d = "/event-drafts/" + draft.data.id;
    const otherDraft = await call("POST", "/event-drafts", {});
    assert.equal(otherDraft.status, 201);
    const d2 = "/event-drafts/" + otherDraft.data.id;
    let groupId = "", guestId = "", taskId = "", eventPath = "";
    await t.test("empty reads do not create planning records and enforce ownership", async () => {
      assert.equal((await call("GET", d + "/guests", undefined, null)).status, 401);
      assert.equal((await call("GET", d + "/guests", undefined, otherCookie)).status, 404);
      const r = await call("GET", d + "/guests");
      assert.equal(r.status, 200);
      assert.equal(r.data.total, 0);
      assert.equal(await prisma.eventPlanningDetails.count({ where: { eventDraftId: draft.data.id } }), 0);
    });
    await t.test("group names are unique per planning list and guests are scoped", async () => {
      const r = await call("POST", d + "/guest-groups", { name: "Family" });
      assert.equal(r.status, 201); groupId = r.data.id;
      assert.equal((await call("POST", d + "/guest-groups", { name: " family " })).status, 409);
      assert.equal((await call("POST", d2 + "/guests", { name: "Wrong", groupId })).status, 404);
      assert.equal((await call("POST", d + "/guests", { name: "Injection", rsvpStatus: "ACCEPTED" })).status, 400);
      const g = await call("POST", d + "/guests", { name: "Guest A", groupId, email: "guest@example.test" });
      assert.equal(g.status, 201); guestId = g.data.id;
      assert.equal("qrTokenHash" in g.data, false);
      assert.equal((await call("DELETE", d + "/guest-groups/" + groupId)).status, 409);
    });
    await t.test("imports validated CSV atomically and exports redacted formula-safe data", async () => {
      const invalid = await call("POST", d + "/guests/import", "name,email,phone,group\r\nValid,,,Family\r\nInvalid,,,Unknown\r\n", cookie, true);
      assert.equal(invalid.status, 400);
      assert.equal((await call("GET", d + "/guests")).data.total, 1);
      const valid = await call("POST", d + "/guests/import", "name,email,phone,group\r\n=1+1,other@example.test,,Family\r\n", cookie, true);
      assert.equal(valid.status, 201); assert.equal(valid.data.importedCount, 1);
      const exported = await call("GET", d + "/guests/export");
      assert.equal(exported.status, 200);
      assert.ok(String(exported.raw).includes("'=1+1"));
      assert.ok(!String(exported.raw).includes("@example.test"));
      const contacts = await call("GET", d + "/guests/export?includeContacts=true");
      assert.ok(String(contacts.raw).includes("guest@example.test"));
    });
    await t.test("initializes checklist once, tracks progress and preserves archived templates", async () => {
      const first = await call("POST", d + "/checklist/initialize", {});
      assert.equal(first.status, 200); assert.ok(first.data.initializedCount > 0);
      taskId = first.data.tasks[0].id;
      assert.equal((await call("POST", d + "/checklist/initialize", {})).data.initializedCount, 0);
      assert.equal((await call("PATCH", d + "/checklist/" + taskId, { completed: true })).status, 200);
      assert.equal((await call("GET", d + "/checklist/progress")).data.completed, 1);
      assert.equal((await call("DELETE", d + "/checklist/" + taskId)).status, 200);
      assert.equal((await call("POST", d + "/checklist/initialize", {})).data.initializedCount, 0);
      assert.equal((await call("GET", d + "/checklist/progress")).data.completed, 0);
    });
    await t.test("transfers guest IDs, group IDs, checklist history and guest count on completion", async () => {
      assert.equal((await call("DELETE", d)).status, 409);
      const result = await call("POST", d + "/complete", {});
      assert.equal(result.status, 200); assert.equal(result.data.guestCount, 25);
      eventPath = "/events/" + result.data.id;
      const replay = await call("POST", d + "/complete", {});
      assert.equal(replay.data.id, result.data.id);
      assert.equal((await call("GET", eventPath + "/guests/" + guestId)).data.groupId, groupId);
      assert.equal((await call("GET", eventPath + "/guests/stats")).data.total, 2);
      assert.equal((await call("GET", d + "/guests")).data.total, 2);
      assert.equal((await call("PATCH", d + "/guests/" + guestId, { name: "Changed" })).status, 409);
      assert.equal((await call("GET", eventPath + "/checklist?includeArchived=true")).data.some((x: any) => x.id === taskId && x.archivedAt), true);
      assert.equal((await call("DELETE", eventPath)).status, 409);
    });
    await t.test("archives guests and excludes them from active RSVP statistics", async () => {
      assert.equal((await call("DELETE", eventPath + "/guests/" + guestId)).status, 200);
      const s = await call("GET", eventPath + "/guests/stats");
      assert.equal(s.data.total, 1); assert.equal(s.data.pending, 1);
      assert.equal((await call("GET", eventPath + "/guests?includeArchived=true")).data.total, 2);
    });
  } finally {
    if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
    const planning = await prisma.eventPlanningDetails.findMany({ where: { OR: [{ event: { ownerId } }, { eventDraft: { ownerId } }, { originDraft: { ownerId } }] }, select: { id: true } });
    const ids = planning.map(p => p.id);
    await prisma.guestCheckIn.deleteMany({ where: { guest: { planningDetailsId: { in: ids } } } });
    await prisma.guestInvitation.deleteMany({ where: { guest: { planningDetailsId: { in: ids } } } });
    await prisma.eventGuest.deleteMany({ where: { planningDetailsId: { in: ids } } });
    await prisma.guestGroup.deleteMany({ where: { planningDetailsId: { in: ids } } });
    await prisma.eventChecklistTask.deleteMany({ where: { planningDetailsId: { in: ids } } });
    await prisma.eventPlanningDetails.deleteMany({ where: { id: { in: ids } } });
    await prisma.eventDraft.deleteMany({ where: { ownerId } });
    await prisma.event.deleteMany({ where: { ownerId } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, otherId] } } });
    await prisma.$disconnect();
  }
});
