import "dotenv/config";
import { registerSchema } from "../src/validators/auth.validator";
import { hashPassword } from "../src/utils/password";
import { prisma } from "../src/config/database";

async function provision() {
  if (process.env.GATHER_ADMIN_CONFIRM !== "CREATE_NEW_ADMIN") {
    throw new Error("Set GATHER_ADMIN_CONFIRM=CREATE_NEW_ADMIN only after confirming the target database.");
  }
  const db = new URL(process.env.DATABASE_URL || "");
  console.log("Target database:", db.hostname, db.pathname);
  const details = registerSchema.parse({
    firstName: process.env.GATHER_ADMIN_FIRST_NAME || "Gather",
    lastName: process.env.GATHER_ADMIN_LAST_NAME || "Administrator",
    email: process.env.GATHER_ADMIN_EMAIL,
    password: process.env.GATHER_ADMIN_PASSWORD
  });
  if (details.password.length < 16) throw new Error("Administrator password must be at least 16 characters.");
  if (await prisma.user.findUnique({ where: { email: details.email }, select: { id: true } })) {
    throw new Error("Email already exists. Existing accounts will not be elevated.");
  }
  const user = await prisma.user.create({
    data: {
      firstName: details.firstName, lastName: details.lastName, email: details.email,
      passwordHash: await hashPassword(details.password), role: "ADMIN"
    },
    select: { id: true, role: true }
  });
  console.log("Administrator created:", user.id, user.role);
}
provision().catch(error => {
  console.error(error instanceof Error && error.name !== "ZodError" ? error.message : "Invalid administrator configuration.");
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
