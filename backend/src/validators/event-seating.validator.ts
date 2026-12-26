import { z } from "zod";

export const seatingPlanSchema = z.object({
  tables: z.array(z.object({
    name: z.string().trim().min(1).max(100),
    capacity: z.number().int().min(1).max(100),
    guestIds: z.array(z.uuid()).max(100)
  }).strict()).max(100)
}).strict().superRefine((plan, ctx) => {
  const names = new Set<string>();
  const assigned = new Set<string>();
  for (const [index, table] of plan.tables.entries()) {
    if (names.has(table.name.toLowerCase())) ctx.addIssue({ code: "custom", message: "Table names must be unique", path: ["tables", index, "name"] });
    names.add(table.name.toLowerCase());
    if (table.guestIds.length > table.capacity) ctx.addIssue({ code: "custom", message: "Table capacity exceeded", path: ["tables", index, "guestIds"] });
    for (const guestId of table.guestIds) {
      if (assigned.has(guestId)) ctx.addIssue({ code: "custom", message: "A guest cannot have two seats", path: ["tables", index, "guestIds"] });
      assigned.add(guestId);
    }
  }
});
