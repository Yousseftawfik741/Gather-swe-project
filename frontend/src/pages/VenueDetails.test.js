import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import VenueDetails from './VenueDetails';
import { getVenueById } from '../services/venueService';

jest.mock('../services/venueService', () => ({
  getVenueById: jest.fn()
}));

const venueCases = [
  ['550e8400-e29b-41d4-a716-446655440001', 'The Grand Garden'],
  ['550e8400-e29b-41d4-a716-446655440002', 'Royal Palace Hotel'],
  ['550e8400-e29b-41d4-a716-446655440003', 'Azure Beach Resort'],
  ['550e8400-e29b-41d4-a716-446655440004', 'The Royal Garden'],
  ['550e8400-e29b-41d4-a716-446655440005', 'The Grand Ballroom'],
  ['550e8400-e29b-41d4-a716-446655440006', 'Garden of Dreams'],
  ['550e8400-e29b-41d4-a716-446655440007', 'The White Palace'],
  ['550e8400-e29b-41d4-a716-446655440008', 'Rosewood Gardens'],
  ['550e8400-e29b-41d4-a716-446655440009', 'The Royal Terrace'],
  ['550e8400-e29b-41d4-a716-446655440010', 'Grand Celebration Hall']
];

function createBackendVenue(id, name) {
  return {
    id,
    name,
    description: `${name} database venue test record.`,
    type: 'GARDEN',
    address: 'Garden Street',
    city: 'Cairo',
    capacity: 250,
    price: '45000.00',
    currency: 'EGP',
    supportedEventTypes: ['WEDDING'],
    images: [{ url: '/images/backend-venue-cover.jpg', isPrimary: true, sortOrder: 0 }],
    provider: { id: '650e8400-e29b-41d4-a716-446655440000', businessName: 'Gather Venue Provider' }
  };
}

const renderDetails = (venueId) => render(
  <MemoryRouter initialEntries={[`/venues/${venueId}`]}>
    <Routes>
      <Route path="/venues" element={<h1>Venue browsing page</h1>} />
      <Route path="/venues/:venueId" element={<VenueDetails />} />
    </Routes>
  </MemoryRouter>
);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Database-backed venue details', () => {
  test.each(venueCases)(
    'opens the shared details page for %s (%s)',
    async (venueId, venueName) => {
      getVenueById.mockResolvedValue(createBackendVenue(venueId, venueName));
      renderDetails(venueId);
      expect(await screen.findByRole('heading', { name: venueName, level: 1 })).toBeInTheDocument();
      expect(getVenueById).toHaveBeenCalledWith(venueId);
    }
  );

  test('uses the primary image returned by the backend', async () => {
    getVenueById.mockResolvedValue(createBackendVenue(venueCases[3][0], venueCases[3][1]));
    const { container } = renderDetails(venueCases[3][0]);
    await screen.findByRole('heading', { name: venueCases[3][1], level: 1 });
    expect(container.querySelector('.venue-gallery-main img')).toHaveAttribute(
      'src', '/images/backend-venue-cover.jpg'
    );
  });

  test('does not invent extra gallery or video images for a single-cover venue', async () => {
    getVenueById.mockResolvedValue(createBackendVenue(venueCases[3][0], venueCases[3][1]));
    const { container } = renderDetails(venueCases[3][0]);
    await screen.findByRole('heading', { name: venueCases[3][1], level: 1 });
    expect(container.querySelectorAll('.venue-gallery-side-image')).toHaveLength(0);
    expect(container.querySelectorAll('.venue-gallery-thumbnails button')).toHaveLength(0);
    expect(screen.queryByRole('heading', { name: 'Venue Videos' })).not.toBeInTheDocument();
    expect(container.querySelector('.venue-details-gallery')).toHaveClass('venue-details-gallery-single');
  });

  test('redirects legacy non-UUID demo identifiers to venue browsing', () => {
    renderDetails('venue-004');
    expect(screen.getByRole('heading', { name: 'Venue browsing page' })).toBeInTheDocument();
    expect(getVenueById).not.toHaveBeenCalled();
  });
});
