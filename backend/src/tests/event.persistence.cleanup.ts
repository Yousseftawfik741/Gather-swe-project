import assert from "node:assert/strict";
import { prisma } from "../config/database";

async function cleanup() {
  const databaseUrl = new URL(process.env.DATABASE_URL ?? "");

  if (
    databaseUrl.pathname !== "/gather_pr16_test" ||
    databaseUrl.hostname !== "localhost"
  ) {
    throw new Error("Cleanup requires the local test database");
  }

  const ownerId = "65b4c9e7-733a-40b9-b564-e7b6912503b6";
  const eventId = "871195e3-c7c1-4692-a2a5-32a6fc0079d0";

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: ownerId }
    });

    const event = await tx.event.findUnique({
      where: { id: eventId }
    });

    assert.equal(user?.email, `${ownerId}@example.test`);
    assert.equal(user?.passwordHash, "TEST_ONLY_INVALID_HASH");
    assert.equal(event?.ownerId, ownerId);
    assert.equal(event?.title, "Persistence Test Event");

    await tx.event.delete({
      where: { id: eventId }
    });

    await tx.user.delete({
      where: { id: ownerId }
    });
  });

  console.log("PASS: Temporary event removed");
  console.log("PASS: Temporary user removed");
  console.log("Persistence test cleanup completed!");
}

cleanup()
  .catch((error) => {
    console.error("Cleanup failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });