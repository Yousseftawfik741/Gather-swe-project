import apiRequest from './api';

import {
  getMarketplaceServices,
  getMarketplaceService,
  normalizeMarketplaceService
} from './serviceMarketplaceApi';

jest.mock('./api', () => ({
  __esModule: true,
  default: jest.fn()
}));

const service = {
  id: 'service-1',
  name: 'Wedding Photography',
  description: 'Photography service',
  category: 'PHOTOGRAPHY',
  supportedEventTypes: ['WEDDING'],
  price: '12000.00',
  currency: 'EGP',
  provider: {
    id: 'provider-1',
    businessName: 'Photography Studio'
  },
  packages: [
    {
      id: 'package-1',
      name: 'Premium',
      price: '15000.00',
      currency: 'EGP',
      durationMinutes: 120,
      isActive: true
    }
  ]
};

beforeEach(() => {
  jest.resetAllMocks();

  apiRequest.mockResolvedValue({
    success: true,
    data: { services: [service] }
  });
});

test('normalizes backend services and packages', () => {
  const result = normalizeMarketplaceService(service);

  expect(result.categoryId).toBe('photography');
  expect(result.startingPrice).toBe(12000);
  expect(result.providerName).toBe('Photography Studio');
  expect(result.packages[0].price).toBe(15000);
  expect(result.rating).toBeNull();
});

test('exposes the provider address for marketplace location filtering', () => {
  const result = normalizeMarketplaceService({
    ...service,
    provider: { ...service.provider, address: 'New Cairo, Egypt' }
  });

  expect(result.location).toBe('New Cairo, Egypt');
});

test('leaves the provider location unavailable when no address is supplied', () => {
  const result = normalizeMarketplaceService(service);

  expect(result.location).toBeNull();
});

test('loads services from the backend', async () => {
  const records = await getMarketplaceServices();

  expect(apiRequest).toHaveBeenCalledWith('/services', {});
  expect(records).toHaveLength(1);
});

test('filters wedding services', async () => {
  await getMarketplaceServices({ occasion: 'wedding' });

  expect(apiRequest).toHaveBeenCalledWith(
    '/services?eventType=WEDDING', {}
  );
});

test('maps corporate events to BUSINESS', async () => {
  await getMarketplaceServices({ occasion: 'corporate' });

  expect(apiRequest).toHaveBeenCalledWith(
    '/services?eventType=BUSINESS', {}
  );
});

test('filters by service category', async () => {
  expect(
    await getMarketplaceServices({ categoryId: 'catering' })
  ).toEqual([]);
});

test('finds a service by ID', async () => {
  const result = await getMarketplaceService('service-1');

  expect(result.id).toBe('service-1');
});

test('handles missing services', async () => {
  expect(
    await getMarketplaceService('missing')
  ).toBeNull();
});

test('rejects invalid API responses', async () => {
  apiRequest.mockResolvedValue({ success: false });

  await expect(
    getMarketplaceServices()
  ).rejects.toThrow('Invalid marketplace response.');
});

test('rejects unsupported occasions', async () => {
  await expect(
    getMarketplaceServices({ occasion: 'invalid' })
  ).rejects.toThrow('Unsupported occasion.');
});

test('rejects invalid prices', () => {
  expect(() =>
    normalizeMarketplaceService({
      ...service,
      price: '-100'
    })
  ).toThrow('Invalid marketplace price.');
});