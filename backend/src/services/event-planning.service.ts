import { prisma } from "../config/database";
import type { Prisma } from "../generated/prisma/client";
import { getMissingChecklistDefaults, getChecklistProgress } from "../utils/event-checklist-templates";
import { buildGuestCsv, GuestCsvError, type GuestCsvImportRow } from "../utils/guest-csv";

export type PlanningKind = "event" | "draft";
export class PlanningError extends Error {
  constructor(message: string, public statusCode: number) { super(message); }
}
export const guestSelect = {
  id: true, name: true, email: true, phone: true, groupId: true,
  group: { select: { id: true, name: true, archivedAt: true } },
  rsvpStatus: true, archivedAt: true, createdAt: true, updatedAt: true,
  checkIn: { select: { checkedInAt: true } }
} satisfies Prisma.EventGuestSelect;

export async function planningTransaction<T>(run: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let i = 0; i < 5; i++) {
    try { return await prisma.$transaction(run, { isolationLevel: "Serializable" }); }
    catch (e) {
      const code = (typeof e === "object" && e !== null && "code" in e) ? e.code : undefined;
      const retry = code === "P2034" || code === "P2002" ||
        (e instanceof Error && e.name === "DriverAdapterError" && e.message === "TransactionWriteConflict");
      if (!retry) throw e;
      if (i === 4) throw new PlanningError("Conflicting planning operation", 409);
      await new Promise(resolve => setTimeout(resolve, 30 * (i + 1)));
    }
  }
  throw new PlanningError("Conflicting planning operation", 409);
}

export async function ownedPlanning(tx: Prisma.TransactionClient, kind: PlanningKind, id: string, ownerId: string, write: boolean) {
  if (kind === "event") {
    const parent = await tx.event.findFirst({ where: { id, ownerId }, include: { planningDetails: true, sourceDraft: { select: { id: true, ownerId: true } } } });
    if (!parent) throw new PlanningError("Event not found", 404);
    if (write && ["CANCELLED", "COMPLETED"].includes(parent.status)) throw new PlanningError("Finalized event is read-only", 409);
    const details = parent.planningDetails ?? (write ? await tx.eventPlanningDetails.create({
      data: { eventId: id, originDraftId: parent.sourceDraft?.ownerId === ownerId ? parent.sourceDraft.id : null }
    }) : null);
    return { details, type: parent.type, guestCount: parent.guestCount };
  }
  const parent = await tx.eventDraft.findFirst({ where: { id, ownerId }, include: { planningDetails: true, historicalPlanningDetails: true } });
  if (!parent) throw new PlanningError("Event draft not found", 404);
  if (write && parent.completedAt) throw new PlanningError("Completed draft is read-only", 409);
  const details = parent.completedAt
    ? (parent.historicalPlanningDetails?.eventId === parent.completedEventId ? parent.historicalPlanningDetails : null)
    : parent.planningDetails ?? (write ? await tx.eventPlanningDetails.create({ data: { eventDraftId: id, originDraftId: id } }) : null);
  return { details, type: parent.type, guestCount: parent.guestCount };
}

