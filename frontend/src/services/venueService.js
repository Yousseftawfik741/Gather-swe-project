import apiRequest from "./api";

export async function getVenues(filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  });

  const query = params.toString();

  const response = await apiRequest(
    `/venues${query ? `?${query}` : ""}`
  );

  return response.data;
}

export async function getVenueById(venueId) {
  if (!venueId) {
    throw new Error("Venue ID is required.");
  }

  const response = await apiRequest(
    `/venues/${encodeURIComponent(venueId)}`
  );

  return response.data.venue;
}

const venueService = {
  getVenues,
  getVenueById,
};

export default venueService;
