import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProviderPortal from './ProviderPortal';
import { useAuth } from '../context/AuthContext';
import { getMyProviderProfile } from '../services/providerApplicationApi';

jest.mock('../components/Navbar', () => () => null);
jest.mock('../components/Footer', () => () => null);
jest.mock('../context/AuthContext');
jest.mock('../services/providerApplicationApi', () => ({
  ...jest.requireActual('../services/providerApplicationApi'),
  getMyProviderProfile: jest.fn()
}));

const record = { id: 'provider-1', userId: 'user-1', businessName: 'Gather Studio', status: 'PENDING' };
const runProtectedRequest = (request) => request();

function page(role = 'PROVIDER') {
  useAuth.mockReturnValue({ user: { id: 'user-1', role }, runProtectedRequest });
  render(<MemoryRouter><ProviderPortal /></MemoryRouter>);
}

beforeEach(() => {
  jest.resetAllMocks();
  getMyProviderProfile.mockResolvedValue(record);
});

test.each(['CUSTOMER', 'ADMIN'])('denies %s accounts access to provider status', (role) => {
  page(role);
  expect(screen.getByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
  expect(getMyProviderProfile).not.toHaveBeenCalled();
});

test.each([
  ['PENDING', 'Pending approval'],
  ['APPROVED', 'Active'],
  ['REJECTED', 'Rejected'],
  ['SUSPENDED', 'Suspended']
])('displays the server %s application status', async (status, label) => {
  getMyProviderProfile.mockResolvedValue({ ...record, status });
  page();
  expect(await screen.findByText(label, { exact: true })).toBeInTheDocument();
  const dashboard = screen.queryByRole('link', { name: 'Open Provider Dashboard' });
  if (status === 'APPROVED') expect(dashboard).toHaveAttribute('href', '/provider/dashboard');
  else expect(dashboard).not.toBeInTheDocument();
});

test('explains that pending providers require approval', async () => {
  page();
  expect(await screen.findByText(/awaiting administrator approval/)).toBeInTheDocument();
});

test('displays an administrator rejection reason', async () => {
  getMyProviderProfile.mockResolvedValue({ ...record, status: 'REJECTED', rejectionReason: 'Missing business information' });
  page();
  expect(await screen.findByText('Reason: Missing business information')).toBeInTheDocument();
});

test('refreshes application status from the server', async () => {
  getMyProviderProfile.mockResolvedValueOnce(record).mockResolvedValueOnce({ ...record, status: 'APPROVED' });
  page();
  await screen.findByText('Pending approval');
  fireEvent.click(screen.getByRole('button', { name: 'Refresh business status' }));
  expect(await screen.findByText('Active', { exact: true })).toBeInTheDocument();
  expect(getMyProviderProfile).toHaveBeenCalledTimes(2);
});

test('handles application status failures and retries', async () => {
  getMyProviderProfile.mockRejectedValueOnce(new Error('Server unavailable')).mockResolvedValueOnce(record);
  page();
  expect(await screen.findByRole('alert')).toHaveTextContent('Server unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Refresh business status' }));
  expect(await screen.findByText('Pending approval')).toBeInTheDocument();
});
