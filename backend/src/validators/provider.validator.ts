import { z } from "zod";

export const createProviderSchema = z.strictObject({
  businessName: z.string().trim().min(2).max(150),
  description: z.string().trim().max(2000).optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(500).optional(),
});

export const updateProviderSchema = createProviderSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one provider field is required",
  });

export const providerStatusSchema = z.enum([
  "PENDING",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
]);

export const updateProviderStatusSchema = z.strictObject({
  status: providerStatusSchema,
  reason: z.string().trim().min(1).max(500).optional(),
});

export const providerIdSchema = z.string().uuid();

const paginationNumber = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.number().int().positive());

export const providerPaginationSchema = z.strictObject({
  page: paginationNumber
    .pipe(z.number().max(100000))
    .optional()
    .default(1),
  limit: paginationNumber
    .pipe(z.number().max(100))
    .optional()
    .default(20),
});

export const providerVenueQuerySchema =
  providerPaginationSchema.extend({
    isActive: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
  });

export type CreateProviderInput = z.infer<
  typeof createProviderSchema
>;

export type ProviderStatus = z.infer<
  typeof providerStatusSchema
>;

export type ProviderPaginationInput = z.infer<
  typeof providerPaginationSchema
>;