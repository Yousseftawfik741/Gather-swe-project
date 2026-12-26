import { z } from "zod";

export const registerSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(128),
  accountType: z.enum(["customer", "provider"]).optional(),
  businessName: z.string().trim().min(2).max(150).optional(),
  phone: z.string().trim().min(5).max(30).optional(),
  address: z.string().trim().min(3).max(500).optional(),
}).strict().superRefine((data, ctx) => {
  if (data.accountType === "provider") {
    for (const field of ["businessName", "phone", "address"] as const) {
      if (!data[field]) {
        ctx.addIssue({
          code: "custom",
          path: [field],
          message: "Required for provider registration",
        });
      }
    }
  }
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;