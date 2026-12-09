import {
  fireEvent,
  render,
  screen
} from '@testing-library/react';

import {
  MemoryRouter,
  Route,
  Routes
} from 'react-router-dom';

import GuestRoute from './GuestRoute';
import { useAuth } from '../context/AuthContext';

jest.mock('../context/AuthContext', () => ({
  useAuth: jest.fn()
}));

const restoreSession = jest.fn();

function mockAuth(overrides = {}) {
  useAuth.mockReturnValue({
    status: 'unauthenticated',
    isAuthenticated: false,
    isLoading: false,
    authError: null,
    errorSource: null,
    restoreSession,
    ...overrides
  });
}

function GuestRouteTestApp({
  initialPath = '/login'
}) {
  return (
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route
          path="/"
          element={<h1>Gather Homepage</h1>}
        />

        <Route
          path="/login"
          element={
            <GuestRoute>
              <h1>Login Page</h1>
            </GuestRoute>
          }
        />

        <Route
          path="/register"
          element={
            <GuestRoute>
              <h1>Registration Page</h1>
            </GuestRoute>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

function renderGuestRoute(initialPath = '/login') {
  return render(
    <GuestRouteTestApp initialPath={initialPath} />
  );
}

function expectSessionError(message, blockedPage) {
  expect(
    screen.getByRole('heading', {
      name: 'Unable to verify your session'
    })
  ).toBeInTheDocument();

  expect(
    screen.getByRole('alert')
  ).toHaveTextContent(message);

  expect(
    screen.queryByRole('heading', {
      name: blockedPage
    })
  ).not.toBeInTheDocument();

  expect(
    screen.getByRole('button', {
      name: 'Try again'
    })
  ).toBeEnabled();
}

function expectPreservedPage(pageName) {
  expect(
    screen.getByRole('heading', {
      name: pageName
    })
  ).toBeInTheDocument();

  expect(
    screen.queryByRole('heading', {
      name: 'Unable to verify your session'
    })
  ).not.toBeInTheDocument();

  expect(
    screen.queryByRole('button', {
      name: 'Try again'
    })
  ).not.toBeInTheDocument();
}

beforeEach(() => {
  jest.resetAllMocks();
  mockAuth();
});

describe('GuestRoute', () => {
  test('allows unauthenticated users to access the login page', () => {
    renderGuestRoute();

    expect(
      screen.getByRole('heading', {
        name: 'Login Page'
      })
    ).toBeInTheDocument();
  });

  test('allows unauthenticated users to access the registration page', () => {
    renderGuestRoute('/register');

    expect(
      screen.getByRole('heading', {
        name: 'Registration Page'
      })
    ).toBeInTheDocument();
  });

  test('redirects authenticated users away from the login page', () => {
    mockAuth({
      status: 'authenticated',
      isAuthenticated: true
    });

    renderGuestRoute();

    expect(
      screen.getByRole('heading', {
        name: 'Gather Homepage'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Login Page'
      })
    ).not.toBeInTheDocument();
  });

  test('redirects authenticated users away from the registration page', () => {
    mockAuth({
      status: 'authenticated',
      isAuthenticated: true
    });

    renderGuestRoute('/register');

    expect(
      screen.getByRole('heading', {
        name: 'Gather Homepage'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Registration Page'
      })
    ).not.toBeInTheDocument();
  });

  test('keeps the child component mounted during authentication loading', () => {
    mockAuth({
      status: 'loading',
      isLoading: true
    });

    renderGuestRoute();

    expect(
      screen.getByRole('heading', {
        name: 'Login Page'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Gather Homepage'
      })
    ).not.toBeInTheDocument();
  });

  test('displays a session verification error when the backend is unavailable', () => {
    mockAuth({
      status: 'error',
      authError: 'Unable to connect to Gather.',
      errorSource: 'session'
    });

    renderGuestRoute();

    expectSessionError(
      'Unable to connect to Gather.',
      'Login Page'
    );
  });

  test('displays a fallback message when no authentication error is provided', () => {
    mockAuth({
      status: 'error',
      errorSource: 'session'
    });

    renderGuestRoute();

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'Unable to connect to Gather.'
    );
  });

  test('allows the user to retry session restoration', () => {
    mockAuth({
      status: 'error',
      authError: 'Connection unavailable.',
      errorSource: 'session'
    });

    renderGuestRoute();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Try again'
      })
    );

    expect(restoreSession).toHaveBeenCalledTimes(1);
  });
});

