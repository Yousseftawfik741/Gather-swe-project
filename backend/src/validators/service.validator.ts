
import { z } from "zod";

export const serviceCategories = [
  "CATERING",
  "PHOTOGRAPHY",
  "DECORATION",
  "ENTERTAINMENT",
  "EVENT_PLANNING",
  "SOUND_LIGHTING",
  "OTHER",
] as const;

export const serviceEventTypes = [
  "WEDDING",
  "BIRTHDAY",
  "ENGAGEMENT",
  "BUSINESS",
  "CONFERENCE",
  "GRADUATION",
  "OTHER",
] as const;

const MAX_DATABASE_INT = 2147483647;
const MAX_SERVICE_PRICE = 9999999999.99;

const priceSchema = z
  .number()
  .finite()
  .nonnegative()
  .max(MAX_SERVICE_PRICE)
  .refine(
    (value) => /^\d+(\.\d{1,2})?$/.test(value.toString()),
    { message: "Price must have at most two decimal places" },
  );

const currencySchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{3}$/, {
    message: "Currency must contain three letters",
  })
  .transform((value) => value.toUpperCase());

export const supportedEventTypesSchema = z
  .array(z.enum(serviceEventTypes))
  .max(serviceEventTypes.length)
  .refine(
    (types) => new Set(types).size === types.length,
    { message: "Duplicate event types are not allowed" },
  );

const serviceFields = {
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().min(1).max(3000),
  category: z.enum(serviceCategories),
  supportedEventTypes: supportedEventTypesSchema,
  price: priceSchema,
  currency: currencySchema,
};

export const createServiceSchema = z.strictObject({
  ...serviceFields,
  supportedEventTypes: supportedEventTypesSchema.default([]),
  currency: currencySchema.default("EGP"),
});

export const updateServiceSchema = z
  .strictObject(serviceFields)
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one service field must be provided" },
  );

export const serviceIdSchema = z.uuid();

export const serviceParamsSchema = z.strictObject({
  serviceId: serviceIdSchema,
});

const packageFields = {
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(3000).nullable().optional(),
  price: priceSchema,
  currency: currencySchema,
  durationMinutes: z
    .number()
    .int()
    .positive()
    .max(MAX_DATABASE_INT)
    .nullable()
    .optional(),
};

export const createServicePackageSchema = z.strictObject({
  ...packageFields,
  currency: currencySchema.default("EGP"),
});

export const updateServicePackageSchema = z
  .strictObject(packageFields)
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one package field must be provided" },
  );

export const servicePackageParamsSchema = z.strictObject({
  serviceId: serviceIdSchema,
  packageId: z.uuid(),
});

export const supportedEventTypesUpdateSchema = z.strictObject({
  supportedEventTypes: supportedEventTypesSchema,
});

export const updateServiceEventTypesSchema =
  supportedEventTypesUpdateSchema;

export type CreateServiceInput = z.infer<typeof createServiceSchema>;
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>;
export type CreateServicePackageInput = z.infer<
  typeof createServicePackageSchema
>;
export type UpdateServicePackageInput = z.infer<
  typeof updateServicePackageSchema
>;
