import apiRequest from './api';
import { getProviderDashboard, getOwnedListings, updateProviderProfile } from './providerDashboardApi';

jest.mock('./api', () => ({ ...jest.requireActual('./api'), __esModule: true, default: jest.fn() }));

const provider = { id: 'provider-1', userId: 'user-1', businessName: 'Gather Studio', status: 'APPROVED' };
const summary = { venues: { total: 1, active: 1, inactive: 0 }, services: { total: 2, active: 1, inactive: 1 }, bookings: { total: 1, PENDING: 1, CONFIRMED: 0, REJECTED: 0, CANCELLATION_REQUESTED: 0, CANCELLED: 0, COMPLETED: 0 } };
const record = { id: 'venue-1', providerId: provider.id, name: 'Garden', isActive: true };
const pagination = { page: 1, limit: 10, total: 1, totalPages: 1 };

beforeEach(() => jest.resetAllMocks());

test('loads real provider dashboard counts', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { provider, summary } });
  await expect(getProviderDashboard('user-1')).resolves.toEqual({ provider, summary });
  expect(apiRequest).toHaveBeenCalledWith('/providers/me/dashboard', expect.any(Object));
});

test('rejects a dashboard belonging to another user', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { provider, summary } });
  await expect(getProviderDashboard('another-user')).rejects.toThrow('identity');
});

test('rejects missing dashboard counts', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { provider, summary: {} } });
  await expect(getProviderDashboard('user-1')).rejects.toThrow('totals');
});

test('requests owned active venues with pagination', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { venues: [record], pagination } });
  await expect(getOwnedListings('venues', provider.id, 1, 'true')).resolves.toEqual({ records: [record], pagination });
  expect(apiRequest).toHaveBeenCalledWith('/providers/me/venues?page=1&limit=10&isActive=true', expect.any(Object));
});

test('rejects listings from another provider', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { services: [{ ...record, providerId: 'other' }], pagination } });
  await expect(getOwnedListings('services', provider.id)).rejects.toThrow('ownership');
});

test('updates profile and supports clearing optional fields', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { provider } });
  await expect(updateProviderProfile({ businessName: ' Gather Studio ', description: '', phone: '', address: '' }, provider.userId)).resolves.toEqual(provider);
  expect(apiRequest).toHaveBeenCalledWith('/providers/me', { method: 'PATCH', body: { businessName: 'Gather Studio', description: '', phone: '', address: '' } });
});

test('rejects invalid business names before updating', async () => {
  await expect(updateProviderProfile({ businessName: 'a' }, provider.userId)).rejects.toThrow('Check');
  expect(apiRequest).not.toHaveBeenCalled();
});
