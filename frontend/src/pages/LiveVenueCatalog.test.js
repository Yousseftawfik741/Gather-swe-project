import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PopularWeddingSettings from '../components/PopularWeddingSettings';
import { getVenues } from '../services/venueService';
import { loadPublishedVenues, venueDiscoveryOptions } from '../utils/useLiveDiscoveryOptions';
import { buildWeddingSearchDestination } from '../utils/weddingSearch';

jest.mock('../services/venueService');
jest.mock('../utils/demoListings', () => ({ demoListingsEnabled: false }));

const venue = {
  id: 'a72e5b03-e3d4-4ef1-a725-000000000001', name: 'Server-only garden',
  type: 'GARDEN', city: 'New server city', description: 'Backend record',
  address: 'Verified example address', capacity: 777, price: '12345',
  currency: 'EGP', supportedEventTypes: ['WEDDING'],
  images: [{ url: 'https://example.com/server-garden.jpg', isPrimary: true }]
};
beforeEach(() => jest.resetAllMocks());

test('popular venue categories use server images and not old fixture images', async () => {
  getVenues.mockResolvedValue({ venues: [venue] });
  render(<MemoryRouter><PopularWeddingSettings /></MemoryRouter>);
  expect(await screen.findByRole('img', { name: 'Garden weddings' })).toHaveAttribute('src', venue.images[0].url);
  expect(screen.queryByText('Luxury hotel weddings')).not.toBeInTheDocument();
  expect(getVenues).toHaveBeenCalledWith(expect.objectContaining({ supportedEventType: 'WEDDING' }));
});

test('empty database never displays static popular settings', async () => {
  getVenues.mockResolvedValue({ venues: [] });
  render(<MemoryRouter><PopularWeddingSettings /></MemoryRouter>);
  expect(await screen.findByText('No wedding settings have been published yet.')).toBeInTheDocument();
  expect(screen.queryByRole('img', { name: 'Garden weddings' })).not.toBeInTheDocument();
});

test('filter options and navigation derive from the returned venue records', async () => {
  getVenues.mockResolvedValue({ venues: [venue] });
  const options = venueDiscoveryOptions(await loadPublishedVenues('wedding'));
  expect(options.locations).toEqual(['New server city']);
  expect(options.guestCounts).toEqual([{ value: '777', label: '777 guests' }]);
  expect(buildWeddingSearchDestination({ category: 'venues', guestRange: '777', budget: '12345', venueType: 'Gardens' }, '2026-12-26', options).isValid).toBe(true);
  expect(buildWeddingSearchDestination({ category: 'venues', budget: '45000' }, '2026-12-26', options).isValid).toBe(false);
});
