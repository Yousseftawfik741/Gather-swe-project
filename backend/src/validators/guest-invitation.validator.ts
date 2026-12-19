import { z } from "zod";

export const credentialSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const tokenRequestSchema = z.object({ token: credentialSchema }).strict();
export const rsvpRequestSchema = tokenRequestSchema.extend({ response: z.enum(["ACCEPTED", "DECLINED"]) }).strict();
export const invitationIssueSchema = z.object({}).strict();
