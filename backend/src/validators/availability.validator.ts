import { z } from "zod";

export const availabilityIdSchema = z.uuid();

export const availabilityTimeZoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .refine(
    (value) => {
      try {
        new Intl.DateTimeFormat("en-US", {
          timeZone: value
        }).format(new Date());

        return true;
      } catch {
        return false;
      }
    },
    {
      message: "Invalid timezone"
    }
  );

export const weeklyAvailabilitySchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(1).max(1440)
  })
  .strict()
  .refine(
    (data) => data.startMinute < data.endMinute,
    {
      message: "End time must be after start time",
      path: ["endMinute"]
    }
  );

export const weeklyAvailabilityListSchema = z
  .array(weeklyAvailabilitySchema)
  .max(100)
  .superRefine((windows, context) => {
    for (let i = 0; i < windows.length; i++) {
      for (let j = i + 1; j < windows.length; j++) {
        const first = windows[i];
        const second = windows[j];

        if (
          first.dayOfWeek === second.dayOfWeek &&
          first.startMinute < second.endMinute &&
          first.endMinute > second.startMinute
        ) {
          context.addIssue({
            code: "custom",
            message: "Weekly availability windows must not overlap",
            path: [j]
          });
        }
      }
    }
  });

export const updateWeeklyAvailabilitySchema = z
  .object({
    timeZone: availabilityTimeZoneSchema,
    windows: weeklyAvailabilityListSchema
  })
  .strict();

export const availabilityExceptionSchema = z
  .object({
    startAt: z.iso.datetime({ offset: true }),
    endAt: z.iso.datetime({ offset: true }),
    isAvailable: z.boolean()
  })
  .strict()
  .refine(
    (data) =>
      new Date(data.startAt).getTime() <
      new Date(data.endAt).getTime(),
    {
      message: "Exception end time must be after start time",
      path: ["endAt"]
    }
  );

export const availabilityQuerySchema = z
  .object({
    startAt: z.iso.datetime({ offset: true }),
    endAt: z.iso.datetime({ offset: true }),
    servicePackageId: z.uuid().optional()
  })
  .strict()
  .superRefine((data, context) => {
    const start = new Date(data.startAt).getTime();
    const end = new Date(data.endAt).getTime();

    if (end <= start) {
      context.addIssue({
        code: "custom",
        message: "End time must be after start time",
        path: ["endAt"]
      });
    }

    if (end - start > 31 * 24 * 60 * 60 * 1000) {
      context.addIssue({
        code: "custom",
        message: "Availability query cannot exceed 31 days",
        path: ["endAt"]
      });
    }
  });

export type WeeklyAvailabilityInput = z.infer<
  typeof weeklyAvailabilitySchema
>;

export type UpdateWeeklyAvailabilityInput = z.infer<
  typeof updateWeeklyAvailabilitySchema
>;

export type AvailabilityExceptionInput = z.infer<
  typeof availabilityExceptionSchema
>;

export type AvailabilityQueryInput = z.infer<
  typeof availabilityQuerySchema
>;