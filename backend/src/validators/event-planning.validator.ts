import { z } from "zod";

const name = z.string().trim().min(1).max(200);
const email = z.string().trim().max(254).email().nullable().optional();
const phone = z.string().trim().min(1).max(40).regex(/^\+?[0-9().\s-]+$/).nullable().optional();
export const groupSchema = z.object({ name: name.max(100) }).strict();
export const guestSchema = z.object({ name, email, phone, groupId: z.uuid().nullable().optional() }).strict();
export const guestUpdateSchema = guestSchema.partial().refine(v => Object.keys(v).length > 0);
const flag = z.enum(["true", "false"]).transform(v => v === "true").optional();
export const listSchema = z.object({ includeArchived: flag }).strict();
export const guestListSchema = listSchema.extend({
  groupId: z.uuid().optional(),
  rsvpStatus: z.enum(["PENDING", "ACCEPTED", "DECLINED"]).optional(),
  search: z.string().trim().min(1).max(200).optional(),
  page: z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().max(100000)).optional(),
  limit: z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().max(100)).optional()
}).strict();
export const exportSchema = z.object({ includeContacts: flag }).strict();
export const taskSchema = z.object({
  title: name,
  description: z.string().trim().min(1).max(1000).nullable().optional(),
  dueAt: z.iso.datetime({ offset: true }).nullable().optional(),
  position: z.number().int().min(0).max(2147483647).optional()
}).strict();
export const taskUpdateSchema = taskSchema.extend({ completed: z.boolean().optional() }).partial().refine(v => Object.keys(v).length > 0);
export const emptySchema = z.object({}).strict();
