import {
  fireEvent,
  render,
  screen
} from '@testing-library/react';

import {
  MemoryRouter,
  Route,
  Routes,
  useLocation
} from 'react-router-dom';

import ProtectedRoute from './ProtectedRoute';
import GuestRoute from './GuestRoute';
import { getSafeReturnPath } from './returnPath';
import { useAuth } from '../context/AuthContext';

jest.mock('../context/AuthContext', () => ({
  useAuth: jest.fn()
}));

const restoreSession = jest.fn();

const customer = {
  id: 'customer-001',
  firstName: 'Gather',
  lastName: 'Customer',
  email: 'customer@example.com',
  role: 'CUSTOMER'
};

function mockAuth(overrides = {}) {
  useAuth.mockReturnValue({
    user: null,
    status: 'unauthenticated',
    isAuthenticated: false,
    isLoading: false,
    authError: null,
    errorSource: null,
    restoreSession,
    ...overrides
  });
}

function LoginPage() {
  const location = useLocation();

  return (
    <>
      <h1>Login Page</h1>
      <p>
        {getSafeReturnPath(location.state?.from)}
      </p>
    </>
  );
}

function TestApp({ allowedRoles, initialEntry = '/private' }) {
  return (
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route
          path="/"
          element={<h1>Gather Homepage</h1>}
        />

        <Route
          path="/login"
          element={
            <GuestRoute>
              <LoginPage />
            </GuestRoute>
          }
        />

        <Route
          path="/private"
          element={
            <ProtectedRoute allowedRoles={allowedRoles}>
              <h1>Private Page</h1>
            </ProtectedRoute>
          }
        />

        <Route element={<ProtectedRoute />}>
          <Route
            path="/nested"
            element={<h1>Nested Private Page</h1>}
          />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  jest.resetAllMocks();
  mockAuth();
});

describe('ProtectedRoute', () => {
  test('redirects guests to login', async () => {
    render(<TestApp />);

    expect(
      await screen.findByRole('heading', {
        name: 'Login Page'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Private Page'
      })
    ).not.toBeInTheDocument();
  });

  test('preserves the intended path, query and hash', async () => {
    render(
      <TestApp initialEntry="/private?tab=details#summary" />
    );

    expect(
      await screen.findByText(
        '/private?tab=details#summary'
      )
    ).toBeInTheDocument();
  });

  test('allows authenticated users to access private content', () => {
    mockAuth({
      user: customer,
      status: 'authenticated',
      isAuthenticated: true
    });

    render(<TestApp />);

    expect(
      screen.getByRole('heading', {
        name: 'Private Page'
      })
    ).toBeInTheDocument();
  });

  test('blocks private content while checking the session', () => {
    mockAuth({
      status: 'loading',
      isLoading: true
    });

    render(<TestApp />);

    expect(
      screen.getByRole('status')
    ).toHaveTextContent('Checking your session');

    expect(
      screen.queryByRole('heading', {
        name: 'Private Page'
      })
    ).not.toBeInTheDocument();
  });

  test('blocks private content after uncertain session verification', () => {
    mockAuth({
      status: 'error',
      authError: 'Connection unavailable.'
    });

    render(<TestApp />);

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent('Connection unavailable.');

    expect(
      screen.queryByRole('heading', {
        name: 'Private Page'
      })
    ).not.toBeInTheDocument();
  });

  test('allows retry after session verification fails', () => {
    mockAuth({
      status: 'error'
    });

    render(<TestApp />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Try again'
      })
    );

    expect(restoreSession).toHaveBeenCalledTimes(1);
  });

  test.each([
    'CUSTOMER',
    'PROVIDER',
    'ADMIN'
  ])('allows the authorized %s role', (role) => {
    mockAuth({
      user: { ...customer, role },
      status: 'authenticated',
      isAuthenticated: true
    });

    render(<TestApp allowedRoles={[role]} />);

    expect(
      screen.getByRole('heading', {
        name: 'Private Page'
      })
    ).toBeInTheDocument();
  });

  test('denies access to an unauthorized role', () => {
    mockAuth({
      user: customer,
      status: 'authenticated',
      isAuthenticated: true
    });

    render(<TestApp allowedRoles={['ADMIN']} />);

    expect(
      screen.getByRole('heading', {
        name: 'Access denied'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Private Page'
      })
    ).not.toBeInTheDocument();
  });

  test('denies access when the role allowlist is empty', () => {
    mockAuth({
      user: customer,
      status: 'authenticated',
      isAuthenticated: true
    });

    render(<TestApp allowedRoles={[]} />);

    expect(
      screen.getByRole('heading', {
        name: 'Access denied'
      })
    ).toBeInTheDocument();
  });

  test('supports nested protected routes', () => {
    mockAuth({
      user: customer,
      status: 'authenticated',
      isAuthenticated: true
    });

    render(<TestApp initialEntry="/nested" />);

    expect(
      screen.getByRole('heading', {
        name: 'Nested Private Page'
      })
    ).toBeInTheDocument();
  });

  test('returns to the intended page after authentication', async () => {
    const { rerender } = render(<TestApp />);

    expect(
      await screen.findByRole('heading', {
        name: 'Login Page'
      })
    ).toBeInTheDocument();

    mockAuth({
      user: customer,
      status: 'authenticated',
      isAuthenticated: true
    });

    rerender(<TestApp />);

    expect(
      await screen.findByRole('heading', {
        name: 'Private Page'
      })
    ).toBeInTheDocument();
  });

  test('removes private content when authentication is lost', async () => {
    mockAuth({
      user: customer,
      status: 'authenticated',
      isAuthenticated: true
    });

    const { rerender } = render(<TestApp />);

    expect(
      screen.getByRole('heading', {
        name: 'Private Page'
      })
    ).toBeInTheDocument();

    mockAuth();

    rerender(<TestApp />);

    expect(
      await screen.findByRole('heading', {
        name: 'Login Page'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Private Page'
      })
    ).not.toBeInTheDocument();
  });
});

describe('Safe authentication return paths', () => {
  test('preserves a valid internal destination', () => {
    expect(
      getSafeReturnPath({
        pathname: '/private',
        search: '?tab=details',
        hash: '#summary'
      })
    ).toBe('/private?tab=details#summary');
  });

  test.each([
    undefined,
    null,
    {},
    { pathname: 'https://example.com' },
    { pathname: '//example.com' },
    { pathname: '/\\example.com' },
    { pathname: '/%2fexample.com' },
    { pathname: '/%5cexample.com' },
    { pathname: '/login' },
    { pathname: '/LOGIN/' },
    { pathname: '/register' },
    { pathname: '/REGISTER/' },
    { pathname: '/private/../login' },
    { pathname: '/%ZZ' },
    { pathname: '/private', search: '//example.com' }
  ])('rejects an unsafe destination: %p', (from) => {
    expect(getSafeReturnPath(from)).toBe('/');
  });
});

describe('Normalized return-path security', () => {
  test.each([
    '/private/..//example.com',
    '/private/../%2fexample.com',
    '/private/../%5cexample.com',
    '/private/%2e%2e//example.com',
    '/private/../login',
    '/private/../register',
    '/private/%00details',
    '/private/%0Adetails'
  ])('rejects unsafe normalized path: %s', (pathname) => {
    expect(
      getSafeReturnPath({ pathname })
    ).toBe('/');
  });

  test('preserves a safe normalized internal path', () => {
    expect(
      getSafeReturnPath({
        pathname: '/private/../venues',
        search: '?tab=details',
        hash: '#summary'
      })
    ).toBe('/venues?tab=details#summary');
  });
});