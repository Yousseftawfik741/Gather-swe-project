import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import app from "../app";
import { prisma } from "../config/database";
import { ACCESS_TOKEN_COOKIE } from "../config/auth";
import { generateAccessToken } from "../utils/token";

test("Guest invitation, public RSVP, QR check-in and event summary", async t => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/gather_event_builder_test");
  process.env.JWT_SECRET = "GatherGuestInvitationTestSecret123456789!";
  const ownerId = randomUUID(), otherId = randomUUID();
  const auth = ACCESS_TOKEN_COOKIE + "=" + generateAccessToken(ownerId);
  const otherAuth = ACCESS_TOKEN_COOKIE + "=" + generateAccessToken(otherId);
  const hash = (token: string) => createHash("sha256").update(token).digest("hex");
  let server: ReturnType<typeof app.listen> | undefined;
  try {
    await prisma.user.createMany({ data: [ownerId, otherId].map(id => ({ id, firstName: "Test", lastName: "Owner", email: id + "@example.test", passwordHash: "TEST_ONLY_INVALID_HASH" })) });
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const addr = server.address();
    assert.ok(addr && typeof addr === "object");
    const base = "http://127.0.0.1:" + addr.port + "/api";
    async function call(method: string, path: string, body?: unknown, cookie: string | null = auth) {
      const headers: Record<string, string> = {};
      if (cookie) headers.Cookie = cookie;
      if (body !== undefined) headers["Content-Type"] = "application/json";
      const res = await fetch(base + path, { method, headers, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
      const data: any = await res.json();
      return { status: res.status, data: data.data, raw: data, headers: res.headers };
    }
    const input = { title: "Invitation fixture", type: "WEDDING", startDate: new Date(Date.now() + 864000000).toISOString(),
      endDate: new Date(Date.now() + 864000000 + 7200000).toISOString(), timeZone: "Africa/Cairo", guestCount: 20 };
    const event = await call("POST", "/events", input);
    const event2 = await call("POST", "/events", input);
    assert.equal(event.status, 201);
    assert.equal(event2.status, 201);
    const e = "/events/" + event.data.id, e2 = "/events/" + event2.data.id;
    const draft = await call("POST", "/event-drafts", input);
    assert.equal(draft.status, 201);
    const guest = await call("POST", e + "/guests", { name: "Guest A", email: "private@example.test", phone: "+201234567890" });
    const guest2 = await call("POST", e2 + "/guests", { name: "Guest B" });
    const guest3 = await call("POST", e + "/guests", { name: "Guest C" });
    assert.equal(guest.status, 201); assert.equal(guest2.status, 201); assert.equal(guest3.status, 201);
    const g = e + "/guests/" + guest.data.id, g3 = e + "/guests/" + guest3.data.id;
    const publicPath = "/guest-invitations";
    let token = "", invitationId = "", qr = "";
    await t.test("requires event ownership and denies draft issuance", async () => {
      assert.equal((await call("POST", g + "/invitations", {}, null)).status, 401);
      assert.equal((await call("POST", g + "/invitations", {}, otherAuth)).status, 404);
      assert.equal((await call("POST", e + "/guests/" + guest2.data.id + "/invitations", {})).status, 404);
      const res = await fetch(base + "/event-drafts/" + draft.data.id + "/guests/" + guest.data.id + "/invitations", { method: "POST", headers: { Cookie: auth, "Content-Type": "application/json" }, body: "{}" });
      assert.equal(res.status, 404);
      await res.text();
      assert.equal((await call("POST", g + "/qr", {})).status, 409);
    });
    await t.test("issues a one-time raw invitation token and stores only its digest", async () => {
      const issued = await call("POST", g + "/invitations", {});
      assert.equal(issued.status, 201);
      token = issued.data.token; invitationId = issued.data.id;
      assert.match(token, /^[A-Za-z0-9_-]{43}$/);
      assert.equal(issued.headers.get("cache-control"), "no-store");
      const stored = await prisma.guestInvitation.findUniqueOrThrow({ where: { id: invitationId } });
      assert.equal(stored.tokenHash, hash(token));
      const history = await call("GET", g + "/invitations");
      assert.equal(history.data.length, 1);
      assert.ok(!JSON.stringify(history.raw).includes(token));
      assert.ok(!JSON.stringify(history.raw).includes(stored.tokenHash));
    });
    await t.test("public details redact contacts and malformed or unknown tokens fail", async () => {
      const details = await call("POST", publicPath + "/details", { token }, null);
      assert.equal(details.status, 200);
      assert.equal(details.data.guestName, "Guest A");
      assert.equal(details.data.rsvpStatus, "PENDING");
      assert.equal(details.headers.get("cache-control"), "no-store");
      assert.ok(!JSON.stringify(details.raw).includes("private@example.test"));
      assert.ok(!JSON.stringify(details.raw).includes(token));
      assert.equal((await call("POST", publicPath + "/details", { token: "invalid" }, null)).status, 400);
      assert.equal((await call("POST", publicPath + "/details", { token: randomBytes(32).toString("base64url") }, null)).status, 404);
    });
    await t.test("public RSVP is idempotent and conflicting terminal responses are rejected", async () => {
      const accepted = await call("POST", publicPath + "/respond", { token, response: "ACCEPTED" }, null);
      assert.equal(accepted.status, 200); assert.equal(accepted.data.rsvpStatus, "ACCEPTED");
      const replay = await call("POST", publicPath + "/respond", { token, response: "ACCEPTED" }, null);
      assert.equal(replay.status, 200);
      assert.equal((await call("POST", publicPath + "/respond", { token, response: "DECLINED" }, null)).status, 409);
      assert.equal((await call("GET", g)).data.rsvpStatus, "ACCEPTED");
      assert.equal((await call("GET", e + "/guests/stats")).data.accepted, 1);
    });
    await t.test("QR credentials rotate and expire and cannot be scanned across events", async () => {
      const first = await call("POST", g + "/qr", {});
      assert.equal(first.status, 201);
      const second = await call("POST", g + "/qr", {});
      assert.equal(second.status, 201);
      qr = second.data.token;
      assert.notEqual(first.data.token, qr);
      const record = await prisma.eventGuest.findUniqueOrThrow({ where: { id: guest.data.id } });
      assert.equal(record.qrTokenHash, hash(qr));
      assert.equal((await call("POST", e + "/check-ins", { token: first.data.token })).status, 404);
      assert.equal((await call("POST", e2 + "/check-ins", { token: qr })).status, 404);
      await prisma.eventGuest.update({ where: { id: guest.data.id }, data: {
        qrIssuedAt: new Date(Date.now() - 120000), qrExpiresAt: new Date(Date.now() - 60000)
      } });
      assert.equal((await call("POST", e + "/check-ins", { token: qr })).status, 404);
      const replacement = await call("POST", g + "/qr", {});
      assert.equal(replacement.status, 201); qr = replacement.data.token;
    });
    await t.test("reissue resets RSVP and invalidates the former invitation and QR", async () => {
      const oldToken = token, oldQr = qr;
      const replacement = await call("POST", g + "/invitations", {});
      assert.equal(replacement.status, 201);
      token = replacement.data.token;
      assert.equal((await call("GET", g)).data.rsvpStatus, "PENDING");
      assert.equal((await call("POST", publicPath + "/details", { token: oldToken }, null)).status, 404);
      assert.equal((await call("POST", e + "/check-ins", { token: oldQr })).status, 404);
      assert.equal((await call("POST", publicPath + "/respond", { token, response: "DECLINED" }, null)).status, 200);
      assert.equal((await call("POST", g + "/qr", {})).status, 409);
      const current = await call("POST", g + "/invitations", {});
      assert.equal(current.status, 201); token = current.data.token;
      assert.equal((await call("POST", publicPath + "/respond", { token, response: "ACCEPTED" }, null)).status, 200);
      const issued = await call("POST", g + "/qr", {});
      assert.equal(issued.status, 201); qr = issued.data.token;
      assert.equal((await prisma.guestInvitation.findUniqueOrThrow({ where: { id: invitationId } })).status, "ACCEPTED");
    });
    await t.test("concurrent scans create exactly one attendance record", async () => {
      assert.equal((await call("POST", e + "/check-ins", { token: qr }, otherAuth)).status, 404);
      const attempts = await Promise.all([call("POST", e + "/check-ins", { token: qr }), call("POST", e + "/check-ins", { token: qr })]);
      assert.deepEqual(attempts.map(r => r.status).sort(), [201, 409]);
      assert.equal(await prisma.guestCheckIn.count({ where: { guestId: guest.data.id } }), 1);
      assert.equal((await call("GET", e + "/check-ins")).data.length, 1);
      assert.equal((await call("GET", e + "/guests/stats")).data.checkedIn, 1);
      assert.equal((await call("POST", g + "/invitations", {})).status, 409);
      assert.equal((await call("DELETE", g)).status, 409);
    });
    await t.test("revocation, expiry, reissue and archival invalidate pending tokens", async () => {
      const a = await call("POST", g3 + "/invitations", {});
      assert.equal(a.status, 201);
      const b = await call("POST", g3 + "/invitations", {});
      assert.equal(b.status, 201);
      assert.equal((await call("POST", publicPath + "/details", { token: a.data.token }, null)).status, 404);
      assert.equal((await prisma.guestInvitation.findUniqueOrThrow({ where: { id: a.data.id } })).status, "REVOKED");
      await prisma.guestInvitation.update({ where: { id: b.data.id }, data: {
        createdAt: new Date(Date.now() - 120000), expiresAt: new Date(Date.now() - 60000)
      } });
      assert.equal((await call("POST", publicPath + "/respond", { token: b.data.token, response: "ACCEPTED" }, null)).status, 404);
      const c = await call("POST", g3 + "/invitations", {});
      assert.equal(c.status, 201);
      assert.equal((await prisma.guestInvitation.findUniqueOrThrow({ where: { id: b.data.id } })).status, "EXPIRED");
      assert.equal((await call("POST", g3 + "/invitations/" + c.data.id + "/revoke", {})).status, 200);
      assert.equal((await call("POST", publicPath + "/details", { token: c.data.token }, null)).status, 404);
      const d = await call("POST", g3 + "/invitations", {});
      assert.equal(d.status, 201);
      assert.equal((await call("DELETE", g3)).status, 200);
      assert.equal((await call("POST", publicPath + "/details", { token: d.data.token }, null)).status, 404);
    });
    await t.test("finalized events reject credential use and writes", async () => {
      const issued = await call("POST", e2 + "/guests/" + guest2.data.id + "/invitations", {});
      assert.equal(issued.status, 201);
      await prisma.event.update({ where: { id: event2.data.id }, data: { status: "CANCELLED" } });
      assert.equal((await call("POST", publicPath + "/details", { token: issued.data.token }, null)).status, 404);
      assert.equal((await call("POST", e2 + "/guests/" + guest2.data.id + "/invitations", {})).status, 409);
    });
    await t.test("event summary reconciles same budget and stats without contacts or credentials", async () => {
      const init = await call("POST", e + "/checklist/initialize", {});
      assert.equal(init.status, 200);
      await prisma.event.update({ where: { id: event.data.id }, data: { plannedBudget: "1234.50" } });
      const summary = await call("GET", e + "/export");
      assert.equal(summary.status, 200);
      assert.equal(summary.headers.get("cache-control"), "no-store");
      assert.deepEqual(summary.data.budget, (await call("GET", e + "/budget")).data);
      assert.deepEqual(summary.data.guests, (await call("GET", e + "/guests/stats")).data);
      assert.equal(summary.data.attendance.length, 1);
      assert.ok(summary.data.checklist.tasks.length > 0);
      assert.ok(!JSON.stringify(summary.raw).includes("private@example.test"));
      assert.ok(!JSON.stringify(summary.raw).includes(qr));
      assert.ok(!JSON.stringify(summary.raw).includes(hash(qr)));
      assert.equal((await call("GET", e + "/export", undefined, otherAuth)).status, 404);
    });
    await t.test("public invitation requests are rate limited", async () => {
      let limited = false;
      for (let i = 0; i < 61; i++) {
        const result = await call("POST", publicPath + "/details", { token: "invalid" }, null);
        if (result.status === 429) {
          assert.ok(Number(result.headers.get("retry-after")) > 0); limited = true; break;
        }
        assert.equal(result.status, 400);
      }
      assert.ok(limited);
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
