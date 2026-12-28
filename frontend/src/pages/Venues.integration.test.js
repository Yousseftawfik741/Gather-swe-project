import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { getVenues } from '../services/venueService';
import Venues from './Venues';

jest.mock('../services/venueService', () => ({
  getVenues: jest.fn()
}));

const firstVenue = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Database Garden',
  description: 'A database-backed garden venue',
  type: 'GARDEN',
  address: 'Garden Street',
  city: 'Alexandria',
  capacity: 150,
  price: '35000.00',
  currency: 'EGP',
  supportedEventTypes: ['WEDDING'],
  images: [
    {
      url: '/images/database-garden.jpg',
      isPrimary: true,
      sortOrder: 0
    }
  ],
  provider: {
    id: '33333333-3333-4333-8333-333333333333',
    businessName: 'Garden Provider'
  }
};

const secondVenue = {
  ...firstVenue,
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Database Conference Hall',
  description: 'A database-backed conference venue',
  type: 'CONFERENCE_HALL',
  capacity: 600,
  price: '120000.00',
  supportedEventTypes: ['CONFERENCE'],
  images: []
};

const makePage = (venues, page = 1, totalPages = 1) => ({
  venues,
  pagination: {
    page,
    limit: 50,
    total: venues.length,
    totalPages
  }
});

const renderPage = (initialEntry = '/venues') =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Venues />
    </MemoryRouter>
  );

beforeEach(() => {
  jest.resetAllMocks();
  getVenues.mockResolvedValue(makePage([]));
});

describe('Venue marketplace API integration', () => {
  test('renders database venues without adding demo records', async () => {
    getVenues.mockResolvedValue(makePage([firstVenue]));

    renderPage();

    expect(
      await screen.findByRole('heading', { name: firstVenue.name })
    ).toBeInTheDocument();

    expect(document.querySelectorAll('.venue-card')).toHaveLength(1);
    expect(screen.queryByRole('heading', { name: 'The Grand Garden' })).not.toBeInTheDocument();
  });

  test('requests all available API pages', async () => {
    getVenues
      .mockResolvedValueOnce(makePage([firstVenue], 1, 2))
      .mockResolvedValueOnce(makePage([secondVenue], 2, 2));

    renderPage();

    expect(
      await screen.findByRole('heading', { name: secondVenue.name })
    ).toBeInTheDocument();

    expect(getVenues).toHaveBeenNthCalledWith(1, {
      page: 1,
      limit: 50
    });

    expect(getVenues).toHaveBeenNthCalledWith(2, {
      page: 2,
      limit: 50
    });

    expect(document.querySelectorAll('.venue-card')).toHaveLength(2);
  });

  test('does not display duplicate database identifiers', async () => {
    getVenues
      .mockResolvedValueOnce(makePage([firstVenue], 1, 2))
      .mockResolvedValueOnce(makePage([firstVenue], 2, 2));

    renderPage();

    await screen.findByRole('heading', { name: firstVenue.name });

    expect(
      screen.getAllByRole('heading', { name: firstVenue.name })
    ).toHaveLength(1);

    expect(document.querySelectorAll('.venue-card')).toHaveLength(1);
  });

  test('does not show demo venues when the live API fails', async () => {
    getVenues.mockRejectedValue(new Error('Server unavailable'));

    renderPage();

    expect(
      await screen.findByText(/Live marketplace data is currently unavailable/)
    ).toBeInTheDocument();

    expect(document.querySelectorAll('.venue-card')).toHaveLength(0);
  });

  test('shows loading status while requesting database venues', async () => {
    let resolveRequest;

    getVenues.mockReturnValue(
      new Promise((resolve) => {
        resolveRequest = resolve;
      })
    );

    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent(
      'Checking for available marketplace venues'
    );

    await act(async () => {
      resolveRequest(makePage([]));
    });

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('links database venues using their UUID', async () => {
    getVenues.mockResolvedValue(makePage([firstVenue]));

    renderPage();

    const link = await screen.findByRole('link', {
      name: /Database Garden/
    });

    expect(link).toHaveAttribute(
      'href',
      `/venues/${firstVenue.id}`
    );
  });

  test('filters database venues by location', async () => {
    getVenues.mockResolvedValue(makePage([firstVenue]));

    renderPage();

    await screen.findByRole('heading', { name: firstVenue.name });

    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: 'Alexandria' }
    });

    expect(document.querySelectorAll('.venue-card')).toHaveLength(1);

    expect(
      screen.getByRole('heading', { name: firstVenue.name })
    ).toBeInTheDocument();
  });

  test('filters database venues by wedding occasion', async () => {
    getVenues.mockResolvedValue(
      makePage([firstVenue, secondVenue])
    );

    renderPage('/venues?occasion=wedding');

    await screen.findByRole('heading', { name: firstVenue.name });

    expect(
      screen.queryByRole('heading', { name: secondVenue.name })
    ).not.toBeInTheDocument();

    expect(document.querySelectorAll('.venue-card')).toHaveLength(1);
  });

  test('sorts database venues returned by the API', async () => {
    getVenues.mockResolvedValue(
      makePage([firstVenue, secondVenue])
    );

    renderPage();

    await screen.findByRole('heading', { name: secondVenue.name });

    fireEvent.change(screen.getByLabelText('Sort by'), {
      target: { value: 'price-low' }
    });

    const cards = document.querySelectorAll('.venue-card');

    expect(cards[0]).toHaveTextContent(firstVenue.name);
    expect(cards[cards.length - 1]).toHaveTextContent(secondVenue.name);
  });

  test('displays a placeholder for database venues without images', async () => {
    getVenues.mockResolvedValue(makePage([secondVenue]));

    renderPage();

    expect(
      await screen.findByRole('img', {
        name: `${secondVenue.name} image unavailable`
      })
    ).toBeInTheDocument();
  });

  test('displays the primary database venue image', async () => {
    getVenues.mockResolvedValue(makePage([firstVenue]));

    renderPage();

    const image = await screen.findByRole('img', {
      name: `${firstVenue.name} venue`
    });

    expect(image).toHaveAttribute(
      'src',
      '/images/database-garden.jpg'
    );
  });

  test('handles an invalid API response without showing demo records', async () => {
    getVenues.mockResolvedValue({ venues: null });

    renderPage();

    expect(
      await screen.findByText(/Live marketplace data is currently unavailable/)
    ).toBeInTheDocument();

    expect(document.querySelectorAll('.venue-card')).toHaveLength(0);
  });

  test('shows an empty state when no database venues are published', async () => {
    renderPage();

    await waitFor(() => {
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    expect(document.querySelectorAll('.venue-card')).toHaveLength(0);
  });
});