import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { AuthProvider } from '../context/AuthContext';
import Login from '../pages/Login';
import { AuthApiError, getCurrentUser, loginUser, logoutUser } from '../services/authService';
import GuestRoute from './GuestRoute';
import ProtectedRoute from './ProtectedRoute';

jest.mock('../services/authService', () => ({
  ...jest.requireActual('../services/authService'),
  getCurrentUser: jest.fn(),
  loginUser: jest.fn(),
  logoutUser: jest.fn()
}));

const users = {
  ADMIN: { id: 'admin-test-001', firstName: 'Gather', lastName: 'Administrator', email: 'admin@example.com', role: 'ADMIN' },
  CUSTOMER: { id: 'customer-test-001', firstName: 'Gather', lastName: 'Customer', email: 'customer@example.com', role: 'CUSTOMER' },
  PROVIDER: { id: 'provider-test-001', firstName: 'Gather', lastName: 'Provider', email: 'provider@example.com', role: 'PROVIDER' }
};

function response(role = 'ADMIN') {
  return { success: true, data: { user: users[role] } };
}

function unauthorized() {
  return new AuthApiError('Authentication required', 401);
}

beforeEach(() => {
  jest.resetAllMocks();
  getCurrentUser.mockRejectedValue(unauthorized());
  loginUser.mockResolvedValue(response('ADMIN'));
  logoutUser.mockResolvedValue({ success: true });
});

function renderFlow(entry = '/admin/login') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<h1>Gather homepage</h1>} />
          <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
          <Route path="/partner/login" element={<GuestRoute><Login /></GuestRoute>} />
          <Route path="/admin/login" element={<GuestRoute><Login /></GuestRoute>} />
          <Route path="/admin" element={<ProtectedRoute allowedRoles={['ADMIN']}><Navbar /><h1>Administrator dashboard test area</h1></ProtectedRoute>} />
          <Route path="/provider/dashboard" element={<ProtectedRoute allowedRoles={['PROVIDER']}><h1>Provider dashboard test area</h1></ProtectedRoute>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

async function submitLogin({ email = 'admin@example.com', password = 'TestPassword123!' } = {}) {
  const button = await screen.findByRole('button', { name: 'Sign in' });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Password', { exact: true }), { target: { value: password } });
  fireEvent.click(button);
}

const adminDashboard = () => screen.findByRole('heading', { name: 'Administrator dashboard test area' });

describe('Independent administrator authentication', () => {
  test('authenticates an administrator through the dedicated administrator login route', async () => {
    renderFlow('/admin/login');
    expect(await screen.findByRole('heading', { name: 'Administrator login' })).toBeInTheDocument();
    await submitLogin();
    expect(await adminDashboard()).toBeInTheDocument();
    expect(loginUser).toHaveBeenCalledWith({ email: 'admin@example.com', password: 'TestPassword123!', accountType: 'admin' });
  });

  test('does not treat a customer login URL query as administrator authorization', async () => {
    loginUser.mockResolvedValue(response('CUSTOMER'));
    renderFlow('/login?accountType=ADMIN');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    await submitLogin({ email: 'customer@example.com' });
    expect(loginUser).toHaveBeenCalledWith({ email: 'customer@example.com', password: 'TestPassword123!', accountType: 'customer' });
    expect(await screen.findByRole('heading', { name: 'Gather homepage' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Administrator dashboard test area' })).not.toBeInTheDocument();
  });

  test('authenticates providers through the dedicated partner login route', async () => {
    loginUser.mockResolvedValue(response('PROVIDER'));
    renderFlow('/partner/login');
    expect(await screen.findByRole('heading', { name: 'Gather Partners login' })).toBeInTheDocument();
    await submitLogin({ email: 'provider@example.com' });
    expect(await screen.findByRole('heading', { name: 'Provider dashboard test area' })).toBeInTheDocument();
    expect(loginUser).toHaveBeenCalledWith({ email: 'provider@example.com', password: 'TestPassword123!', accountType: 'provider' });
  });

  test('restores an existing administrator session without submitting credentials', async () => {
    getCurrentUser.mockResolvedValue(response('ADMIN'));
    renderFlow('/admin');
    expect(await adminDashboard()).toBeInTheDocument();
    expect(loginUser).not.toHaveBeenCalled();
  });

  test('redirects unauthenticated administrator dashboard visitors to the dedicated login route', async () => {
    renderFlow('/admin');
    expect(await screen.findByRole('heading', { name: 'Administrator login' })).toBeInTheDocument();
  });

  test('provides administrator navigation and signs out through shared authentication', async () => {
    getCurrentUser.mockResolvedValue(response('ADMIN'));
    renderFlow('/admin');
    expect(await adminDashboard()).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Account for Gather Administrator' }));
    expect(screen.getByRole('link', { name: 'Admin Dashboard' })).toHaveAttribute('href', '/admin');
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(await screen.findByRole('heading', { name: 'Administrator login' })).toBeInTheDocument();
    expect(logoutUser).toHaveBeenCalledTimes(1);
  });

  test('removes administrator access when session revalidation returns 401', async () => {
    getCurrentUser.mockResolvedValueOnce(response('ADMIN')).mockRejectedValue(unauthorized());
    renderFlow('/admin');
    expect(await adminDashboard()).toBeInTheDocument();
    await act(async () => { window.dispatchEvent(new Event('focus')); });
    expect(await screen.findByRole('heading', { name: 'Administrator login' })).toBeInTheDocument();
  });

  test.each(['CUSTOMER', 'PROVIDER'])('denies an authenticated %s from the administrator dashboard', async (role) => {
    getCurrentUser.mockResolvedValue(response(role));
    renderFlow('/admin');
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Administrator dashboard test area' })).not.toBeInTheDocument();
  });

  test('fails closed when administrator session verification is unavailable', async () => {
    getCurrentUser.mockRejectedValue(new AuthApiError('Connection unavailable', 0));
    renderFlow('/admin');
    expect(await screen.findByRole('heading', { name: 'Unable to verify your session' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Administrator dashboard test area' })).not.toBeInTheDocument();
  });
});

test('keeps the administrator login available after invalid credentials', async () => {
  loginUser.mockRejectedValue(new AuthApiError('Invalid credentials', 401));
  renderFlow('/admin/login');
  await submitLogin();
  expect(await screen.findByText('Invalid credentials')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Administrator login' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Administrator dashboard test area' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
});
