const venueTypes = {
  HOTEL: "Hotels",
  WEDDING_HALL: "Wedding Halls",
  GARDEN: "Gardens",
  CONFERENCE_HALL: "Conference Halls",
  RESTAURANT: "Restaurants",
  BEACH_RESORT: "Beach Resorts",
  OUTDOOR: "Outdoor Venues",
  OTHER: "Other"
};

export function isBackendVenueId(id) {
  return typeof id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

export function normalizeBackendVenue(venue) {
  if (!venue || !isBackendVenueId(venue.id)) {
    throw new Error("Invalid backend venue identifier.");
  }

  const price = Number(venue.price);

  if (venue.price == null || !Number.isFinite(price) || price < 0) {
    throw new Error("Invalid backend venue price.");
  }

  const images = (venue.images || [])
    .filter((image) => typeof image?.url === "string" && image.url.trim())
    .sort((a, b) =>
      Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary)) ||
      (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
    )
    .map((image) => image.url);

  return {
    id: venue.id,
    name: venue.name,
    description: venue.description,
    type: venueTypes[venue.type] || "Other",
    backendType: venue.type,
    address: venue.address,
    city: venue.city,
    location: [venue.address, venue.city].filter(Boolean).join(", "),
    capacity: venue.capacity,
    price,
    currency: venue.currency || "EGP",
    images: [...new Set(images)],
    occasions: (venue.supportedEventTypes || [])
      .map((type) => type.toLowerCase()),
    rating: venue.rating ?? null,
    provider: venue.provider || null,
    featured: false,
    source: "backend"
  };
}

export function combineVenueSources(demoVenues, backendVenues) {
  const records = new Map();

  demoVenues.forEach((venue) => {
    records.set(venue.id, {
      ...venue,
      source: "demo"
    });
  });

  backendVenues.forEach((venue) => {
    const normalized = normalizeBackendVenue(venue);
    records.set(normalized.id, normalized);
  });

  return Array.from(records.values());
}
