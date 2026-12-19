import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "../generated/prisma/client";
import { PlanningError, requireGuest } from "./event-planning.service";

const DAY = 86400000;
const digest = (token: string) => createHash("sha256").update(token, "utf8").digest("hex");
const credential = () => randomBytes(32).toString("base64url");
const invitationSelect = {
  id: true, guestId: true, status: true, createdAt: true, expiresAt: true, respondedAt: true, revokedAt: true
} satisfies Prisma.GuestInvitationSelect;
const eventSelect = { id: true, title: true, startDate: true, endDate: true, timeZone: true, status: true } satisfies Prisma.EventSelect;
type GuestEvent = Prisma.EventGetPayload<{ select: typeof eventSelect }>;

function eventDeadline(event: GuestEvent) {
  return new Date((event.endDate?.getTime() ?? event.startDate.getTime() + DAY) + DAY);
}
function activeEvent(event: GuestEvent, now: Date) {
  if (event.status === "CANCELLED" || event.status === "COMPLETED" || eventDeadline(event) <= now) {
    throw new PlanningError("Event is no longer open for invitations or check-in", 409);
  }
}
async function eventFor(tx: Prisma.TransactionClient, eventId: string, ownerId: string) {
  const event = await tx.event.findFirst({ where: { id: eventId, ownerId }, select: eventSelect });
  if (!event) throw new PlanningError("Event not found", 404);
  return event;
}
export async function issueInvitation(tx: Prisma.TransactionClient, eventId: string, detailsId: string, ownerId: string, guestId: string) {
  const event = await eventFor(tx, eventId, ownerId);
  const guest = await requireGuest(tx, detailsId, guestId);
  const previous = await tx.guestInvitation.findFirst({ where: { guestId }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
  const now = new Date();
  activeEvent(event, now);
  if (previous && previous.createdAt >= now) throw new PlanningError("Invitation issuance conflict. Retry shortly", 409);
  if (guest.checkIn) throw new PlanningError("Checked-in guest cannot receive a replacement invitation", 409);
  await tx.guestInvitation.updateMany({
    where: { guestId, status: "PENDING", expiresAt: { lte: now } },
    data: { status: "EXPIRED" }
  });
  await tx.guestInvitation.updateMany({
    where: { guestId, status: "PENDING" }, data: { status: "REVOKED", revokedAt: now }
  });
  await tx.eventGuest.update({
    where: { id: guestId }, data: { rsvpStatus: "PENDING", qrTokenHash: null, qrIssuedAt: null, qrExpiresAt: null }
  });
  const token = credential();
  const invitation = await tx.guestInvitation.create({
    data: { guestId, issuedById: ownerId, tokenHash: digest(token), createdAt: now,
      expiresAt: new Date(Math.min(now.getTime() + 7 * DAY, eventDeadline(event).getTime())) },
    select: invitationSelect
  });
  return { ...invitation, token };
}

export async function invitationHistory(tx: Prisma.TransactionClient, detailsId: string, guestId: string) {
  const guest = await tx.eventGuest.findFirst({ where: { id: guestId, planningDetailsId: detailsId }, select: { id: true } });
  if (!guest) throw new PlanningError("Guest not found", 404);
  const rows = await tx.guestInvitation.findMany({ where: { guestId }, select: invitationSelect, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
  const now = new Date();
  return rows.map(row => ({ ...row, status: row.status === "PENDING" && row.expiresAt <= now ? "EXPIRED" : row.status }));
}

export async function revokeInvitation(tx: Prisma.TransactionClient, detailsId: string, guestId: string, invitationId: string) {
  await requireGuest(tx, detailsId, guestId);
  const invitation = await tx.guestInvitation.findFirst({ where: { id: invitationId, guestId }, select: invitationSelect });
  if (!invitation) throw new PlanningError("Invitation not found", 404);
  if (invitation.status === "REVOKED") return invitation;
  if (invitation.status !== "PENDING") throw new PlanningError("Only pending invitations can be revoked", 409);
  const now = new Date();
  return tx.guestInvitation.update({ where: { id: invitationId },
    data: invitation.expiresAt <= now ? { status: "EXPIRED" } : { status: "REVOKED", revokedAt: now },
    select: invitationSelect });
}

async function publicInvitation(tx: Prisma.TransactionClient, token: string) {
  const row = await tx.guestInvitation.findUnique({
    where: { tokenHash: digest(token) },
    select: { ...invitationSelect, guest: { select: { id: true, name: true, archivedAt: true, rsvpStatus: true,
      planningDetails: { select: { event: { select: eventSelect } } } } } }
  });
  const now = new Date();
  if (!row || row.guest.archivedAt || !row.guest.planningDetails.event ||
      row.expiresAt <= now || row.status === "REVOKED" || row.status === "EXPIRED") {
    throw new PlanningError("Invitation is invalid or no longer available", 404);
  }
  const event = row.guest.planningDetails.event;
  if (event.status === "CANCELLED" || event.status === "COMPLETED" || eventDeadline(event) <= now) {
    throw new PlanningError("Invitation is invalid or no longer available", 404);
  }
  const latest = await tx.guestInvitation.findFirst({
    where: { guestId: row.guestId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { id: true }
  });
  if (latest?.id !== row.id) throw new PlanningError("Invitation is invalid or no longer available", 404);
  return { row, event, now };
}

function publicPayload(row: { guest: { name: string }; expiresAt: Date; status: string }, event: GuestEvent) {
  return { guestName: row.guest.name, eventTitle: event.title, startDate: event.startDate, endDate: event.endDate,
    timeZone: event.timeZone, rsvpStatus: row.status, expiresAt: row.expiresAt };
}

export async function getPublicInvitation(tx: Prisma.TransactionClient, token: string) {
  const { row, event } = await publicInvitation(tx, token);
  return publicPayload(row, event);
}

export async function respondInvitation(tx: Prisma.TransactionClient, token: string, response: "ACCEPTED" | "DECLINED") {
  const { row, event, now } = await publicInvitation(tx, token);
  if (row.status === response) return publicPayload(row, event);
  if (row.status !== "PENDING") throw new PlanningError("Invitation has already been answered", 409);
  await tx.guestInvitation.update({ where: { id: row.id }, data: { status: response, respondedAt: now } });
  await tx.eventGuest.update({ where: { id: row.guestId }, data: {
    rsvpStatus: response, qrTokenHash: null, qrIssuedAt: null, qrExpiresAt: null
  } });
  return publicPayload({ ...row, status: response }, event);
}

export async function issueQr(tx: Prisma.TransactionClient, eventId: string, detailsId: string, ownerId: string, guestId: string) {
  const event = await eventFor(tx, eventId, ownerId);
  const guest = await requireGuest(tx, detailsId, guestId);
  const now = new Date();
  activeEvent(event, now);
  if (guest.checkIn) throw new PlanningError("Guest has already checked in", 409);
  if (guest.rsvpStatus !== "ACCEPTED") throw new PlanningError("An accepted RSVP is required", 409);
  const token = credential();
  const expiresAt = eventDeadline(event);
  await tx.eventGuest.update({ where: { id: guestId }, data: { qrTokenHash: digest(token), qrIssuedAt: now, qrExpiresAt: expiresAt } });
  return { guestId, token, issuedAt: now, expiresAt };
}

export async function recordCheckIn(tx: Prisma.TransactionClient, eventId: string, detailsId: string, ownerId: string, token: string) {
  const event = await eventFor(tx, eventId, ownerId);
  const now = new Date();
  activeEvent(event, now);
  const guest = await tx.eventGuest.findFirst({
    where: { planningDetailsId: detailsId, qrTokenHash: digest(token), qrExpiresAt: { gt: now }, archivedAt: null, rsvpStatus: "ACCEPTED" },
    select: { id: true, name: true, checkIn: { select: { id: true } } }
  });
  if (!guest) throw new PlanningError("Check-in credential is invalid or expired", 404);
  if (guest.checkIn) throw new PlanningError("Guest has already checked in", 409);
  const checkIn = await tx.guestCheckIn.create({
    data: { guestId: guest.id, recordedById: ownerId, checkedInAt: now },
    select: { id: true, guestId: true, checkedInAt: true }
  });
  return { ...checkIn, guestName: guest.name };
}

export async function attendanceHistory(tx: Prisma.TransactionClient, detailsId: string | undefined) {
  if (!detailsId) return [];
  return tx.guestCheckIn.findMany({ where: { guest: { planningDetailsId: detailsId } },
    select: { id: true, guestId: true, checkedInAt: true, recordedById: true, guest: { select: { name: true } } },
    orderBy: [{ checkedInAt: "asc" }, { id: "asc" }] });
}
