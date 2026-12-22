import {
  act,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';
import {
  MemoryRouter,
  Route,
  Routes
} from 'react-router-dom';
import Navbar from '../components/Navbar';
import { AuthProvider } from '../context/AuthContext';
import Login from '../pages/Login';
import {
  AuthApiError,
  getCurrentUser,
  loginUser,
  logoutUser
} from '../services/authService';
import GuestRoute from './GuestRoute';
import ProtectedRoute from './ProtectedRoute';

jest.mock('../services/authService', () => ({
  ...jest.requireActual('../services/authService'),
  getCurrentUser: jest.fn(),
  loginUser: jest.fn(),
  logoutUser: jest.fn()
}));

const administrator = {
  id: 'admin-test-001',
  firstName: 'Gather',
  lastName: 'Administrator',
  email: 'admin@example.com',
  role: 'ADMIN'
};

function response(role = 'ADMIN') {
  return {
    success: true,
    data: {
      user: { ...administrator, role }
    }
  };
}

function unauthorized() {
  return new AuthApiError('Authentication required', 401);
}

beforeEach(() => {
  jest.resetAllMocks();
  getCurrentUser.mockRejectedValue(unauthorized());
  loginUser.mockResolvedValue(response());
  logoutUser.mockResolvedValue({ success: true });
});

function renderFlow(entry) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<h1>Gather homepage</h1>} />
          <Route
            path="/login"
            element={
              <GuestRoute>
                <Login />
              </GuestRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Navbar />
                <h1>Administrator dashboard test area</h1>
              </ProtectedRoute>
            }
          />
          <Route
            path="/account"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER']}>
                <h1>Customer account test area</h1>
              </ProtectedRoute>
            }
          />
          <Route
            path="/provider"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER', 'PROVIDER']}>
                <h1>Provider account test area</h1>
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

async function submitLogin() {
  const button = await screen.findByRole('button', { name: 'Sign in' });
  await waitFor(() => expect(button).toBeEnabled());

  fireEvent.change(screen.getByLabelText('Email address'), {
    target: { value: administrator.email }
  });
  fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
    target: { value: 'TestPassword123!' }
  });
  fireEvent.click(button);
}

function dashboard() {
  return screen.findByRole('heading', {
    name: 'Administrator dashboard test area'
  });
}

describe('Shared administrator authentication integration', () => {
  test.each([
    '/login',
    '/login?accountType=provider',
    '/login?accountType=customer',
    '/account',
    '/provider',
    '/admin'
  ])('redirects a successful administrator login from %s to the dashboard', async (entry) => {
    renderFlow(entry);
    await submitLogin();

    expect(await dashboard()).toBeInTheDocument();
    expect(loginUser).toHaveBeenCalledTimes(1);
    expect(loginUser).toHaveBeenCalledWith({
      email: administrator.email,
      password: 'TestPassword123!'
    });
  });

  test('restores an existing administrator session without logging in again', async () => {
    getCurrentUser.mockResolvedValue(response());
    renderFlow('/login');

    expect(await dashboard()).toBeInTheDocument();
    expect(loginUser).not.toHaveBeenCalled();
  });

  test('provides administrator navigation and signs out through shared authentication', async () => {
    getCurrentUser.mockResolvedValue(response());
    renderFlow('/admin');

    expect(await dashboard()).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', {
      name: 'Account for Gather Administrator'
    }));
    expect(screen.getByRole('link', { name: 'Admin Dashboard' }))
      .toHaveAttribute('href', '/admin');
    expect(screen.queryByRole('link', { name: 'My Events' }))
      .not.toBeInTheDocument();

    getCurrentUser.mockRejectedValue(unauthorized());
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: 'Welcome back' }))
      .toBeInTheDocument();
    expect(logoutUser).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('heading', {
      name: 'Administrator dashboard test area'
    })).not.toBeInTheDocument();
  });

  test('removes administrator access when session revalidation returns 401', async () => {
    getCurrentUser.mockResolvedValue(response());
    renderFlow('/admin');

    expect(await dashboard()).toBeInTheDocument();
    getCurrentUser.mockRejectedValue(unauthorized());
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

    expect(await screen.findByRole('heading', { name: 'Welcome back' }))
      .toBeInTheDocument();
    expect(screen.queryByRole('heading', {
      name: 'Administrator dashboard test area'
    })).not.toBeInTheDocument();
  });

  test.each(['CUSTOMER', 'PROVIDER'])('denies an authenticated %s access to the administrator dashboard', async (role) => {
    getCurrentUser.mockResolvedValue(response(role));
    renderFlow('/admin');

    expect(await screen.findByRole('heading', { name: 'Access denied' }))
      .toBeInTheDocument();
    expect(screen.queryByRole('heading', {
      name: 'Administrator dashboard test area'
    })).not.toBeInTheDocument();
  });

  test('does not grant administrator access when a customer supplies an administrator account type', async () => {
    loginUser.mockResolvedValue(response('CUSTOMER'));
    renderFlow('/login?accountType=ADMIN');
    await submitLogin();

    expect(await screen.findByRole('heading', { name: 'Gather homepage' }))
      .toBeInTheDocument();
    expect(screen.queryByRole('heading', {
      name: 'Administrator dashboard test area'
    })).not.toBeInTheDocument();
  });

  test('keeps the shared login available after invalid credentials', async () => {
    loginUser.mockRejectedValue(new AuthApiError('Invalid email or password', 401));
    renderFlow('/login');

    await submitLogin();

    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
    expect(screen.queryByRole('heading', {
      name: 'Administrator dashboard test area'
    })).not.toBeInTheDocument();
  });

  test('fails closed when the administrator session cannot be verified', async () => {
    getCurrentUser.mockRejectedValue(new AuthApiError('Connection unavailable', 0));
    renderFlow('/admin');

    expect(await screen.findByRole('heading', {
      name: 'Unable to verify your session'
    })).toBeInTheDocument();
    expect(screen.queryByRole('heading', {
      name: 'Administrator dashboard test area'
    })).not.toBeInTheDocument();
  });
});
