const assert = require("node:assert/strict");
const rows = require("./demo-venue-images.json");
const base = "https://gather-app-spain.politefield-af240def.spaincentral.azurecontainerapps.io";


async function fetchWithRetry(url, options = {}) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await new Promise(resolve => setTimeout(resolve, 300));

      return await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(45000)
      });
    } catch (error) {
      const code = error.cause?.code;

      if (
        attempt === 3 ||
        !["ECONNRESET", "ETIMEDOUT", "UND_ERR_SOCKET", "UND_ERR_CONNECT_TIMEOUT"].includes(code)
      ) {
        throw error;
      }

      console.log("Retrying connection:", url);

      await new Promise(resolve => setTimeout(resolve, attempt * 1000));
    }
  }
}

async function request(path, options = {}) {
  const response = await fetchWithRetry(base + path, { redirect: "error", signal: AbortSignal.timeout(45000), ...options });
  assert.equal(response.ok, true, path + ": HTTP " + response.status);
  return response;
}

async function api(path) {
  const response = await request("/api" + path);
  const result = await response.json();
  assert.equal(result.success, true, path);
  return result.data;
}

async function venues(eventType) {
  const result = [];
  for (let page = 1; page <= 100; page++) {
    const data = await api("/venues?limit=50&page=" + page + (eventType ? "&supportedEventType=" + eventType : ""));
    assert(Array.isArray(data.venues), "Invalid venues response");
    result.push(...data.venues);
    if (page >= data.pagination.totalPages) return result;
  }
  throw new Error("Venue pagination limit exceeded.");
}

async function main() {
  for (const route of ["/", "/login", "/register", "/events/weddings", "/events/birthdays", "/events/celebrations", "/events/corporate", "/events/live-entertainment"]) {
    assert.match((await request(route)).headers.get("content-type") || "", /text\/html/, route);
  }
  await api("/health");
  const allVenues = await venues();
  const allServices = (await api("/services")).services;
  assert(Array.isArray(allServices));
  const summary = {};
  for (const row of rows) {
    const matches = allVenues.filter(item => item.name === row.venue && item.provider?.businessName === row.business);
    assert.equal(matches.length, 1, "Missing or duplicate published venue: " + row.venue);
    const venue = matches[0];
    assert(venue.images?.length > 0, "No published photo: " + row.venue);
    const expectedPhoto = "/images/demo-venues/" + row.image;
    assert.match((await request(expectedPhoto, { method: "HEAD" })).headers.get("content-type") || "", /image\/jpeg/i, row.image);
    const detail = await api("/venues/" + venue.id);
    assert.equal(detail.venue.id, venue.id);
    const group = summary[row.occasion] ||= { venues: 0, services: 0, packages: 0 };
    group.venues++;
    for (const expected of row.services) {
      const found = allServices.filter(item => item.provider?.businessName === row.business && item.name === expected.name);
      assert.equal(found.length, 1, "Missing or duplicate published service: " + expected.name);
      assert.equal(found[0].category, expected.category);
      group.services++;
      for (const name of expected.packages) {
        assert.equal(found[0].packages.filter(pack => pack.name === name).length, 1, "Missing or duplicate package: " + name);
        group.packages++;
      }
    }
  }
  for (const type of ["WEDDING", "BIRTHDAY", "OTHER", "BUSINESS", "CONFERENCE"]) {
    const filtered = await venues(type);
    assert(filtered.length > 0, "No venues for " + type);
    assert(filtered.every(item => item.supportedEventTypes.includes(type)), "Incorrect venue filter: " + type);
    const services = (await api("/services?eventType=" + type)).services;
    assert(services.length > 0 && services.every(item => item.supportedEventTypes.includes(type)), "Incorrect service filter: " + type);
  }
  const admin = await fetchWithRetry(base + "/api/admin/users", { signal: AbortSignal.timeout(45000), redirect: "error" });
  assert.equal(admin.status, 401, "Anonymous administrator route is not protected");
  console.table(summary);
  console.log("PUBLIC MARKETPLACE VERIFICATION PASSED");
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
