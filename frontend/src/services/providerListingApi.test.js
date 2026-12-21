import apiRequest from './api';
import { listingPayload, saveListing, setListingActive, imagePayload, saveVenueImage, getListingPackages, saveListingPackage, packagePayload, setPackageActive } from './providerListingApi';

jest.mock('./api', () => ({ ...jest.requireActual('./api'), __esModule: true, default: jest.fn() }));

const providerId = 'provider-1';
const venueValues = { name: 'Garden Venue', description: 'Outdoor venue', type: 'GARDEN', address: 'Garden Street', city: 'Cairo', capacity: '100', price: '1200.50', currency: 'egp', supportedEventTypes: ['WEDDING'] };
const serviceValues = { name: 'Sound and lighting', description: 'Event production', category: 'OTHER', supportedEventTypes: ['BUSINESS'], price: '500', currency: 'EGP' };
const venue = { id: 'venue-1', providerId, isActive: true };
const service = { id: 'service-1', providerId, isActive: true };
beforeEach(() => jest.resetAllMocks());

test('normalizes venue fields without sending unsupported properties', () => {
  expect(listingPayload('venues', { ...venueValues, providerId: 'foreign' })).toEqual({ ...venueValues, capacity: 100, price: 1200.5, currency: 'EGP' });
});

test('supports independent service categories', () => {
  expect(listingPayload('services', serviceValues)).toEqual({ ...serviceValues, price: 500 });
});

test.each(['0', '-1', '1.2', '2147483648'])('rejects invalid capacity %s', (capacity) => {
  expect(() => listingPayload('venues', { ...venueValues, capacity })).toThrow('capacity');
});

test.each(['', '-1', '12.345', '10000000000'])('rejects invalid price %s', (price) => {
  expect(() => listingPayload('services', { ...serviceValues, price })).toThrow('price');
});

test('creates venue using backend endpoint', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { venue } });
  await expect(saveListing('venues', providerId, venueValues)).resolves.toEqual(venue);
  expect(apiRequest).toHaveBeenCalledWith('/venues', { method: 'POST', body: listingPayload('venues', venueValues) });
});

test('edits an independent service', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { service } });
  await saveListing('services', providerId, serviceValues, service.id);
  expect(apiRequest).toHaveBeenCalledWith('/services/service-1', { method: 'PATCH', body: listingPayload('services', serviceValues) });
});

test('rejects a response for another provider', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { venue: { ...venue, providerId: 'other' } } });
  await expect(saveListing('venues', providerId, venueValues)).rejects.toThrow('identity');
});

test('deactivates a venue without deleting its database record', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { venue: { ...venue, isActive: false } } });
  await setListingActive('venues', providerId, venue.id, false);
  expect(apiRequest).toHaveBeenCalledWith('/venues/venue-1', { method: 'DELETE' });
});

test('activates a service through its status endpoint', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { service } });
  await setListingActive('services', providerId, service.id, true);
  expect(apiRequest).toHaveBeenCalledWith('/services/service-1/status', { method: 'PATCH', body: { isActive: true } });
});

test('rejects image URL with embedded credentials', () => {
  expect(() => imagePayload({ url: 'https://user:password@example.com/image.jpg', sortOrder: 0 })).toThrow('credentials');
});

test('adds venue gallery metadata', async () => {
  const values = { url: 'https://example.com/venue.jpg', altText: 'Venue exterior', sortOrder: '2', isPrimary: true };
  const image = { id: 'image-1', venueId: venue.id, ...imagePayload(values) };
  apiRequest.mockResolvedValue({ success: true, data: { image } });
  await expect(saveVenueImage(venue.id, values)).resolves.toEqual(image);
  expect(apiRequest).toHaveBeenCalledWith('/venues/venue-1/images', { method: 'POST', body: imagePayload(values) });
});

test('venue package uses string pricing and optional included services', async () => {
  const values = { name: 'Wedding package', description: '', price: '5000.00', servicePackageIds: [] };
  const pkg = { id: 'package-1', venueId: venue.id, isActive: true };
  apiRequest.mockResolvedValue({ success: true, data: pkg });
  await expect(saveListingPackage('venues', venue.id, values)).resolves.toEqual(pkg);
  expect(apiRequest).toHaveBeenCalledWith('/venues/venue-1/packages', { method: 'POST', body: { name: values.name, description: null, price: values.price, servicePackageIds: [] } });
});

test('service package uses numeric price and duration', () => {
  expect(packagePayload('services', { name: 'Gold', description: 'Photographer', price: '250.50', currency: 'egp', durationMinutes: '120' })).toEqual({ name: 'Gold', description: 'Photographer', price: 250.5, currency: 'EGP', durationMinutes: 120 });
});

test('handles venue package array response', async () => {
  const pkg = { id: 'package-1', venueId: venue.id };
  apiRequest.mockResolvedValue({ success: true, data: [pkg] });
  await expect(getListingPackages('venues', venue.id)).resolves.toEqual([pkg]);
});

test('service package status uses service-specific endpoint', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { package: { id: 'p1', serviceId: service.id, isActive: false } } });
  await setPackageActive('services', service.id, 'p1', false);
  expect(apiRequest).toHaveBeenCalledWith('/services/service-1/packages/p1/status', { method: 'PATCH', body: { isActive: false } });
});
