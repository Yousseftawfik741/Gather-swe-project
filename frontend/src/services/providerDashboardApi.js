import apiRequest, { ApiError } from './api';
import { PROVIDER_STATUSES, validateProviderApplication } from './providerApplicationApi';

export const BOOKING_STATUSES = ['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLATION_REQUESTED', 'CANCELLED', 'COMPLETED'];

function responseData(response) {
  if (response?.success !== true || !response.data) {
    throw new ApiError('Invalid provider response.', 0);
  }
  return response.data;
}

function verifyProvider(provider, userId) {
  if (!provider || typeof provider.id !== 'string' || provider.userId !== userId ||
      typeof provider.businessName !== 'string' || !PROVIDER_STATUSES.includes(provider.status)) {
    throw new ApiError('Provider identity could not be verified.', 0);
  }
  return provider;
}

export async function getProviderDashboard(userId, signal) {
  const data = responseData(await apiRequest('/providers/me/dashboard', { signal }));
  const provider = verifyProvider(data.provider, userId);
  const summary = data.summary;
  const validCounts = (group, keys) => keys.every((key) => Number.isSafeInteger(group?.[key]) && group[key] >= 0);
  if (!validCounts(summary?.venues, ['total', 'active', 'inactive']) ||
      !validCounts(summary?.services, ['total', 'active', 'inactive']) ||
      !validCounts(summary?.bookings, ['total', ...BOOKING_STATUSES])) {
    throw new ApiError('Invalid dashboard totals.', 0);
  }
  return { provider, summary };
}

export async function getOwnedListings(kind, providerId, page = 1, status = '', signal) {
  if (!['venues', 'services'].includes(kind) || !providerId || !Number.isSafeInteger(page) || page < 1 ||
      !['', 'true', 'false'].includes(status)) {
    throw new ApiError('Invalid listing filters.', 400);
  }
  const query = new URLSearchParams({ page: String(page), limit: '10' });
  if (status) query.set('isActive', status);
  const data = responseData(await apiRequest(`/providers/me/${kind}?${query}`, { signal }));
  const records = data[kind];
  const pagination = data.pagination;
  if (!Array.isArray(records) || records.some((item) => !item || item.providerId !== providerId ||
      typeof item.id !== 'string' || typeof item.name !== 'string' || typeof item.isActive !== 'boolean') ||
      !['page', 'limit', 'total', 'totalPages'].every((key) => Number.isSafeInteger(pagination?.[key]) && pagination[key] >= 0)) {
    throw new ApiError('Listing ownership or pagination could not be verified.', 0);
  }
  return { records, pagination };
}

export async function updateProviderProfile(values, userId) {
  const validation = validateProviderApplication(values);
  if (!validation.isValid) throw new ApiError('Check your business details.', 400, { errors: validation.errors });
  const body = {
    businessName: validation.payload.businessName,
    description: String(values.description || '').trim(),
    phone: String(values.phone || '').trim(),
    address: String(values.address || '').trim()
  };
  const data = responseData(await apiRequest('/providers/me', { method: 'PATCH', body }));
  return verifyProvider(data.provider, userId);
}
