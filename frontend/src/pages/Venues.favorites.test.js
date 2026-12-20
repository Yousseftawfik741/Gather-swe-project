import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { VenueFavoritesProvider } from '../context/VenueFavoritesContext';
import { getVenues } from '../services/venueService';
import { getFavoriteVenueIds, removeFavoriteVenue } from '../services/favoriteService';
import Venues from './Venues';

jest.mock('../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../services/venueService', () => ({ getVenues: jest.fn() }));
jest.mock('../services/favoriteService', () => ({
  getFavoriteVenueIds: jest.fn(),
  saveFavoriteVenue: jest.fn(),
  removeFavoriteVenue: jest.fn()
}));

const firstId = '11111111-1111-4111-8111-111111111111';
const secondId = '22222222-2222-4222-8222-222222222222';
const firstVenue = {
  id: firstId,
  name: 'Live Garden',
  description: 'A live garden listing',
  type: 'GARDEN',
  city: 'Cairo',
  capacity: 200,
  price: '10000',
  currency: 'EGP',
  images: [],
  supportedEventTypes: ['WEDDING'],
  provider: { id: 'provider-a', businessName: 'Garden Events' }
};
const secondVenue = { ...firstVenue, id: secondId, name: 'Live Hall' };
const runProtectedRequest = (action) => action();

beforeEach(() => {
  jest.resetAllMocks();
  useAuth.mockReturnValue({
    status: 'authenticated',
    isAuthenticated: true,
    user: { id: 'customer-a', role: 'CUSTOMER' },
    runProtectedRequest
  });
  getVenues.mockResolvedValue({ venues: [firstVenue, secondVenue], pagination: { totalPages: 1 } });
  getFavoriteVenueIds.mockResolvedValue([firstId]);
  removeFavoriteVenue.mockResolvedValue(undefined);
});

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/venues']}>
      <VenueFavoritesProvider>
        <Venues />
      </VenueFavoritesProvider>
    </MemoryRouter>
  );
}

test('filters real marketplace cards to saved venues and restores the full list', async () => {
  renderPage();
  expect(await screen.findByRole('heading', { name: 'Live Garden' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Live Hall' })).toBeInTheDocument();
  const filter = await screen.findByRole('checkbox', { name: 'Saved venues only' });
  fireEvent.click(filter);
  expect(screen.getByRole('heading', { name: 'Live Garden' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Live Hall' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'The Grand Garden' })).not.toBeInTheDocument();
  expect(screen.getByText('Provider: Garden Events')).toBeInTheDocument();
  fireEvent.click(filter);
  expect(screen.getByRole('heading', { name: 'Live Hall' })).toBeInTheDocument();
});

test('removes a saved card from the saved-only view after server confirmation', async () => {
  renderPage();
  await screen.findByRole('heading', { name: 'Live Garden' });
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Saved venues only' }));
  const remove = screen.getByRole('button', { name: 'Remove Live Garden from favorites' });
  fireEvent.click(remove);
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Live Garden' })).not.toBeInTheDocument());
  expect(removeFavoriteVenue).toHaveBeenCalledWith(firstId);
  expect(screen.getByText('0 venues found')).toBeInTheDocument();
});
