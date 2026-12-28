const { Client } = require("pg");
const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const assert = require("node:assert/strict");

const records = JSON.parse(readFileSync(join(__dirname, "demo-venue-images.json"), "utf8"));
const base = "https://gather-app-spain.politefield-af240def.spaincentral.azurecontainerapps.io";

async function main() {
  assert.equal(records.length, 20);
  assert.equal(new Set(records.map(row => row.email)).size, 20);
  assert.equal(new Set(records.map(row => row.image)).size, 20);
  const url = new URL(process.env.DATABASE_URL);
  assert.equal(url.protocol, "postgresql:");
  assert.equal(url.hostname, "ep-lucky-dream-bgpeim8u.c-9.eu-central-1.aws.neon.tech");
  assert.equal(url.pathname, "/neondb");
  url.searchParams.set("sslmode", "verify-full");
  for (const row of records) {
    assert.match(row.email, /^[a-z]+@example\.com$/);
    assert.match(row.image, /^[a-z]+\.jpg$/);
    const response = await fetch(base + "/images/demo-venues/" + row.image, { method: "HEAD", redirect: "error", signal: AbortSignal.timeout(45000) });
    assert(response.ok && /^image\/jpeg/i.test(response.headers.get("content-type") || ""), "Deploy the images first: " + row.image);
  }

  const client = new Client({ connectionString: url.href });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '10s'");
    const plan = [];
    for (const row of records) {
      const match = await client.query(`
        SELECT v.id, v."approvalStatus", v."isModerationActive", v."isActive"
        FROM "Venue" v JOIN "Provider" p ON p.id = v."providerId"
        JOIN "User" u ON u.id = p."userId"
        WHERE u.email = $1 AND p."businessName" = $2 AND v.name = $3
        AND u.role = 'PROVIDER' AND u."isActive" = true AND p.status = 'APPROVED'
        FOR UPDATE OF v
      `, [row.email, row.business, row.venue]);
      assert.equal(match.rowCount, 1, "Missing or duplicate venue: " + row.venue);
      const venue = match.rows[0];
      assert.equal(venue.approvalStatus, "APPROVED", "Venue not approved: " + row.venue);
      assert.equal(venue.isModerationActive, true);
      assert.equal(venue.isActive, true);
      const imageUrl = base + "/images/demo-venues/" + row.image;
      const existing = await client.query('SELECT url FROM "VenueImage" WHERE "venueId" = $1', [venue.id]);
      const action = existing.rows.some(item => item.url === imageUrl) ? "Already linked" : existing.rowCount > 0 ? "Existing photos preserved" : "Insert";
      plan.push({ venueId: venue.id, venue: row.venue, url: imageUrl, action });
    }
    console.table(plan.map(({ venue, action }) => ({ venue, action })));
    if (process.env.GATHER_IMAGE_CONFIRM !== "LINK_20_ILLUSTRATIVE_IMAGES") {
      await client.query("ROLLBACK");
      console.log("PREVIEW ONLY - NO DATABASE CHANGES");
      return;
    }
    let inserted = 0;
    for (const item of plan) {
      if (item.action !== "Insert") continue;
      await client.query('INSERT INTO "VenueImage" (id, "venueId", url, "altText", "isPrimary", "sortOrder") VALUES ($1, $2, $3, $4, true, 0)', [randomUUID(), item.venueId, item.url, "AI-generated illustrative photograph; not an actual venue"]);
      inserted++;
    }
    await client.query("COMMIT");
    console.log("ILLUSTRATIVE VENUE IMAGES LINKED:", inserted);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