export async function requireGroup(tx: Prisma.TransactionClient, planningDetailsId: string, id: string) {
  const group = await tx.guestGroup.findFirst({ where: { id, planningDetailsId, archivedAt: null } });
  if (!group) throw new PlanningError("Active guest group not found", 404);
  return group;
}
export async function requireGuest(tx: Prisma.TransactionClient, planningDetailsId: string, id: string) {
  const guest = await tx.eventGuest.findFirst({ where: { id, planningDetailsId, archivedAt: null }, include: { checkIn: true } });
  if (!guest) throw new PlanningError("Active guest not found", 404);
  return guest;
}
export async function archiveGuest(tx: Prisma.TransactionClient, planningDetailsId: string, id: string) {
  const guest = await requireGuest(tx, planningDetailsId, id);
  if (guest.checkIn) throw new PlanningError("Checked-in guest cannot be archived", 409);
  const now = new Date();
  await tx.guestInvitation.updateMany({ where: { guestId: id, status: "PENDING" }, data: { status: "REVOKED", revokedAt: now } });
  return tx.eventGuest.update({ where: { id }, data: { archivedAt: now, qrTokenHash: null, qrIssuedAt: null, qrExpiresAt: null }, select: guestSelect });
}
export async function guestStats(tx: Prisma.TransactionClient, planningDetailsId: string | undefined, plannedGuestCount: number | null) {
  const guests = planningDetailsId ? await tx.eventGuest.findMany({ where: { planningDetailsId, archivedAt: null }, select: { rsvpStatus: true, checkIn: { select: { id: true } } } }) : [];
  const groupCount = planningDetailsId ? await tx.guestGroup.count({ where: { planningDetailsId, archivedAt: null } }) : 0;
  return { plannedGuestCount, total: guests.length, groupCount, pending: guests.filter(g => g.rsvpStatus === "PENDING").length,
    accepted: guests.filter(g => g.rsvpStatus === "ACCEPTED").length, declined: guests.filter(g => g.rsvpStatus === "DECLINED").length,
    checkedIn: guests.filter(g => !!g.checkIn).length };
}
export async function importGuests(tx: Prisma.TransactionClient, planningDetailsId: string, rows: GuestCsvImportRow[]) {
  const groups = await tx.guestGroup.findMany({ where: { planningDetailsId, archivedAt: null } });
  const map = new Map(groups.map(g => [g.name.toLowerCase(), g.id]));
  const issues = rows.filter(r => r.groupName && !map.has(r.groupName.toLowerCase())).map(r => ({ row: r.row, field: "group", message: "Active group not found" }));
  if (issues.length) throw new GuestCsvError(issues);
  const created = await tx.eventGuest.createMany({ data: rows.map(r => ({ planningDetailsId, name: r.name, email: r.email, phone: r.phone,
    groupId: r.groupName ? map.get(r.groupName.toLowerCase())! : null })) });
  return { importedCount: created.count };
}
export async function exportGuests(tx: Prisma.TransactionClient, planningDetailsId: string | undefined, includeContacts: boolean) {
  const guests = planningDetailsId ? await tx.eventGuest.findMany({ where: { planningDetailsId, archivedAt: null }, select: guestSelect, orderBy: [{ name: "asc" }, { id: "asc" }] }) : [];
  return buildGuestCsv(guests.map(g => ({ name: g.name, email: g.email, phone: g.phone, groupName: g.group?.name ?? null, rsvpStatus: g.rsvpStatus, checkedInAt: g.checkIn?.checkedInAt ?? null })), { includeContacts });
}
export async function checklistTasks(tx: Prisma.TransactionClient, planningDetailsId: string | undefined, includeArchived = false) {
  return planningDetailsId ? tx.eventChecklistTask.findMany({ where: { planningDetailsId, ...(includeArchived ? {} : { archivedAt: null }) }, orderBy: [{ position: "asc" }, { id: "asc" }] }) : [];
}
export async function initializeChecklist(tx: Prisma.TransactionClient, planningDetailsId: string, type: Parameters<typeof getMissingChecklistDefaults>[0]) {
  const existing = await checklistTasks(tx, planningDetailsId, true);
  const defaults = getMissingChecklistDefaults(type, existing.map(t => t.templateKey));
  const max = Math.max(-1, ...existing.map(t => t.position));
  if (max + defaults.length > 2147483647) throw new PlanningError("Checklist position limit reached", 409);
  if (defaults.length) await tx.eventChecklistTask.createMany({ data: defaults.map((t, i) => ({ ...t, planningDetailsId, position: max + i + 1 })) });
  return { initializedCount: defaults.length, tasks: await checklistTasks(tx, planningDetailsId) };
}
export async function checklistProgress(tx: Prisma.TransactionClient, planningDetailsId: string | undefined) {
  return getChecklistProgress(await checklistTasks(tx, planningDetailsId, true));
}
