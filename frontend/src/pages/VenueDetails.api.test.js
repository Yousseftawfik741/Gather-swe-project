import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import VenueDetails from './VenueDetails';
import { getVenueById } from '../services/venueService';

jest.mock('../services/venueService', () => ({
  getVenueById: jest.fn()
}));

const backendVenue = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Database Garden',
  description: 'A database-backed wedding venue.',
  type: 'GARDEN',
  address: 'Garden Street',
  city: 'Cairo',
  capacity: 300,
  price: '45000.00',
  currency: 'EGP',
  rating: null,
  supportedEventTypes: ['WEDDING'],
  images: [
    {
      url: '/images/database-garden.jpg',
      isPrimary: true,
      sortOrder: 0
    }
  ],
  provider: {
    id: '650e8400-e29b-41d4-a716-446655440000',
    businessName: 'Garden Provider'
  }
};

const renderDetails = (venueId) =>
  render(
    <MemoryRouter initialEntries={[`/venues/${venueId}`]}>
      <Routes>
        <Route
          path="/venues"
          element={<h1>Venue browsing page</h1>}
        />
        <Route
          path="/venues/:venueId"
          element={<VenueDetails />}
        />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  jest.resetAllMocks();
});

describe('Venue details API integration', () => {
  test('does not request removed demo venue identifiers from the backend', () => {
    renderDetails('venue-001');

    expect(
      screen.getByRole('heading', {
        name: 'Venue browsing page'
      })
    ).toBeInTheDocument();

    expect(getVenueById).not.toHaveBeenCalled();
  });

  test('fetches a database venue using its UUID', async () => {
    getVenueById.mockResolvedValue(backendVenue);

    renderDetails(backendVenue.id);

    expect(
      await screen.findByRole('heading', {
        name: 'Database Garden',
        level: 1
      })
    ).toBeInTheDocument();

    expect(getVenueById).toHaveBeenCalledTimes(1);
    expect(getVenueById).toHaveBeenCalledWith(backendVenue.id);
  });

  test('displays the database venue cover image', async () => {
    getVenueById.mockResolvedValue(backendVenue);

    const { container } = renderDetails(backendVenue.id);

    await screen.findByRole('heading', {
      name: 'Database Garden',
      level: 1
    });

    expect(
      container.querySelector('.venue-gallery-main img')
    ).toHaveAttribute('src', '/images/database-garden.jpg');
  });

  test('shows a loading status while fetching venue details', async () => {
    let resolveRequest;

    getVenueById.mockReturnValue(
      new Promise((resolve) => {
        resolveRequest = resolve;
      })
    );

    renderDetails(backendVenue.id);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading venue details'
    );

    resolveRequest(backendVenue);

    expect(
      await screen.findByRole('heading', {
        name: 'Database Garden',
        level: 1
      })
    ).toBeInTheDocument();
  });

  test('shows an error when the backend request fails', async () => {
    getVenueById.mockRejectedValue(
      new Error('Server unavailable')
    );

    renderDetails(backendVenue.id);

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Unable to load this venue'
    );

    expect(
      screen.getByRole('link', { name: 'Back to venues' })
    ).toHaveAttribute('href', '/venues');
  });

  test('redirects invalid non-UUID identifiers without an API request', () => {
    renderDetails('invalid-venue');

    expect(
      screen.getByRole('heading', {
        name: 'Venue browsing page'
      })
    ).toBeInTheDocument();

    expect(getVenueById).not.toHaveBeenCalled();
  });
});

test('handles a missing database venue', async () => {
  getVenueById.mockRejectedValue(
    Object.assign(new Error('Venue not found'), {
      status: 404
    })
  );

  renderDetails(backendVenue.id);

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'This venue is no longer available or could not be found.'
  );
});

test('renders a database venue without images', async () => {
  getVenueById.mockResolvedValue({
    ...backendVenue,
    images: []
  });

  renderDetails(backendVenue.id);

  expect(
    await screen.findByRole('heading', {
      name: backendVenue.name,
      level: 1
    })
  ).toBeInTheDocument();
});

test('rejects an invalid database venue response', async () => {
  getVenueById.mockResolvedValue(null);

  renderDetails(backendVenue.id);

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to load this venue'
  );
});
