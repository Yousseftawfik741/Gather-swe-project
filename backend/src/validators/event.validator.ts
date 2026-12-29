import { z } from "zod";
import { EventType } from "../generated/prisma/enums";

export const eventIdSchema = z.uuid();

export const eventSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),

  description: z.string().trim().min(1).nullable().optional(),

  guestCount: z.number().int().nonnegative().max(2147483647).nullable().optional(),
  type: z.enum(EventType),

  startDate: z.iso.datetime({ offset: true }),

  endDate: z.iso.datetime({ offset: true }).nullable().optional(),

  timeZone: z.string().trim().min(1, "Time zone is required").refine(
    (value) => {
      try {
        new Intl.DateTimeFormat("en-US", {
          timeZone: value
        });
        return true;
      } catch {
        return false;
      }
    },
    "Invalid time zone"
  ),

  city: z.string().trim().min(1).nullable().optional(),

  address: z.string().trim().min(1).nullable().optional(),

  externalVenueName: z.string().trim().min(1).nullable().optional(),

  externalVenueAddress: z.string().trim().min(1).nullable().optional(),

  externalVenueCity: z.string().trim().min(1).nullable().optional()
}).strict().refine(
  data => Date.parse(data.startDate) > Date.now(),
  { message: "Event start must be in the future", path: ["startDate"] }
).refine(
  (data) => {
    if (!data.endDate) {
      return true;
    }

    return new Date(data.endDate) > new Date(data.startDate);
  },
  {
    message: "End date must be after start date",
    path: ["endDate"]
  }
);

export type EventInput = z.infer<typeof eventSchema>;
