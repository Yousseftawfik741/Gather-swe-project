import apiRequest from './api';
import { isBackendVenueId } from './venueAdapter';

const PAGE_LIMIT = 50;
const MAX_PAGES = 1000;

function validateVenueId(venueId) {
  if (!isBackendVenueId(venueId)) {
    throw new Error('Only live marketplace venues can be saved.');
  }
}

function requireSuccess(response) {
  if (response?.success !== true) {
    throw new Error('Unexpected favorites response.');
  }
  return response;
}

export async function getFavoriteVenueIds() {
  const ids = new Set();
  let totalPages = 1;

  for (let page = 1; page <= totalPages; page += 1) {
    const params = new URLSearchParams({
      type: 'venue',
      page: String(page),
      limit: String(PAGE_LIMIT)
    });

    const { data } = requireSuccess(await apiRequest(`/favorites?${params}`));
    const pages = data?.pagination?.totalPages;

    if (!Array.isArray(data?.favorites) ||
        !Number.isInteger(pages) || pages < 0 || pages > MAX_PAGES ||
        data.pagination.page !== page) {
      throw new Error('Invalid favorites page.');
    }

    totalPages = Math.max(1, pages);

    for (const favorite of data.favorites) {
      if (!isBackendVenueId(favorite?.venueId)) {
        throw new Error('Invalid saved venue identifier.');
      }
      ids.add(favorite.venueId.toLowerCase());
    }
  }

  return [...ids];
}

export async function saveFavoriteVenue(venueId) {
  validateVenueId(venueId);
  const response = requireSuccess(await apiRequest(
    `/favorites/venues/${encodeURIComponent(venueId)}`,
    { method: 'POST' }
  ));
  if (response.data?.favorite?.venueId?.toLowerCase() !== venueId.toLowerCase()) {
    throw new Error('Unexpected saved venue response.');
  }
  return response.data.favorite;
}

export async function removeFavoriteVenue(venueId) {
  validateVenueId(venueId);
  requireSuccess(await apiRequest(
    `/favorites/venues/${encodeURIComponent(venueId)}`,
    { method: 'DELETE' }
  ));
}
