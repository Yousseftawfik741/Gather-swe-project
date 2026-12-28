import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { useLiveDiscoveryOptions, loadPublishedVenues, venueDiscoveryOptions } from './useLiveDiscoveryOptions';
import { getVenues } from '../services/venueService';
import { normalizeBackendVenue } from '../services/venueAdapter';
import { getMarketplaceServices } from '../services/serviceMarketplaceApi';
import { getPublicServiceProvider } from '../services/serviceCustomerApi';

jest.mock('./demoListings', () => ({ demoListingsEnabled: false }));
jest.mock('../services/venueService', () => ({ getVenues: jest.fn() }));
jest.mock('../services/venueAdapter', () => ({ normalizeBackendVenue: jest.fn((venue) => venue) }));
jest.mock('../services/serviceMarketplaceApi', () => ({ getMarketplaceServices: jest.fn() }));
jest.mock('../services/serviceCustomerApi', () => ({ getPublicServiceProvider: jest.fn() }));

const venue = (overrides = {}) => ({
  id: 'venue-1',
  name: 'Garden Venue',
  city: 'Cairo',
  type: 'GARDEN',
  capacity: 150,
  price: 45000,
  ...overrides
});

function OptionsProbe({ occasion = 'wedding', category = 'venues' }) {
  const options = useLiveDiscoveryOptions(occasion, category, () => ({}));
  return <output data-testid="options">{JSON.stringify(options)}</output>;
}

beforeEach(() => {
  jest.clearAllMocks();
  normalizeBackendVenue.mockImplementation((record) => record);
});

test('loads all pages of published venues for the selected occasion', async () => {
  getVenues
    .mockResolvedValueOnce({ venues: [venue()], pagination: { totalPages: 2 } })
    .mockResolvedValueOnce({ venues: [venue({ id: 'venue-2', city: 'Giza', type: 'HOTEL', capacity: 300, price: '80000' })], pagination: { totalPages: 2 } });

  const records = await loadPublishedVenues('wedding');

  expect(getVenues).toHaveBeenNthCalledWith(1, {
    supportedEventType: 'WEDDING', limit: 50, page: 1
  });
  expect(getVenues).toHaveBeenNthCalledWith(2, {
    supportedEventType: 'WEDDING', limit: 50, page: 2
  });
  expect(records).toHaveLength(2);
  expect(normalizeBackendVenue).toHaveBeenCalledTimes(2);
});

test('rejects an invalid venue API response instead of silently treating it as an empty catalog', async () => {
  getVenues.mockResolvedValue({ venues: null });

  await expect(loadPublishedVenues('wedding')).rejects.toThrow('Invalid venue response.');
});

test('creates sorted unique live venue discovery options', () => {
  const options = venueDiscoveryOptions([
    venue(),
    venue({ id: 'venue-2', city: 'Giza', type: 'HOTEL', capacity: 300, price: '80000' }),
    venue({ id: 'venue-3', city: 'Cairo', type: 'GARDEN', capacity: 150, price: 45000 })
  ]);

  expect(options.locations).toEqual(['Cairo', 'Giza']);
  expect(options.types).toEqual([
    { value: 'GARDEN', label: 'GARDEN' },
    { value: 'HOTEL', label: 'HOTEL' }
  ]);
  expect(options.budgets.map((item) => item.value)).toEqual(['45000', '80000']);
  expect(options.guestCounts.map((item) => item.value)).toEqual(['150', '300']);
  expect(options.supportsGuestCount).toBe(true);
});

test('populates venue search options asynchronously from the backend', async () => {
  getVenues.mockResolvedValue({ venues: [venue()], pagination: { totalPages: 1 } });

  render(<OptionsProbe />);

  await waitFor(() => {
    expect(JSON.parse(screen.getByTestId('options').textContent).locations).toEqual(['Cairo']);
  });
});

test('populates service budgets and provider locations from backend records', async () => {
  getMarketplaceServices.mockResolvedValue([
    { id: 'service-1', location: 'New Cairo, Egypt', startingPrice: 5000, currency: 'EGP' }
  ]);

  render(<OptionsProbe category="photography" />);

  await waitFor(() => {
    const options = JSON.parse(screen.getByTestId('options').textContent);
    expect(options.locations).toEqual(['New Cairo, Egypt']);
    expect(options.budgets).toEqual([{ value: '5000', label: 'Up to EGP 5,000' }]);
  });

  expect(getMarketplaceServices).toHaveBeenCalledWith({
    occasion: 'wedding', categoryId: 'photography'
  });
});

test('returns empty live options when the backend request fails', async () => {
  getVenues.mockRejectedValue(new Error('API unavailable'));

  render(<OptionsProbe />);

  await waitFor(() => {
    const options = JSON.parse(screen.getByTestId('options').textContent);
    expect(options.locations).toEqual([]);
    expect(options.types).toEqual([]);
    expect(options.budgets).toEqual([]);
  });
});


test('retrieves public provider locations when the service list omits addresses and deduplicates providers', async () => {
  getMarketplaceServices.mockResolvedValue([
    { id: 'service-1', providerId: 'provider-1', location: null, startingPrice: 5000, currency: 'EGP' },
    { id: 'service-2', providerId: 'provider-1', location: null, startingPrice: 6000, currency: 'EGP' },
    { id: 'service-3', providerId: 'provider-2', location: null, startingPrice: 1000, currency: 'USD' }
  ]);
  getPublicServiceProvider.mockImplementation(id => id === 'provider-1'
    ? Promise.resolve({ id, address: '  Giza, Egypt  ' })
    : Promise.reject(new Error('Unavailable')));
  render(<OptionsProbe category="photography" />);
  await waitFor(() => {
    const options = JSON.parse(screen.getByTestId('options').textContent);
    expect(options.locations).toEqual(['Giza, Egypt']);
    expect(options.budgets.map(item => item.value)).toEqual(['5000', '6000']);
  });
  expect(getPublicServiceProvider).toHaveBeenCalledTimes(2);
  expect(getPublicServiceProvider).toHaveBeenCalledWith('provider-1');
  expect(getPublicServiceProvider).toHaveBeenCalledWith('provider-2');
});