describe('GuestRoute authentication error classification', () => {
  test('preserves the login page after a login submission error', () => {
    mockAuth({
      status: 'error',
      authError: 'Login connection unavailable.',
      errorSource: 'login'
    });

    renderGuestRoute();

    expectPreservedPage('Login Page');
  });

  test('blocks registration after an uncertain login submission', () => {
    mockAuth({
      status: 'error',
      authError: 'Login connection unavailable.',
      errorSource: 'login'
    });

    renderGuestRoute('/register');

    expectSessionError(
      'Login connection unavailable.',
      'Registration Page'
    );
  });

  test('blocks registration when session restoration fails', () => {
    mockAuth({
      status: 'error',
      authError: 'Session verification failed.',
      errorSource: 'session'
    });

    renderGuestRoute('/register');

    expectSessionError(
      'Session verification failed.',
      'Registration Page'
    );
  });

  test('blocks login after an uncertain logout', () => {
    mockAuth({
      status: 'error',
      authError: 'Unable to confirm logout.',
      errorSource: 'logout'
    });

    renderGuestRoute();

    expectSessionError(
      'Unable to confirm logout.',
      'Login Page'
    );
  });

  test('blocks registration after an uncertain logout', () => {
    mockAuth({
      status: 'error',
      authError: 'Unable to confirm logout.',
      errorSource: 'logout'
    });

    renderGuestRoute('/register');

    expectSessionError(
      'Unable to confirm logout.',
      'Registration Page'
    );
  });

  test('keeps the same login child mounted when a login error occurs', () => {
    const { rerender } = renderGuestRoute();

    const originalHeading = screen.getByRole(
      'heading',
      {
        name: 'Login Page'
      }
    );

    mockAuth({
      status: 'loading',
      isLoading: true
    });

    rerender(<GuestRouteTestApp />);

    expect(
      screen.getByRole('heading', {
        name: 'Login Page'
      })
    ).toBe(originalHeading);

    mockAuth({
      status: 'error',
      authError: 'Login connection unavailable.',
      errorSource: 'login'
    });

    rerender(<GuestRouteTestApp />);

    expect(
      screen.getByRole('heading', {
        name: 'Login Page'
      })
    ).toBe(originalHeading);

    expectPreservedPage('Login Page');
  });

  test('restores guest access after successful session verification', () => {
    mockAuth({
      status: 'error',
      authError: 'Session verification failed.',
      errorSource: 'session'
    });

    const { rerender } = renderGuestRoute('/register');

    expectSessionError(
      'Session verification failed.',
      'Registration Page'
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Try again'
      })
    );

    expect(restoreSession).toHaveBeenCalledTimes(1);

    mockAuth({
      status: 'loading',
      isLoading: true
    });

    rerender(
      <GuestRouteTestApp initialPath="/register" />
    );

    mockAuth();

    rerender(
      <GuestRouteTestApp initialPath="/register" />
    );

    expectPreservedPage('Registration Page');

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument();
  });
});

describe('GuestRoute registration integration', () => {
  test('preserves the registration page after a registration submission error', () => {
    mockAuth({
      status: 'error',
      authError: 'Registration connection unavailable.',
      errorSource: 'register'
    });

    renderGuestRoute('/register');

    expectPreservedPage('Registration Page');

    expect(
      screen.queryByRole('heading', {
        name: 'Gather Homepage'
      })
    ).not.toBeInTheDocument();
  });

  test('blocks login after an uncertain registration submission', () => {
    mockAuth({
      status: 'error',
      authError: 'Registration connection unavailable.',
      errorSource: 'register'
    });

    renderGuestRoute('/login');

    expectSessionError(
      'Registration connection unavailable.',
      'Login Page'
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Try again'
      })
    );

    expect(restoreSession).toHaveBeenCalledTimes(1);
  });

  test('keeps the registration child mounted during authentication loading', () => {
    mockAuth({
      status: 'loading',
      isLoading: true
    });

    renderGuestRoute('/register');

    expectPreservedPage('Registration Page');

    expect(
      screen.queryByRole('heading', {
        name: 'Gather Homepage'
      })
    ).not.toBeInTheDocument();
  });

  test('keeps the same registration child mounted when a registration error occurs', () => {
    const { rerender } = renderGuestRoute('/register');

    const originalHeading = screen.getByRole(
      'heading',
      {
        name: 'Registration Page'
      }
    );

    mockAuth({
      status: 'loading',
      isLoading: true
    });

    rerender(
      <GuestRouteTestApp initialPath="/register" />
    );

    expect(
      screen.getByRole('heading', {
        name: 'Registration Page'
      })
    ).toBe(originalHeading);

    mockAuth({
      status: 'error',
      authError: 'Registration connection unavailable.',
      errorSource: 'register'
    });

    rerender(
      <GuestRouteTestApp initialPath="/register" />
    );

    expect(
      screen.getByRole('heading', {
        name: 'Registration Page'
      })
    ).toBe(originalHeading);

    expectPreservedPage('Registration Page');

    mockAuth({
      status: 'loading',
      isLoading: true
    });

    rerender(
      <GuestRouteTestApp initialPath="/register" />
    );

    expect(
      screen.getByRole('heading', {
        name: 'Registration Page'
      })
    ).toBe(originalHeading);

    mockAuth();

    rerender(
      <GuestRouteTestApp initialPath="/register" />
    );

    expect(
      screen.getByRole('heading', {
        name: 'Registration Page'
      })
    ).toBe(originalHeading);

    expectPreservedPage('Registration Page');
  });

  test('redirects to the homepage when verification confirms an authenticated registration session', () => {
    mockAuth({
      status: 'error',
      authError: 'Registration connection unavailable.',
      errorSource: 'register'
    });

    const { rerender } = renderGuestRoute('/login');

    expectSessionError(
      'Registration connection unavailable.',
      'Login Page'
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Try again'
      })
    );

    expect(restoreSession).toHaveBeenCalledTimes(1);

    mockAuth({
      status: 'loading',
      isLoading: true
    });

    rerender(<GuestRouteTestApp />);

    mockAuth({
      status: 'authenticated',
      isAuthenticated: true
    });

    rerender(<GuestRouteTestApp />);

    expect(
      screen.getByRole('heading', {
        name: 'Gather Homepage'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Login Page'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument();
  });

  test.each([
    '/REGISTER',
    '/register/'
  ])(
    'preserves the registration child after a registration error at %s',
    (path) => {
      mockAuth({
        status: 'error',
        authError: 'Registration connection unavailable.',
        errorSource: 'register'
      });

      renderGuestRoute(path);

      expectPreservedPage('Registration Page');
    }
  );

  test.each([
    '/LOGIN',
    '/login/'
  ])(
    'preserves the login child after a login error at %s',
    (path) => {
      mockAuth({
        status: 'error',
        authError: 'Login connection unavailable.',
        errorSource: 'login'
      });

      renderGuestRoute(path);

      expectPreservedPage('Login Page');
    }
  );
});