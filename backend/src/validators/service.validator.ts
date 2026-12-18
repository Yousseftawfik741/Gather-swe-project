
import { z } from "zod";

export const supportedEventTypesSchema = z
  .array(
    z.enum([
      "WEDDING",
      "BIRTHDAY",
      "ENGAGEMENT",
      "BUSINESS",
      "CONFERENCE",
      "GRADUATION",
      "OTHER",
    ])
  )
  .max(7)
  .refine(
    (types) => new Set(types).size === types.length,
    {
      message: "Duplicate event types are not allowed",
    }
  );

export const updateServiceEventTypesSchema = z.strictObject({
  supportedEventTypes: supportedEventTypesSchema,
});

export type UpdateServiceEventTypesInput = z.infer<
  typeof updateServiceEventTypesSchema
>;
