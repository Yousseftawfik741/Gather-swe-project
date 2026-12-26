import "dotenv/config";
import { sampleVenueCatalog } from "../src/fixtures/sampleVenueCatalog";
import { prisma } from "../src/config/database";
import { hashPassword } from "../src/utils/password";
import { registerSchema } from "../src/validators/auth.validator";
import { createVenueSchema, createVenueImageSchema } from "../src/validators/venue.validator";

const userId = "a72e5b03-e3d4-4ef1-a725-100000000001";
const providerId = "a72e5b03-e3d4-4ef1-a725-100000000002";

async function main() {
  const db = new URL(process.env.DATABASE_URL || "");
  const target = db.hostname + db.pathname;
  if (process.env.GATHER_SEED_CONFIRM !== "SEED_SAMPLE_CATALOG" || process.env.GATHER_SEED_TARGET !== target) {
    throw new Error("Explicit database target and SEED_SAMPLE_CATALOG confirmation required. Target: " + target);
  }
  const photoOrigin = new URL(process.env.GATHER_CATALOG_IMAGE_ORIGIN || "");
  if (photoOrigin.protocol !== "https:" && !(photoOrigin.protocol === "http:" && photoOrigin.hostname === "localhost")) {
    throw new Error("Use an HTTPS frontend origin or localhost for sample photos.");
  }
  const account = registerSchema.parse({
    firstName: "Gather",
    lastName: "Demo Provider",
    email: process.env.GATHER_SEED_PROVIDER_EMAIL,
    password: process.env.GATHER_SEED_PROVIDER_PASSWORD
  });
  if (account.password.length < 16) throw new Error("Demo provider password must contain at least 16 characters.");
  const fixtures = sampleVenueCatalog.map(({ id, images, ...fields }) => ({
    id,
    data: createVenueSchema.parse(fields),
    images: images.map((image, index) => createVenueImageSchema.parse({
      url: new URL(image, photoOrigin).href,
      altText: "Illustrative event venue photo",
      isPrimary: index === 0,
      sortOrder: index
    }))
  }));
  const passwordHash = await hashPassword(account.password);
  console.log("Target database:", target);
  const created = await prisma.$transaction(async tx => {
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (user) {
      if (user.email !== account.email || user.role !== "PROVIDER" || !user.isActive) throw new Error("Seed account conflicts with an existing record; no changes made.");
      const provider = await tx.provider.findUnique({ where: { id: providerId } });
      if (!provider || provider.userId !== userId || provider.status !== "APPROVED" || provider.businessName !== "Gather Academic Demo Provider") {
        throw new Error("Seed provider conflicts with an existing record; no changes made.");
      }
    } else {
      if (await tx.user.findUnique({ where: { email: account.email } })) throw new Error("Use a new email for the dedicated demo provider; existing accounts are never modified.");
      await tx.user.create({ data: {
        id: userId, firstName: account.firstName, lastName: account.lastName,
        email: account.email, passwordHash, role: "PROVIDER",
        provider: { create: { id: providerId, businessName: "Gather Academic Demo Provider", description: "Illustrative inventory for sandbox demonstrations only.", status: "APPROVED" } }
      } });
    }
    let count = 0;
    for (const fixture of fixtures) {
      const existing = await tx.venue.findUnique({ where: { id: fixture.id } });
      if (existing) {
        if (existing.providerId !== providerId) throw new Error("Sample venue ID conflicts with another provider.");
        continue;
      }
      await tx.venue.create({ data: {
        id: fixture.id, providerId, ...fixture.data, images: { create: fixture.images }
      } });
      count++;
    }
    return count;
  }, { timeout: 30000 });
  console.log("New database-backed sample venues:", created);
  console.log("Existing sample records preserved:", fixtures.length - created);
  console.log("Sample provider email:", account.email);
}

main().catch(error => {
  console.error(error instanceof Error && error.name !== "ZodError" ? error.message : "Invalid catalog configuration.");
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
