import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminDashboard from './AdminDashboard';
import { useAuth } from '../context/AuthContext';
import { getAdminOverview, getAdminRecords, getAdminUser, setAdminAccountStatus, setAdminProviderStatus, setAdminListingStatus } from '../services/adminApi';

jest.mock('../components/Navbar', () => () => <nav>Navigation</nav>);
jest.mock('../components/Footer', () => () => <footer>Footer</footer>);
jest.mock('../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../components/ProviderOperations', () => ({ WorkspaceNotifications: () => <section>Notifications workspace</section>, ProviderReviews: () => <section>Listing reviews</section> }));
jest.mock('../services/adminApi', () => ({ ...jest.requireActual('../services/adminApi'), getAdminOverview: jest.fn(), getAdminRecords: jest.fn(), getAdminUser: jest.fn(), setAdminAccountStatus: jest.fn(), setAdminProviderStatus: jest.fn(), setAdminListingStatus: jest.fn() }));

const runProtectedRequest = (request) => request();
const user = { id: 'u1', firstName: 'Sample', lastName: 'User', email: 'sample@example.com', role: 'CUSTOMER', isActive: true };
const provider = { id: 'p1', businessName: 'Garden Events', status: 'PENDING', user };
const venue = { id: 'v1', name: 'Garden Venue', isActive: true, isModerationActive: true };
const page = (records) => ({ records, pagination: { page: 1, limit: 12, total: records.length, totalPages: 1 } });

beforeEach(() => {
  jest.resetAllMocks();
  useAuth.mockReturnValue({ user: { id: 'admin1', role: 'ADMIN' }, runProtectedRequest });
  getAdminOverview.mockResolvedValue({ providers: 1, users: 3, venues: 5, services: 7 });
  getAdminRecords.mockImplementation((kind) => Promise.resolve(page(kind === 'providers' ? [provider] : kind === 'users' ? [user, { ...user, id: 'admin1', role: 'ADMIN', firstName: 'Admin' }] : [venue])));
});
function setup() { return render(<MemoryRouter><AdminDashboard /></MemoryRouter>); }

test('denies nonadmin access without requesting administration records', () => {
  useAuth.mockReturnValue({ user: { id: 'u1', role: 'CUSTOMER' }, runProtectedRequest });
  setup();
  expect(screen.getByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
  expect(getAdminOverview).not.toHaveBeenCalled();
});
test('displays real overview totals', async () => {
  setup();
  expect(await screen.findByText('Pending applications')).toBeInTheDocument();
  expect(screen.getByText('7')).toBeInTheDocument();
});
test('approves a provider only after confirmation', async () => {
  setAdminProviderStatus.mockResolvedValue({ ...provider, status: 'APPROVED' });
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Provider applications' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Approve application' }));
  expect(setAdminProviderStatus).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decision' }));
  expect(await screen.findByText('Administrative decision saved.')).toBeInTheDocument();
  expect(setAdminProviderStatus).toHaveBeenCalledWith(provider, 'APPROVED', '');
});
test('allows customer status changes while protecting admins', async () => {
  setAdminAccountStatus.mockResolvedValue({ ...user, isActive: false });
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Users' }));
  expect(await screen.findByText('Protected administrator')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Deactivate account' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decision' }));
  await waitFor(() => expect(setAdminAccountStatus).toHaveBeenCalledWith(user, false));
});
test('filters users by search and role', async () => {
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Users' }));
  await screen.findByText('Sample User');
  fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'CUSTOMER' } });
  fireEvent.change(screen.getByLabelText('Search users'), { target: { value: 'Sample' } });
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  await waitFor(() => expect(getAdminRecords).toHaveBeenCalledWith('users', expect.objectContaining({ role: 'CUSTOMER', search: 'Sample' }), expect.any(Object)));
});
test('views provider details and offers supported status transitions', async () => {
  getAdminRecords.mockResolvedValue(page([{ ...user, role: 'PROVIDER', provider }]));
  getAdminUser.mockResolvedValue({ ...user, role: 'PROVIDER', provider: { ...provider, status: 'APPROVED' } });
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Users' }));
  fireEvent.click(await screen.findByRole('button', { name: 'View user details' }));
  expect(await screen.findByRole('button', { name: 'Suspend provider' })).toBeInTheDocument();
});
test('restricts venue visibility after confirmation', async () => {
  setAdminListingStatus.mockResolvedValue({ ...venue, isModerationActive: false });
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Venues' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Reject listing' }));
  fireEvent.change(screen.getByLabelText('Rejection reason'), { target: { value: 'Missing information' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decision' }));
  await waitFor(() => expect(setAdminListingStatus).toHaveBeenCalledWith('venues', venue, 'REJECTED', 'Missing information'));
});
test('shows existing reviews without unsupported moderation actions', async () => {
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Services' }));
  fireEvent.click(await screen.findByRole('button', { name: 'View reviews' }));
  expect(screen.getByText('Listing reviews')).toBeInTheDocument();
});
test('displays backend-defined categories and notifications', () => {
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Categories' }));
  expect(screen.getByText('Photography and videography')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  expect(screen.getByText('Notifications workspace')).toBeInTheDocument();
});
