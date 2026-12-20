import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { VenueFavoritesProvider } from '../context/VenueFavoritesContext';
import { VenueFavoriteButton, VenueFavoriteControls } from './VenueFavoriteControls';
import { getFavoriteVenueIds, saveFavoriteVenue, removeFavoriteVenue } from '../services/favoriteService';

jest.mock('../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../services/favoriteService', () => ({
  getFavoriteVenueIds: jest.fn(),
  saveFavoriteVenue: jest.fn(),
  removeFavoriteVenue: jest.fn()
}));

const venue = { id: '11111111-1111-4111-8111-111111111111', name: 'Live Garden' };
const secondVenue = { id: '22222222-2222-4222-8222-222222222222', name: 'Live Hall' };
const demo = { id: 'venue-001', name: 'Demo venue' };
const runProtectedRequest = (action) => action();
const customer = { status: 'authenticated', isAuthenticated: true, user: { id: 'customer-a', role: 'CUSTOMER' }, runProtectedRequest };

function LocationProbe() {
  const location = useLocation();
  return <output aria-label="Current page">{location.pathname}</output>;
}

function Fixture({ onFilter = () => {} }) {
  return (
    <MemoryRouter initialEntries={['/venues?occasion=wedding']}>
      <VenueFavoritesProvider>
        <VenueFavoriteControls favoriteOnly={false} onFavoriteOnlyChange={onFilter} />
        <VenueFavoriteButton venue={venue} />
        <VenueFavoriteButton venue={secondVenue} />
        <VenueFavoriteButton venue={demo} />
        <LocationProbe />
      </VenueFavoritesProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  jest.resetAllMocks();
  useAuth.mockReturnValue(customer);
  getFavoriteVenueIds.mockResolvedValue([]);
  saveFavoriteVenue.mockResolvedValue({});
  removeFavoriteVenue.mockResolvedValue(undefined);
});

test('restores existing saved venues and communicates pressed state', async () => {
  getFavoriteVenueIds.mockResolvedValue([venue.id]);
  render(<Fixture />);
  const button = await screen.findByRole('button', { name: 'Remove Live Garden from favorites' });
  expect(button).toHaveAttribute('aria-pressed', 'true');
  expect(button).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Save Live Hall to favorites' })).toHaveAttribute('aria-pressed', 'false');
  expect(screen.queryByRole('button', { name: /Demo venue/ })).not.toBeInTheDocument();
});

test('saves and removes a venue without leaving the current page', async () => {
  render(<Fixture />);
  const save = await screen.findByRole('button', { name: 'Save Live Garden to favorites' });
  await waitFor(() => expect(save).toBeEnabled());
  fireEvent.click(save);
  const remove = await screen.findByRole('button', { name: 'Remove Live Garden from favorites' });
  expect(saveFavoriteVenue).toHaveBeenCalledWith(venue.id);
  fireEvent.click(remove);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save Live Garden to favorites' })).toBeEnabled());
  expect(removeFavoriteVenue).toHaveBeenCalledWith(venue.id);
  expect(screen.getByLabelText('Current page')).toHaveTextContent('/venues');
});

test('offers sign in to guests without fetching private favorites', () => {
  useAuth.mockReturnValue({ ...customer, status: 'unauthenticated', isAuthenticated: false, user: null });
  render(<Fixture />);
  expect(screen.getByRole('link', { name: 'Sign in to save Live Garden' })).toHaveAttribute('href', '/login');
  expect(screen.queryByRole('link', { name: /Demo venue/ })).not.toBeInTheDocument();
  expect(getFavoriteVenueIds).not.toHaveBeenCalled();
});

test('does not load or mutate customer favorites for non-customer roles', () => {
  useAuth.mockReturnValue({ ...customer, user: { id: 'provider-a', role: 'PROVIDER' } });
  render(<Fixture />);
  expect(screen.queryByRole('button', { name: /favorites/ })).not.toBeInTheDocument();
  expect(getFavoriteVenueIds).not.toHaveBeenCalled();
});

test('prevents overlapping save or remove requests', async () => {
  let resolveSave;
  saveFavoriteVenue.mockReturnValue(new Promise((resolve) => { resolveSave = resolve; }));
  render(<Fixture />);
  const save = await screen.findByRole('button', { name: 'Save Live Garden to favorites' });
  await waitFor(() => expect(save).toBeEnabled());
  fireEvent.click(save);
  expect(save).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Save Live Hall to favorites' })).toBeDisabled();
  fireEvent.click(save);
  expect(saveFavoriteVenue).toHaveBeenCalledTimes(1);
  await act(async () => resolveSave({}));
  expect(screen.getByRole('button', { name: 'Remove Live Garden from favorites' })).toBeEnabled();
});

test('requires reloading after an uncertain update and recovers from the server', async () => {
  saveFavoriteVenue.mockRejectedValueOnce(new Error('Unable to connect'));
  getFavoriteVenueIds.mockResolvedValueOnce([]).mockResolvedValueOnce([venue.id]);
  render(<Fixture />);
  const save = await screen.findByRole('button', { name: 'Save Live Garden to favorites' });
  await waitFor(() => expect(save).toBeEnabled());
  fireEvent.click(save);
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to connect');
  expect(save).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Reload saved venues' }));
  expect(await screen.findByRole('button', { name: 'Remove Live Garden from favorites' })).toBeEnabled();
  expect(saveFavoriteVenue).toHaveBeenCalledTimes(1);
});

test('restores from an initial loading failure', async () => {
  getFavoriteVenueIds.mockRejectedValueOnce(new Error('Server unavailable')).mockResolvedValueOnce([]);
  render(<Fixture />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Server unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Reload saved venues' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save Live Garden to favorites' })).toBeEnabled());
});

test('discards favorites from the previous signed-in account', async () => {
  getFavoriteVenueIds.mockResolvedValueOnce([venue.id]).mockResolvedValueOnce([secondVenue.id]);
  const { rerender } = render(<Fixture />);
  expect(await screen.findByRole('button', { name: 'Remove Live Garden from favorites' })).toBeEnabled();
  useAuth.mockReturnValue({ ...customer, user: { id: 'customer-b', role: 'CUSTOMER' } });
  rerender(<Fixture />);
  expect(await screen.findByRole('button', { name: 'Remove Live Hall from favorites' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Save Live Garden to favorites' })).toHaveAttribute('aria-pressed', 'false');
});

test('exposes a saved venues filter to the marketplace', async () => {
  const onFilter = jest.fn();
  render(<Fixture onFilter={onFilter} />);
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Saved venues only' }));
  expect(onFilter).toHaveBeenCalledWith(true);
});
