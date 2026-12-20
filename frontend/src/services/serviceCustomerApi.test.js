import apiRequest from './api';
import { getServiceFavorites, setServiceFavorite, getServiceReviews, getPublicServiceProvider, enrichRegisteredServices } from './serviceCustomerApi';

jest.mock('./api');

beforeEach(() => jest.resetAllMocks());

test('loads all service favorite pages', async () => {
  apiRequest.mockResolvedValueOnce({ success: true, data: { favorites: [{ serviceId: 'a' }], pagination: { totalPages: 2 } } })
    .mockResolvedValueOnce({ success: true, data: { favorites: [{ serviceId: 'b' }], pagination: { totalPages: 2 } } });
  expect(await getServiceFavorites()).toEqual(['a', 'b']);
  expect(apiRequest).toHaveBeenCalledWith('/favorites?type=service&page=2&limit=50');
});

test('saves and removes favorites using correct methods', async () => {
  apiRequest.mockResolvedValue({ success: true });
  await setServiceFavorite('a', true);
  await setServiceFavorite('a', false);
  expect(apiRequest).toHaveBeenNthCalledWith(1, '/favorites/services/a', { method: 'POST' });
  expect(apiRequest).toHaveBeenNthCalledWith(2, '/favorites/services/a', { method: 'DELETE' });
});

test('loads public rating statistics', async () => {
  const rating = { averageRating: 4.8, reviewCount: 5 };
  apiRequest.mockResolvedValue({ success: true, data: { reviews: [], rating } });
  expect((await getServiceReviews('a')).rating).toEqual(rating);
});

test('rejects invalid review results', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { reviews: [], rating: { averageRating: 9, reviewCount: 2 } } });
  await expect(getServiceReviews('a')).rejects.toThrow('Invalid review response.');
});

test('loads public provider data', async () => {
  const provider = { id: 'p', address: 'Giza' };
  apiRequest.mockResolvedValue({ success: true, data: { provider } });
  expect(await getPublicServiceProvider('p')).toEqual(provider);
});

test('enriches service results and keeps failed metadata unknown', async () => {
  apiRequest.mockImplementation((path) => path.startsWith('/providers/')
    ? Promise.resolve({ success: true, data: { provider: { id: 'p', address: 'Giza' } } })
    : Promise.reject(new Error('Offline')));
  const result = await enrichRegisteredServices([{ id: 's', providerId: 'p' }]);
  expect(result[0]).toEqual({ id: 's', providerId: 'p', location: 'Giza', rating: null, reviewCount: null });
});
