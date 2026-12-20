import apiRequest from './api';
import { getMyProviderProfile, submitProviderApplication, validateProviderApplication } from './providerApplicationApi';

jest.mock('./api', () => {
  const actual = jest.requireActual('./api');
  return { ...actual, __esModule: true, default: jest.fn() };
});

const record = { id: 'provider-1', userId: 'customer-1', businessName: 'Gather Studio', status: 'PENDING' };

beforeEach(() => jest.resetAllMocks());

test('trims provider data and omits empty optional fields', () => {
  expect(validateProviderApplication({ businessName: ' Gather Studio ', description: ' ', phone: ' 01000000000 ' }))
    .toEqual({ isValid: true, errors: {}, payload: { businessName: 'Gather Studio', phone: '01000000000' } });
});

test('validates backend field length limits', () => {
  const result = validateProviderApplication({ businessName: 'a', description: 'x'.repeat(2001), phone: '1'.repeat(31), address: 'x'.repeat(501) });
  expect(result.isValid).toBe(false);
  expect(Object.keys(result.errors)).toEqual(['businessName', 'description', 'phone', 'address']);
});

test('submits a provider application with only allowed fields', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { provider: record } });
  expect(await submitProviderApplication({ businessName: 'Gather Studio', status: 'APPROVED' }, 'customer-1')).toEqual(record);
  expect(apiRequest).toHaveBeenCalledWith('/providers', { method: 'POST', body: { businessName: 'Gather Studio' } });
});

test('blocks invalid provider applications before the request', async () => {
  await expect(submitProviderApplication({ businessName: ' ' }, 'customer-1')).rejects.toMatchObject({ status: 400 });
  expect(apiRequest).not.toHaveBeenCalled();
});

test('retrieves only the authenticated provider profile', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { provider: record } });
  expect(await getMyProviderProfile('customer-1')).toEqual(record);
  expect(apiRequest).toHaveBeenCalledWith('/providers/me', {});
});

test('rejects a profile belonging to another user', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { provider: { ...record, userId: 'another-user' } } });
  await expect(getMyProviderProfile('customer-1')).rejects.toMatchObject({ status: 0 });
});

test('rejects an unknown approval status', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { provider: { ...record, status: 'UNKNOWN' } } });
  await expect(getMyProviderProfile('customer-1')).rejects.toMatchObject({ status: 0 });
});
