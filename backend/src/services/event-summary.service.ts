import type { Prisma } from "../generated/prisma/client";
import { calculateBudget } from "./event-budget.service";
import { PlanningError, guestStats, checklistTasks, checklistProgress } from "./event-planning.service";
import { attendanceHistory } from "./guest-invitation.service";

export async function eventSummary(tx: Prisma.TransactionClient, eventId: string, ownerId: string) {
  const event = await tx.event.findFirst({ where: { id: eventId, ownerId }, select: {
    id: true, title: true, description: true, type: true, status: true, startDate: true, endDate: true, timeZone: true,
    city: true, address: true, externalVenueName: true, externalVenueAddress: true, externalVenueCity: true,
    guestCount: true, planningDetails: { select: { id: true } }
  } });
  if (!event) throw new PlanningError("Event not found", 404);
  const { planningDetails, ...eventData } = event;
  const detailsId = planningDetails?.id;
  const bookings = await tx.booking.findMany({ where: { eventId }, select: {
    id: true, venueId: true, servicePackageId: true, serviceDurationMinutes: true, scheduledAt: true, status: true, totalPrice: true, currency: true
  }, orderBy: [{ scheduledAt: "asc" }, { id: "asc" }] });
  return {
    event: eventData,
    budget: await calculateBudget(tx, eventId, ownerId),
    bookings: bookings.map(b => ({ ...b, totalPrice: b.totalPrice.toFixed(2) })),
    guests: await guestStats(tx, detailsId, event.guestCount),
    attendance: (await attendanceHistory(tx, detailsId)).map(({ guestId, checkedInAt, guest }) => ({ guestId, checkedInAt, guestName: guest.name })),
    checklist: { progress: await checklistProgress(tx, detailsId), tasks: (await checklistTasks(tx, detailsId)).map(t => ({
      id: t.id, title: t.title, description: t.description, dueAt: t.dueAt, position: t.position, completedAt: t.completedAt
    })) }
  };
}
