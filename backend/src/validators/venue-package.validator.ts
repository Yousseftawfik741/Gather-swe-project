import { z } from "zod";

export const venuePackageIdSchema = z.uuid();

const nameSchema = z.string().trim().min(1).max(200);
const descriptionSchema = z.string().trim().min(1).max(2000).nullable();
const priceSchema = z.string().regex(
  /^(?:0|[1-9][0-9]{0,9})(?:\.[0-9]{1,2})?$/,
  "Price must be a nonnegative decimal string with at most two decimal places"
);
const servicePackageIdsSchema = z.array(z.uuid()).max(50).refine(
  (ids) => new Set(ids).size === ids.length,
  "Duplicate service package IDs are not allowed"
);

export const createVenuePackageSchema = z.object({
  name: nameSchema,
  description: descriptionSchema.optional(),
  price: priceSchema,
  servicePackageIds: servicePackageIdsSchema
}).strict();

export const updateVenuePackageSchema = z.object({
  name: nameSchema.optional(),
  description: descriptionSchema.optional(),
  price: priceSchema.optional(),
  servicePackageIds: servicePackageIdsSchema.optional(),
  isActive: z.boolean().optional()
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  "At least one field must be provided"
);

export type CreateVenuePackageInput = z.infer<typeof createVenuePackageSchema>;
export type UpdateVenuePackageInput = z.infer<typeof updateVenuePackageSchema>;
