import { z } from "zod";

export const selectionIdSchema = z.uuid();

const resourceFields = {
  venueId: z.uuid().optional(),
  venuePackageId: z.uuid().optional(),
  servicePackageId: z.uuid().optional()
};

const scheduledAtSchema = z.iso.datetime({
  offset: true
}).nullable().optional();

function countResources(data: {
  venueId?: string;
  venuePackageId?: string;
  servicePackageId?: string;
}) {
  return [
    data.venueId,
    data.venuePackageId,
    data.servicePackageId
  ].filter(Boolean).length;
}

export const createEventSelectionSchema = z.object({
  ...resourceFields,
  scheduledAt: scheduledAtSchema
}).strict().refine(
  (data) => countResources(data) === 1,
  {
    message: "Select exactly one marketplace resource",
    path: ["venueId"]
  }
);

export const updateEventSelectionSchema = z.object({
  ...resourceFields,
  scheduledAt: scheduledAtSchema
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  {
    message: "At least one field must be provided"
  }
).refine(
  (data) => countResources(data) <= 1,
  {
    message: "Select at most one marketplace resource",
    path: ["venueId"]
  }
);

export const rebookEventSelectionSchema = z.object({
  scheduledAt: scheduledAtSchema
}).strict();

export const submitEventSelectionsSchema = z.object({
  selectionIds: z.array(z.uuid()).min(1).max(50),
  reviewFingerprint: z.string().regex(/^[a-f0-9]{64}$/)
}).strict().refine(
  (data) => new Set(data.selectionIds).size === data.selectionIds.length,
  {
    message: "Duplicate selection IDs are not allowed",
    path: ["selectionIds"]
  }
);

export type CreateEventSelectionInput = z.infer<
  typeof createEventSelectionSchema
>;

export type UpdateEventSelectionInput = z.infer<
  typeof updateEventSelectionSchema
>;

export type RebookEventSelectionInput = z.infer<
  typeof rebookEventSelectionSchema
>;

export type SubmitEventSelectionsInput = z.infer<
  typeof submitEventSelectionsSchema
>;