
import { z } from "zod";

export const venueTypes = [
  "HOTEL",
  "WEDDING_HALL",
  "GARDEN",
  "CONFERENCE_HALL",
  "RESTAURANT",
  "OTHER",
  "BEACH_RESORT",
  "OUTDOOR",
] as const;

export const supportedEventTypes = [
  "WEDDING",
  "BIRTHDAY",
  "ENGAGEMENT",
  "BUSINESS",
  "CONFERENCE",
  "GRADUATION",
  "OTHER",
] as const;

export const venueSortOptions = [
  "newest",
  "oldest",
  "price_asc",
  "price_desc",
  "capacity_asc",
  "capacity_desc",
  "name_asc",
  "name_desc",
] as const;

const MAX_DATABASE_INT = 2147483647;
const MAX_VENUE_PRICE = 9999999999.99;

const venuePriceSchema = z
  .number()
  .finite()
  .nonnegative()
  .max(MAX_VENUE_PRICE)
  .refine(
    (value) =>
      /^\d+(\.\d{1,2})?$/.test(value.toString()),
    {
      message: "Price must have at most two decimal places",
    },
  );

const venueCapacitySchema = z
  .number()
  .int()
  .positive()
  .max(MAX_DATABASE_INT);

const currencySchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{3}$/, {
    message: "Currency must contain three letters",
  })
  .transform((value) => value.toUpperCase());

const supportedEventTypesSchema = z
  .array(z.enum(supportedEventTypes))
  .max(supportedEventTypes.length)
  .refine(
    (types) => new Set(types).size === types.length,
    {
      message: "Supported event types must be unique",
    },
  );

const venueFields = {
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().min(1).max(3000),
  type: z.enum(venueTypes),
  supportedEventTypes: supportedEventTypesSchema,
  address: z.string().trim().min(3).max(500),
  city: z.string().trim().min(2).max(100),
  capacity: venueCapacitySchema,
  price: venuePriceSchema,
  currency: currencySchema,
};

export const createVenueSchema = z
  .object({
    ...venueFields,
    supportedEventTypes: supportedEventTypesSchema.default([]),
    currency: currencySchema.default("EGP"),
  })
  .strict();

export const updateVenueSchema = z
  .object(venueFields)
  .partial()
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: "At least one venue field must be provided",
    },
  );

export const venueIdSchema = z.uuid();

export const venueImageIdSchema = z.uuid();

export const venueParamsSchema = z
  .object({
    venueId: venueIdSchema,
  })
  .strict();

export const venueImageParamsSchema = z
  .object({
    venueId: venueIdSchema,
    imageId: venueImageIdSchema,
  })
  .strict();

const positiveIntegerQuerySchema = (
  maximum: number,
) =>
  z
    .string()
    .regex(/^[1-9]\d*$/, {
      message: "Value must be a positive integer",
    })
    .transform(Number)
    .pipe(
      z.number().int().positive().max(maximum),
    );

const priceQuerySchema = z
  .string()
  .regex(/^\d+(\.\d{1,2})?$/, {
    message: "Invalid price format",
  })
  .transform(Number)
  .pipe(venuePriceSchema);

export const listVenuesQuerySchema = z
  .object({
    page: positiveIntegerQuerySchema(100000)
      .optional()
      .transform((value) => value ?? 1),

    limit: positiveIntegerQuerySchema(50)
      .optional()
      .transform((value) => value ?? 12),

    search: z.string().trim().max(150).optional(),

    city: z.string().trim().max(100).optional(),

    type: z.enum(venueTypes).optional(),

    supportedEventType: z
      .enum(supportedEventTypes)
      .optional(),

    minPrice: priceQuerySchema.optional(),

    maxPrice: priceQuerySchema.optional(),

    minCapacity: positiveIntegerQuerySchema(
      MAX_DATABASE_INT,
    ).optional(),

    maxCapacity: positiveIntegerQuerySchema(
      MAX_DATABASE_INT,
    ).optional(),

    sort: z.enum(venueSortOptions).default("newest"),
  })
  .strict()
  .superRefine((data, context) => {
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      context.addIssue({
        code: "custom",
        path: ["maxPrice"],
        message:
          "Maximum price must be greater than or equal to minimum price",
      });
    }

    if (
      data.minCapacity !== undefined &&
      data.maxCapacity !== undefined &&
      data.minCapacity > data.maxCapacity
    ) {
      context.addIssue({
        code: "custom",
        path: ["maxCapacity"],
        message:
          "Maximum capacity must be greater than or equal to minimum capacity",
      });
    }
  });

const venueImageUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .url()
  .refine(
    (value) => {
      try {
        const url = new URL(value);

        return (
          (url.protocol === "http:" ||
            url.protocol === "https:") &&
          url.username === "" &&
          url.password === ""
        );
      } catch {
        return false;
      }
    },
    {
      message:
        "Image URL must use HTTP or HTTPS without embedded credentials",
    },
  );

const venueImageFields = {
  url: venueImageUrlSchema,
  altText: z.string().trim().max(300).optional(),
  isPrimary: z.boolean(),
  sortOrder: z
    .number()
    .int()
    .min(0)
    .max(MAX_DATABASE_INT),
};

export const createVenueImageSchema = z
  .object({
    ...venueImageFields,
    isPrimary: venueImageFields.isPrimary.default(false),
    sortOrder: venueImageFields.sortOrder.default(0),
  })
  .strict();

export const updateVenueImageSchema = z
  .object(venueImageFields)
  .partial()
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: "At least one image field must be provided",
    },
  );

export type CreateVenueInput = z.infer<
  typeof createVenueSchema
>;

export type UpdateVenueInput = z.infer<
  typeof updateVenueSchema
>;

export type ListVenuesQuery = z.infer<
  typeof listVenuesQuerySchema
>;

export type VenueSortOption = z.infer<
  typeof listVenuesQuerySchema
>["sort"];

export type CreateVenueImageInput = z.infer<
  typeof createVenueImageSchema
>;

export type UpdateVenueImageInput = z.infer<
  typeof updateVenueImageSchema
>;
