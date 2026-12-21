import apiRequest from './api';
import { getAdminRecords, getAdminOverview, getAdminUser, setAdminAccountStatus, setAdminProviderStatus, setAdminListingStatus } from './adminApi';

jest.mock('./api', () => ({ ...jest.requireActual('./api'), __esModule: true, default: jest.fn() }));

const user = { id: 'u1', firstName: 'Sample', email: 'sample@example.com', role: 'CUSTOMER', isActive: true };
const provider = { id: 'p1', businessName: 'Garden Events', status: 'PENDING' };
const venue = { id: 'v1', name: 'Garden', isActive: true, isModerationActive: true };
const pagination = { page: 1, limit: 12, total: 1, totalPages: 1 };
beforeEach(() => jest.resetAllMocks());
function listResponse(kind, records) { return { success: true, data: { [kind]: records, pagination } }; }

test('loads pending applications through the provider admin endpoint', async () => {
  apiRequest.mockResolvedValue(listResponse('providers', [provider]));
  await expect(getAdminRecords('providers')).resolves.toEqual({ records: [provider], pagination });
  expect(apiRequest).toHaveBeenCalledWith('/providers/pending?page=1&limit=12', expect.any(Object));
});
test('uses backend role, search and status filters', async () => {
  apiRequest.mockResolvedValue(listResponse('users', [user]));
  await getAdminRecords('users', { role: 'CUSTOMER', isActive: 'true', search: 'Sample user' });
  expect(apiRequest).toHaveBeenCalledWith('/admin/users?page=1&limit=12&isActive=true&role=CUSTOMER&search=Sample+user', expect.any(Object));
});
test('loads moderation records using the correct filter', async () => {
  apiRequest.mockResolvedValue(listResponse('venues', [venue]));
  await getAdminRecords('venues', { isActive: 'true' });
  expect(apiRequest).toHaveBeenCalledWith('/admin/venues?page=1&limit=12&isActive=true', expect.any(Object));
});
test('rejects malformed pagination', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { users: [user] } });
  await expect(getAdminRecords('users')).rejects.toThrow('Invalid administrative');
});
test('rejects invalid pagination before a request', async () => {
  await expect(getAdminRecords('users', { page: 0 })).rejects.toThrow('pagination');
  expect(apiRequest).not.toHaveBeenCalled();
});
test('calculates dashboard totals from real pagination', async () => {
  apiRequest.mockResolvedValueOnce(listResponse('providers', [provider])).mockResolvedValueOnce(listResponse('users', [user])).mockResolvedValueOnce(listResponse('venues', [venue])).mockResolvedValueOnce(listResponse('services', [{ ...venue, id: 's1' }]));
  await expect(getAdminOverview()).resolves.toEqual({ providers: 1, users: 1, venues: 1, services: 1 });
});
test('validates requested user identity', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { user } });
  await expect(getAdminUser('u2')).rejects.toThrow('identity');
});
test('protects administrative accounts from deactivation', async () => {
  await expect(setAdminAccountStatus({ ...user, role: 'ADMIN' }, false)).rejects.toThrow('protected');
  expect(apiRequest).not.toHaveBeenCalled();
});
test('deactivates a customer through the status endpoint', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { user: { ...user, isActive: false } } });
  await setAdminAccountStatus(user, false);
  expect(apiRequest).toHaveBeenCalledWith('/admin/users/u1/status', { method: 'PATCH', body: { isActive: false } });
});
test('approves pending providers and validates the returned status', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { provider: { ...provider, status: 'APPROVED' } } });
  await setAdminProviderStatus(provider, 'APPROVED');
  expect(apiRequest).toHaveBeenCalledWith('/providers/p1/status', { method: 'PATCH', body: { status: 'APPROVED' } });
});
test('rejects unsupported provider transitions', async () => {
  await expect(setAdminProviderStatus(provider, 'SUSPENDED')).rejects.toThrow('transition');
});
test('moderates listing independently of provider activation', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { venue: { ...venue, isModerationActive: false } } });
  await setAdminListingStatus('venues', venue, false);
  expect(apiRequest).toHaveBeenCalledWith('/admin/venues/v1/status', { method: 'PATCH', body: { isActive: false } });
});
