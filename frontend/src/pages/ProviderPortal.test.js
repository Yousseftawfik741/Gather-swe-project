import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProviderPortal from './ProviderPortal';
import { useAuth } from '../context/AuthContext';
import { getMyProviderProfile, submitProviderApplication } from '../services/providerApplicationApi';

jest.mock('../components/Navbar', () => () => null);
jest.mock('../components/Footer', () => () => null);
jest.mock('../context/AuthContext');
jest.mock('../services/providerApplicationApi', () => ({
  ...jest.requireActual('../services/providerApplicationApi'),
  getMyProviderProfile: jest.fn(),
  submitProviderApplication: jest.fn()
}));

const record = { id: 'provider-1', userId: 'user-1', businessName: 'Gather Studio', status: 'PENDING' };
const restoreSession = jest.fn();
const runProtectedRequest = (request) => request();

function page(role = 'CUSTOMER') {
  useAuth.mockReturnValue({ user: { id: 'user-1', role }, restoreSession, runProtectedRequest });
  render(<MemoryRouter><ProviderPortal /></MemoryRouter>);
}

function fillApplication() {
  fireEvent.change(screen.getByLabelText('Business name *'), { target: { value: 'Gather Studio' } });
  fireEvent.click(screen.getByRole('checkbox'));
}

beforeEach(() => {
  jest.resetAllMocks();
  restoreSession.mockResolvedValue({ id: 'user-1', role: 'PROVIDER' });
  getMyProviderProfile.mockResolvedValue(record);
  submitProviderApplication.mockResolvedValue(record);
});

test('lets customers open the provider application', () => {
  page();
  expect(screen.getByRole('heading', { name: 'Become a Gather provider' })).toBeInTheDocument();
  expect(getMyProviderProfile).not.toHaveBeenCalled();
});

test('requires validation and explicit account conversion acknowledgement', () => {
  page();
  fireEvent.click(screen.getByRole('button', { name: 'Submit provider application' }));
  expect(screen.getByText(/Enter a business name between/)).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent(/Confirm that you understand/);
  expect(submitProviderApplication).not.toHaveBeenCalled();
});

test('submits an application and refreshes the authenticated role', async () => {
  page();
  fillApplication();
  fireEvent.click(screen.getByRole('button', { name: 'Submit provider application' }));
  await waitFor(() => expect(restoreSession).toHaveBeenCalledTimes(1));
  expect(submitProviderApplication).toHaveBeenCalledWith(expect.objectContaining({ businessName: 'Gather Studio' }), 'user-1');
  expect(screen.getByRole('button', { name: 'Submit provider application' })).toBeDisabled();
});

test('blocks duplicate application requests while submitting', async () => {
  submitProviderApplication.mockReturnValue(new Promise(() => {}));
  page();
  fillApplication();
  fireEvent.click(screen.getByRole('button', { name: 'Submit provider application' }));
  expect(screen.getByRole('button', { name: 'Submitting application...' })).toBeDisabled();
  expect(submitProviderApplication).toHaveBeenCalledTimes(1);
});

test('requires account verification after an ambiguous submission', async () => {
  submitProviderApplication.mockRejectedValue({ status: 0 });
  page();
  fillApplication();
  fireEvent.click(screen.getByRole('button', { name: 'Submit provider application' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/could not be confirmed/);
  expect(screen.getByRole('button', { name: 'Submit provider application' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Verify account status' }));
  await waitFor(() => expect(restoreSession).toHaveBeenCalledTimes(1));
});

test.each([
  ['PENDING', 'Pending approval'],
  ['APPROVED', 'Approved'],
  ['REJECTED', 'Rejected'],
  ['SUSPENDED', 'Suspended']
])('displays the server %s application status', async (status, label) => {
  getMyProviderProfile.mockResolvedValue({ ...record, status });
  page('PROVIDER');
  expect(await screen.findByText(label, { exact: true })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Submit provider application' })).not.toBeInTheDocument();
});

test('refreshes the application status without resubmitting', async () => {
  getMyProviderProfile.mockResolvedValueOnce(record).mockResolvedValueOnce({ ...record, status: 'APPROVED' });
  page('PROVIDER');
  await screen.findByText('Pending approval');
  fireEvent.click(screen.getByRole('button', { name: 'Refresh application status' }));
  expect(await screen.findByText('Approved', { exact: true })).toBeInTheDocument();
  expect(submitProviderApplication).not.toHaveBeenCalled();
});

test('handles application status failures and retries', async () => {
  getMyProviderProfile.mockRejectedValueOnce(new Error('Server unavailable')).mockResolvedValueOnce(record);
  page('PROVIDER');
  expect(await screen.findByRole('alert')).toHaveTextContent('Server unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Refresh application status' }));
  expect(await screen.findByText('Pending approval')).toBeInTheDocument();
});

test('does not allow administrators to create a provider application', () => {
  page('ADMIN');
  expect(screen.getByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
  expect(submitProviderApplication).not.toHaveBeenCalled();
  expect(getMyProviderProfile).not.toHaveBeenCalled();
});
