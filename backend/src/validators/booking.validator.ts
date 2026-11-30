import { z } from "zod";

export const bookingIdSchema = z.uuid();

export const createBookingSchema = z.object({
  eventId: z.uuid(),
  venueId: z.uuid().optional(),
  servicePackageId: z.uuid().optional(),
  scheduledAt: z.iso.datetime({ offset: true })
}).strict().refine(
  (data) => Boolean(data.venueId) !== Boolean(data.servicePackageId),
  {
    message: "Select exactly one venue or service package",
    path: ["venueId"]
  }
);

export const bookingStatusSchema = z.object({
  status: z.enum(["CONFIRMED", "REJECTED"])
}).strict();

export const cancellationRequestSchema = z.object({
  reason: z.string().trim().min(1).max(1000).optional()
}).strict();

export const cancellationResponseSchema = z.object({
  status: z.enum(["PROVIDER_REJECTED", "COMPLETED"]),
  providerResponse: z.string().trim().min(1).max(1000).optional()
}).strict();

export type CreateBookingInput = z.infer<typeof createBookingSchema>;