import apiRequest, { ApiError } from './api';

export const PROVIDER_STATUSES = Object.freeze(['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']);

export function validateProviderApplication(values = {}) {
  const data = {
    businessName: String(values.businessName || '').trim(),
    description: String(values.description || '').trim(),
    phone: String(values.phone || '').trim(),
    address: String(values.address || '').trim()
  };
  const errors = {};
  if (data.businessName.length < 2 || data.businessName.length > 150) errors.businessName = 'Enter a business name between 2 and 150 characters.';
  if (data.description.length > 2000) errors.description = 'Description must not exceed 2000 characters.';
  if (data.phone.length > 30) errors.phone = 'Phone must not exceed 30 characters.';
  if (data.address.length > 500) errors.address = 'Address must not exceed 500 characters.';
  const payload = { businessName: data.businessName };
  for (const field of ['description', 'phone', 'address']) {
    if (data[field]) payload[field] = data[field];
  }
  return { isValid: Object.keys(errors).length === 0, errors, payload };
}

function extractProvider(response, userId) {
  const provider = response?.data?.provider;
  if (response?.success !== true || !provider || typeof provider.id !== 'string' ||
      provider.userId !== userId || typeof provider.businessName !== 'string' ||
      !PROVIDER_STATUSES.includes(provider.status)) {
    throw new ApiError('The provider response could not be verified.', 0);
  }
  return provider;
}

export async function submitProviderApplication(values, userId) {
  const result = validateProviderApplication(values);
  if (!result.isValid) {
    throw new ApiError('Check your application details.', 400, { errors: result.errors });
  }
  const response = await apiRequest('/providers', { method: 'POST', body: result.payload });
  return extractProvider(response, userId);
}

export async function getMyProviderProfile(userId, signal) {
  const response = await apiRequest('/providers/me', signal ? { signal } : {});
  return extractProvider(response, userId);
}
