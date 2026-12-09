import {
  render,
  screen,
  waitFor
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';

import {
  MemoryRouter,
  Routes,
  Route,
  useLocation
} from 'react-router-dom';

import Login from '../pages/Login';
import Register from '../pages/Register';
import GuestRoute from './GuestRoute';
import ProtectedRoute from './ProtectedRoute';
import { AuthProvider } from '../context/AuthContext';

import {
  loginUser,
  registerUser,
  getCurrentUser,
  AuthApiError
} from '../services/authService';

jest.mock('../services/authService', () => ({
  ...jest.requireActual('../services/authService'),
  loginUser: jest.fn(),
  registerUser: jest.fn(),
  getCurrentUser: jest.fn()
}));

const testUser = {
  id: 'customer-001',
  firstName: 'Test',
  lastName: 'User',
  email: 'test@example.com',
  role: 'CUSTOMER'
};

const authResponse = {
  success: true,
  data: {
    user: testUser
  }
};

const destination =
  '/private-test?section=details#summary';

beforeEach(() => {
  jest.resetAllMocks();

  getCurrentUser.mockRejectedValue(
    new AuthApiError('Authentication required', 401)
  );

  loginUser.mockResolvedValue(authResponse);
  registerUser.mockResolvedValue(authResponse);
});

function ProtectedTestPage() {
  const location = useLocation();

  return (
    <main>
      <h1>Protected test page</h1>

      <p data-testid="current-destination">
        {location.pathname}
        {location.search}
        {location.hash}
      </p>
    </main>
  );
}

function renderNavigation() {
  return render(
    <MemoryRouter initialEntries={[destination]}>
      <AuthProvider>
        <Routes>
          <Route
            path="/"
            element={<h1>Gather homepage</h1>}
          />

          <Route
            path="/login"
            element={
              <GuestRoute>
                <Login />
              </GuestRoute>
            }
          />

          <Route
            path="/register"
            element={
              <GuestRoute>
                <Register />
              </GuestRoute>
            }
          />

          <Route
            path="/private-test"
            element={
              <ProtectedRoute>
                <ProtectedTestPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

async function waitForLoginForm() {
  await waitFor(() => {
    expect(
      screen.getByRole('button', {
        name: 'Sign in'
      })
    ).toBeEnabled();
  });
}

async function waitForRegisterForm() {
  await waitFor(() => {
    expect(
      screen.getByRole('button', {
        name: 'Create account'
      })
    ).toBeEnabled();
  });
}

function fillLoginForm() {
  userEvent.type(
    screen.getByLabelText('Email address'),
    testUser.email
  );

  userEvent.type(
    screen.getByLabelText('Password', {
      exact: true
    }),
    'Test1234'
  );
}

function fillRegistrationForm() {
  userEvent.type(
    screen.getByLabelText('First name'),
    testUser.firstName
  );

  userEvent.type(
    screen.getByLabelText('Last name'),
    testUser.lastName
  );

  userEvent.type(
    screen.getByLabelText('Email address'),
    testUser.email
  );

  userEvent.type(
    screen.getByLabelText('Password', {
      exact: true
    }),
    'Test1234'
  );

  userEvent.type(
    screen.getByLabelText('Confirm password', {
      exact: true
    }),
    'Test1234'
  );
}

async function expectOriginalDestination() {
  expect(
    await screen.findByRole('heading', {
      name: 'Protected test page'
    })
  ).toBeInTheDocument();

  expect(
    screen.getByTestId('current-destination')
  ).toHaveTextContent(destination);

  expect(
    screen.queryByRole('heading', {
      name: 'Gather homepage'
    })
  ).not.toBeInTheDocument();
}

describe('Authentication navigation integration', () => {
  test('preserves the protected destination when switching from login to registration', async () => {
    renderNavigation();

    await waitForLoginForm();

    userEvent.click(
      screen.getByRole('link', {
        name: 'Create an account'
      })
    );

    await waitForRegisterForm();

    fillRegistrationForm();

    userEvent.click(
      screen.getByRole('button', {
        name: 'Create account'
      })
    );

    await expectOriginalDestination();

    expect(registerUser).toHaveBeenCalledTimes(1);
    expect(loginUser).not.toHaveBeenCalled();
  });

  test('preserves the protected destination when switching from registration back to login', async () => {
    renderNavigation();

    await waitForLoginForm();

    userEvent.click(
      screen.getByRole('link', {
        name: 'Create an account'
      })
    );

    await waitForRegisterForm();

    userEvent.click(
      screen.getByRole('link', {
        name: 'Sign in'
      })
    );

    await waitForLoginForm();

    fillLoginForm();

    userEvent.click(
      screen.getByRole('button', {
        name: 'Sign in'
      })
    );

    await expectOriginalDestination();

    expect(loginUser).toHaveBeenCalledTimes(1);
    expect(registerUser).not.toHaveBeenCalled();
  });
});