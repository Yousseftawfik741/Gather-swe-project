import apiRequest from './api';

function requireData(response) {
  if (response?.success !== true || !response.data) {
    throw new Error('Unexpected marketplace response.');
  }
  return response.data;
}

export async function getServiceFavorites() {
  const ids = new Set();
  for (let page = 1; page <= 100000; page += 1) {
    const data = requireData(await apiRequest(`/favorites?type=service&page=${page}&limit=50`));
    if (!Array.isArray(data.favorites) || !Number.isSafeInteger(data.pagination?.totalPages) ||
      data.pagination.totalPages < 0 || data.pagination.totalPages > 100000) {
      throw new Error('Invalid favorites response.');
    }
    data.favorites.forEach((favorite) => {
      if (typeof favorite.serviceId === 'string') ids.add(favorite.serviceId);
    });
    if (page >= data.pagination.totalPages) return [...ids];
  }
  throw new Error('Too many favorite pages.');
}

export async function setServiceFavorite(serviceId, favorite) {
  const result = await apiRequest(`/favorites/services/${encodeURIComponent(serviceId)}`, {
    method: favorite ? 'POST' : 'DELETE'
  });
  if (result?.success !== true) throw new Error('Favorite was not updated.');
}

export async function getServiceReviews(serviceId, page = 1, limit = 5) {
  const data = requireData(await apiRequest(`/reviews/services/${encodeURIComponent(serviceId)}?page=${page}&limit=${limit}`));
  const rating = data.rating;
  if (!Array.isArray(data.reviews) ||
      !Number.isFinite(rating?.averageRating) || rating.averageRating < 0 || rating.averageRating > 5 ||
      !Number.isSafeInteger(rating?.reviewCount) || rating.reviewCount < 0) {
    throw new Error('Invalid review response.');
  }
  return { reviews: data.reviews, rating, pagination: data.pagination };
}

export async function getPublicServiceProvider(providerId) {
  const data = requireData(await apiRequest(`/providers/${encodeURIComponent(providerId)}`));
  if (data.provider?.id !== providerId) {
    throw new Error('Invalid provider response.');
  }
  return data.provider;
}

export async function enrichRegisteredServices(services) {
  const output = [];
  const providers = new Map();
  for (let index = 0; index < services.length; index += 5) {
    const batch = services.slice(index, index + 5);
    const records = await Promise.all(batch.map(async (service) => {
      if (!providers.has(service.providerId)) {
        providers.set(service.providerId, getPublicServiceProvider(service.providerId).catch(() => null));
      }
      const [provider, reviewData] = await Promise.all([
        providers.get(service.providerId),
        getServiceReviews(service.id, 1, 1).catch(() => null)
      ]);
      return {
        ...service,
        location: provider?.address || null,
        rating: reviewData?.rating.averageRating ?? null,
        reviewCount: reviewData?.rating.reviewCount ?? null
      };
    }));
    output.push(...records);
  }
  return output;
}
