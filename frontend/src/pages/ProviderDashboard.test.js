import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getProviderDashboard, getOwnedListings, updateProviderProfile } from '../services/providerDashboardApi';
import ProviderDashboard from './ProviderDashboard';

jest.mock('../components/Navbar', () => () => <nav>Navigation</nav>);
jest.mock('../components/Footer', () => () => <footer>Footer</footer>);
jest.mock('../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../services/providerDashboardApi', () => ({
  ...jest.requireActual('../services/providerDashboardApi'),
  getProviderDashboard: jest.fn(), getOwnedListings: jest.fn(), updateProviderProfile: jest.fn()
}));

const provider = { id: 'provider-1', userId: 'user-1', businessName: 'Gather Studio', status: 'APPROVED' };
const summary = { venues: { total: 1, active: 1, inactive: 0 }, services: { total: 2, active: 1, inactive: 1 }, bookings: { total: 1, PENDING: 1, CONFIRMED: 0, REJECTED: 0, CANCELLATION_REQUESTED: 0, CANCELLED: 0, COMPLETED: 0 } };
const runProtectedRequest = (request) => request();
const listing = { id: 'venue-1', name: 'Garden Venue', providerId: provider.id, isActive: true, price: '1000', currency: 'EGP', city: 'Cairo' };

function page(role = 'PROVIDER') {
  useAuth.mockReturnValue({ user: { id: provider.userId, role }, runProtectedRequest });
  return render(<MemoryRouter><ProviderDashboard /></MemoryRouter>);
}

beforeEach(() => {
  jest.resetAllMocks();
  getProviderDashboard.mockResolvedValue({ provider, summary });
  getOwnedListings.mockResolvedValue({ records: [listing], pagination: { page: 1, totalPages: 1, total: 1, limit: 10 } });
  updateProviderProfile.mockResolvedValue({ ...provider, businessName: 'Updated Studio' });
});

test('renders approved provider totals', async () => {
  page();
  expect(await screen.findByText('Gather Studio')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Booking overview' })).toBeInTheDocument();
  expect(screen.getByText('1 pending requests')).toBeInTheDocument();
});

test.each(['PENDING', 'REJECTED', 'SUSPENDED'])('restricts %s providers', async (status) => {
  getProviderDashboard.mockResolvedValue({ provider: { ...provider, status }, summary });
  page();
  expect(await screen.findByRole('heading', { name: 'Dashboard unavailable' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'My Listings' })).not.toBeInTheDocument();
  expect(getOwnedListings).not.toHaveBeenCalled();
});

test('blocks non-provider accounts', () => {
  page('CUSTOMER');
  expect(screen.getByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
  expect(getProviderDashboard).not.toHaveBeenCalled();
});

test('loads owned venues and switches to service listings', async () => {
  page();
  fireEvent.click(await screen.findByRole('button', { name: 'My Listings' }));
  expect(await screen.findByText('Garden Venue')).toBeInTheDocument();
  getOwnedListings.mockResolvedValue({ records: [], pagination: { page: 1, totalPages: 0, total: 0, limit: 10 } });
  fireEvent.change(screen.getByLabelText('Listing type'), { target: { value: 'services' } });
  expect(await screen.findByText('No services found for this filter.')).toBeInTheDocument();
  expect(getOwnedListings).toHaveBeenLastCalledWith('services', provider.id, 1, '', expect.anything());
});

test('saves changes to the business profile', async () => {
  page();
  fireEvent.click(await screen.findByRole('button', { name: 'Business profile' }));
  fireEvent.change(screen.getByLabelText('Business name'), { target: { value: 'Updated Studio' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save business profile' }));
  expect(await screen.findByText('Business profile saved.')).toBeInTheDocument();
  expect(updateProviderProfile).toHaveBeenCalledWith(expect.objectContaining({ businessName: 'Updated Studio' }), provider.userId);
});

test('reports dashboard errors and supports retry', async () => {
  getProviderDashboard.mockRejectedValueOnce(new Error('Server unavailable'));
  page();
  expect(await screen.findByRole('alert')).toHaveTextContent('Server unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Refresh dashboard' }));
  await waitFor(() => expect(getProviderDashboard).toHaveBeenCalledTimes(2));
  expect(await screen.findByText('Gather Studio')).toBeInTheDocument();
});
