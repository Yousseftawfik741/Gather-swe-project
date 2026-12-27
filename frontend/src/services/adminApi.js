import apiRequest, { ApiError } from './api';

export const ADMIN_ROLES = ['CUSTOMER', 'PROVIDER', 'ADMIN'];
export const PROVIDER_TRANSITIONS = Object.freeze({ PENDING: ['APPROVED', 'REJECTED'], APPROVED: ['SUSPENDED'], REJECTED: ['PENDING'], SUSPENDED: ['APPROVED'] });

function invalid(message) { throw new ApiError(message, 400); }
function data(response) {
  if (response?.success !== true || response.data == null) throw new ApiError('Administrative response could not be verified.', 0);
  return response.data;
}
function identifier(id) {
  if (typeof id !== 'string' || !id) invalid('Invalid identifier.');
  return encodeURIComponent(id);
}
function paginationValid(value) {
  return ['page', 'limit', 'total', 'totalPages'].every((key) => Number.isSafeInteger(value?.[key]) && value[key] >= 0);
}
function userValid(user) {
  return user && typeof user.id === 'string' && typeof user.email === 'string' && ADMIN_ROLES.includes(user.role) && typeof user.isActive === 'boolean';
}
function providerValid(provider) {
  return provider && typeof provider.id === 'string' && typeof provider.businessName === 'string' && Object.hasOwn(PROVIDER_TRANSITIONS, provider.status);
}
function listingValid(listing) {
  return listing && typeof listing.id === 'string' && typeof listing.name === 'string' && typeof listing.isModerationActive === 'boolean' && typeof listing.isActive === 'boolean';
}
export async function getAdminRecords(kind, filters = {}, signal) {
  if (!['providers', 'users', 'venues', 'services', 'venue-packages', 'service-packages'].includes(kind)) invalid('Invalid administrative section.');
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 12;
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000 || !Number.isSafeInteger(limit) || limit < 1 || limit > 50) invalid('Invalid pagination.');
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (kind !== 'providers' && filters.isActive) {
    if (!['true', 'false'].includes(filters.isActive)) invalid('Invalid status filter.');
    query.set('isActive', filters.isActive);
  }
  if (kind !== 'providers' && kind !== 'users' && filters.approvalStatus) {
    if (!['PENDING', 'APPROVED', 'REJECTED'].includes(filters.approvalStatus)) invalid('Invalid approval filter.');
    query.set('approvalStatus', filters.approvalStatus);
  }
  if (kind === 'users') {
    if (filters.role) {
      if (!ADMIN_ROLES.includes(filters.role)) invalid('Invalid role filter.');
      query.set('role', filters.role);
    }
    const search = String(filters.search || '').trim();
    if (search.length > 150) invalid('Search must not exceed 150 characters.');
    if (search) query.set('search', search);
  }
  const path = kind === 'providers' ? '/providers/pending' : '/admin/' + kind;
  const result = data(await apiRequest(path + '?' + query, { signal }));
  const valid = kind === 'providers' ? (row) => providerValid(row) && row.status === 'PENDING' : kind === 'users' ? userValid : listingValid;
  if (!Array.isArray(result[kind]) || result[kind].some((row) => !valid(row)) || !paginationValid(result.pagination)) throw new ApiError('Invalid administrative records response.', 0);
  return { records: result[kind], pagination: result.pagination };
}
export async function getAdminOverview(signal) {
  const kinds = ['providers', 'users', 'venues', 'services'];
  const results = await Promise.all(kinds.map((kind) => getAdminRecords(kind, { limit: 1 }, signal)));
  return Object.fromEntries(kinds.map((kind, index) => [kind, results[index].pagination.total]));
}
export async function getAdminUser(id, signal) {
  const user = data(await apiRequest('/admin/users/' + identifier(id), { signal })).user;
  if (!userValid(user) || user.id !== id) throw new ApiError('User identity could not be verified.', 0);
  return user;
}
export async function setAdminAccountStatus(user, isActive) {
  if (!userValid(user) || user.role === 'ADMIN' || typeof isActive !== 'boolean') invalid('Administrative accounts are protected.');
  const updated = data(await apiRequest('/admin/users/' + identifier(user.id) + '/status', { method: 'PATCH', body: { isActive } })).user;
  if (!userValid(updated) || updated.id !== user.id || updated.isActive !== isActive) throw new ApiError('Account status could not be confirmed.', 0);
  return updated;
}
export async function setAdminProviderStatus(provider, status, reason) {
  if (!providerValid(provider) || !PROVIDER_TRANSITIONS[provider.status].includes(status)) invalid('Invalid provider status transition.');
  const updated = data(await apiRequest('/providers/' + identifier(provider.id) + '/status', { method: 'PATCH', body: { status, ...(reason ? { reason } : {}) } })).provider;
  if (!providerValid(updated) || updated.id !== provider.id || updated.status !== status) throw new ApiError('Provider decision could not be confirmed.', 0);
  return updated;
}
export async function setAdminListingStatus(kind, listing, status, reason) {
  if (!['venues', 'services', 'venue-packages', 'service-packages'].includes(kind) || !listingValid(listing) || (typeof status !== 'boolean' && !['APPROVED', 'REJECTED'].includes(status))) invalid('Invalid moderation request.');
  if (status === 'REJECTED' && !String(reason || '').trim()) invalid('Enter a rejection reason.');
  const body = typeof status === 'boolean' ? { isActive: status } : { status, ...(reason ? { reason } : {}), ...(listing.updatedAt ? { updatedAt: listing.updatedAt } : {}) };
  const key = kind === 'venues' ? 'venue' : kind === 'services' ? 'service' : 'package';
  const updated = data(await apiRequest('/admin/' + kind + '/' + identifier(listing.id) + '/status', { method: 'PATCH', body }))[key];
  const active = status === true || status === 'APPROVED';
  if (!listingValid(updated) || updated.id !== listing.id || updated.isModerationActive !== active) throw new ApiError('Moderation decision could not be confirmed.', 0);
  return updated;
}
