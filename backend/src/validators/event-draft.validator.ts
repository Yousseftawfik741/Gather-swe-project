import { z } from "zod";
import { eventSchema } from "./event.validator";

export const eventDraftIdSchema = z.uuid();

export const eventDraftSchema = z.object({
  ...eventSchema.shape,
  guestCount: z.number().int().nonnegative().max(2147483647).nullable(),
  plannedBudget: z.number().nonnegative().max(9999999999.99).multipleOf(0.01).nullable(),
  externalVenueName: z.string().trim().min(1).nullable(),
  externalVenueAddress: z.string().trim().min(1).nullable(),
  externalVenueCity: z.string().trim().min(1).nullable()
}).partial().strict().refine(
  (data) => {
    if (!data.startDate || !data.endDate) {
      return true;
    }

    return new Date(data.endDate) > new Date(data.startDate);
  },
  {
    message: "End date must be after start date",
    path: ["endDate"]
  }
);

export const eventDraftUpdateSchema = eventDraftSchema.refine(
  (data) => Object.keys(data).length > 0,
  {
    message: "At least one field must be provided"
  }
);

export type EventDraftInput = z.infer<typeof eventDraftSchema>;

export type EventDraftUpdateInput = z.infer<
  typeof eventDraftUpdateSchema
>;

export const eventDraftCompletionSchema = eventSchema;

export type EventDraftCompletionInput = z.infer<
  typeof eventDraftCompletionSchema
>;