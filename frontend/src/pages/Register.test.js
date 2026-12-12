import {
  render,
  screen,
  act,
  fireEvent,
  waitFor
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';

import {
  MemoryRouter,
  Routes,
  Route
} from 'react-router-dom';

import Register from './Register';
import GuestRoute from '../routing/GuestRoute';
import { AuthProvider, useAuth } from '../context/AuthContext';

import {
  registerUser,
  getCurrentUser,
  loginUser,
  AuthApiError
} from '../services/authService';

jest.mock('../services/authService', () => ({
  ...jest.requireActual('../services/authService'),
  registerUser: jest.fn(),
  getCurrentUser: jest.fn(),
  loginUser: jest.fn()
}));

const testUser = {
  id: 'customer-001',
  firstName: 'Test',
  lastName: 'User',
  email: 'test@example.com',
  role: 'CUSTOMER'
};

const registrationResponse = {
  success: true,
  data: {
    user: testUser
  }
};

const registrationData = {
  firstName: 'Test',
  lastName: 'User',
  email: 'test@example.com',
  password: 'Test1234'
};

function unauthorizedError() {
  return new AuthApiError(
    'Authentication required',
    401
  );
}

function createDeferred() {
  let resolve;
  let reject;

  const promise = new Promise(
    (resolvePromise, rejectPromise) => {
      resolve = resolvePromise;
      reject = rejectPromise;
    }
  );

  return { promise, resolve, reject };
}

beforeEach(() => {
  jest.resetAllMocks();

  getCurrentUser.mockRejectedValue(
    unauthorizedError()
  );

  registerUser.mockResolvedValue(
    registrationResponse
  );
});

function AuthStatus() {
  const {
    user,
    status,
    isAuthenticated,
    errorSource
  } = useAuth();

  return (
    <div>
      <span data-testid="auth-status">
        {status}
      </span>

      <span data-testid="auth-authenticated">
        {String(isAuthenticated)}
      </span>

      <span data-testid="auth-user">
        {user?.email || ''}
      </span>

      <span data-testid="auth-error-source">
        {errorSource || ''}
      </span>
    </div>
  );
}

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <AuthProvider>
        <Register />
        <AuthStatus />
      </AuthProvider>
    </MemoryRouter>
  );
}

function renderRegisterWithRouting(
  initialPath = '/register'
) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <AuthStatus />

        <Routes>
          <Route
            path="/register"
            element={
              <GuestRoute>
                <Register />
              </GuestRoute>
            }
          />

          <Route
            path="/"
            element={<h1>Gather homepage</h1>}
          />

          <Route
            path="/login"
            element={
              <GuestRoute>
                <h1>Welcome back</h1>
              </GuestRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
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

function getFields() {
  return {
    firstName: screen.getByLabelText('First name'),
    lastName: screen.getByLabelText('Last name'),
    email: screen.getByLabelText('Email address'),
    password: screen.getByLabelText(
      'Password',
      { exact: true }
    ),
    confirmPassword: screen.getByLabelText(
      'Confirm password',
      { exact: true }
    )
  };
}

function fillForm({
  firstName = 'Test',
  lastName = 'User',
  email = 'test@example.com',
  password = 'Test1234',
  confirmPassword = 'Test1234'
} = {}) {
  const fields = getFields();

  userEvent.type(fields.firstName, firstName);
  userEvent.type(fields.lastName, lastName);
  userEvent.type(fields.email, email);
  userEvent.type(fields.password, password);
  userEvent.type(
    fields.confirmPassword,
    confirmPassword
  );
}

function submitForm() {
  userEvent.click(
    screen.getByRole('button', {
      name: 'Create account'
    })
  );
}

function expectFieldsDisabled() {
  Object.values(getFields()).forEach((field) => {
    expect(field).toBeDisabled();
  });

  expect(
    screen.getByRole('button', {
      name: 'Show password'
    })
  ).toBeDisabled();

  expect(
    screen.getByRole('button', {
      name: 'Show confirm password'
    })
  ).toBeDisabled();
}

function expectPreservedFields() {
  const fields = getFields();

  expect(fields.firstName).toHaveValue('Test');
  expect(fields.lastName).toHaveValue('User');
  expect(fields.email).toHaveValue(
    'test@example.com'
  );
  expect(fields.password).toHaveValue('Test1234');
  expect(fields.confirmPassword).toHaveValue(
    'Test1234'
  );
}

async function expectHomepage() {
  expect(
    await screen.findByRole('heading', {
      name: 'Gather homepage'
    })
  ).toBeInTheDocument();

  expect(
    screen.queryByRole('heading', {
      name: 'Create an account'
    })
  ).not.toBeInTheDocument();

  expect(
    screen.getByTestId('auth-status')
  ).toHaveTextContent('authenticated');

  expect(
    screen.getByTestId('auth-authenticated')
  ).toHaveTextContent('true');

  expect(
    screen.getByTestId('auth-user')
  ).toHaveTextContent(testUser.email);
}

describe('Registration form', () => {
  test('renders the registration form', async () => {
    renderRegister();

    await waitForRegisterForm();

    expect(
      screen.getByRole('heading', {
        name: 'Create an account'
      })
    ).toBeInTheDocument();

    Object.values(getFields()).forEach((field) => {
      expect(field).toBeInTheDocument();
      expect(field).toBeEnabled();
    });

    expect(
      screen.getByRole('link', {
        name: 'Sign in'
      })
    ).toHaveAttribute('href', '/login');

    expect(
      screen.getByRole('link', {
        name: 'Back to home'
      })
    ).toHaveAttribute('href', '/');
  });

  test('displays errors when all required fields are empty', async () => {
    renderRegister();

    await waitForRegisterForm();

    submitForm();

    expect(
      screen.getByText('First name is required.')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Last name is required.')
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'Please enter your email address.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'Please enter your password.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'Please confirm your password.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getAllByRole('alert')
    ).toHaveLength(5);

    expect(registerUser).not.toHaveBeenCalled();
  });

  test('rejects an invalid email address', async () => {
    renderRegister();

    await waitForRegisterForm();

    fillForm({
      email: 'invalid@example'
    });

    submitForm();

    expect(
      screen.getByText(
        'Please enter a valid email address.'
      )
    ).toBeInTheDocument();

    expect(registerUser).not.toHaveBeenCalled();
  });

  test('rejects passwords shorter than eight characters', async () => {
    renderRegister();

    await waitForRegisterForm();

    fillForm({
      password: 'Test123',
      confirmPassword: 'Test123'
    });

    submitForm();

    expect(
      screen.getByText(
        'Password must contain at least 8 characters.'
      )
    ).toBeInTheDocument();

    expect(registerUser).not.toHaveBeenCalled();
  });

  test('rejects mismatched passwords', async () => {
    renderRegister();

    await waitForRegisterForm();

    fillForm({
      confirmPassword: 'Different123'
    });

    submitForm();

    expect(
      screen.getByText('Passwords do not match.')
    ).toBeInTheDocument();

    expect(registerUser).not.toHaveBeenCalled();
  });

  test('shows and hides the password independently', async () => {
    renderRegister();

    await waitForRegisterForm();

    const {
      password,
      confirmPassword
    } = getFields();

    expect(password).toHaveAttribute(
      'type',
      'password'
    );

    userEvent.click(
      screen.getByRole('button', {
        name: 'Show password'
      })
    );

    expect(password).toHaveAttribute(
      'type',
      'text'
    );

    expect(confirmPassword).toHaveAttribute(
      'type',
      'password'
    );

    userEvent.click(
      screen.getByRole('button', {
        name: 'Hide password'
      })
    );

    expect(password).toHaveAttribute(
      'type',
      'password'
    );
  });

  test('shows and hides the confirmation password independently', async () => {
    renderRegister();

    await waitForRegisterForm();

    const {
      password,
      confirmPassword
    } = getFields();

    expect(confirmPassword).toHaveAttribute(
      'type',
      'password'
    );

    userEvent.click(
      screen.getByRole('button', {
        name: 'Show confirm password'
      })
    );

    expect(confirmPassword).toHaveAttribute(
      'type',
      'text'
    );

    expect(password).toHaveAttribute(
      'type',
      'password'
    );

    userEvent.click(
      screen.getByRole('button', {
        name: 'Hide confirm password'
      })
    );

    expect(confirmPassword).toHaveAttribute(
      'type',
      'password'
    );
  });

  test('submits valid registration data and authenticates the user', async () => {
    renderRegister();

    await waitForRegisterForm();

    fillForm();
    submitForm();

    expect(
      await screen.findByText(
        'Your account has been created successfully.'
      )
    ).toBeInTheDocument();

    expect(registerUser).toHaveBeenCalledTimes(1);

    expect(registerUser).toHaveBeenCalledWith(
      registrationData
    );

    expect(loginUser).not.toHaveBeenCalled();

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Account created'
      })
    ).toBeDisabled();

    expect(
      getFields().password
    ).toHaveValue('');

    expect(
      getFields().confirmPassword
    ).toHaveValue('');

    expect(
      screen.getByRole('link', {
        name: 'Continue to Gather'
      })
    ).toHaveAttribute('href', '/');

    expect(
      screen.queryByRole('link', {
        name: 'Sign in'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getByTestId('auth-authenticated')
    ).toHaveTextContent('true');

    expect(
      screen.getByTestId('auth-user')
    ).toHaveTextContent(testUser.email);
  });

  test('clears validation errors after correcting the fields', async () => {
    renderRegister();

    await waitForRegisterForm();

    submitForm();

    expect(
      screen.getAllByRole('alert')
    ).toHaveLength(5);

    expect(registerUser).not.toHaveBeenCalled();

    fillForm();
    submitForm();

    expect(
      await screen.findByText(
        'Your account has been created successfully.'
      )
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument();

    expect(registerUser).toHaveBeenCalledTimes(1);
  });

  test('prevents duplicate submissions during and after registration', async () => {
    const request = createDeferred();

    registerUser.mockReturnValueOnce(
      request.promise
    );

    renderRegister();

    await waitForRegisterForm();

    fillForm();
    submitForm();

    const button = screen.getByRole('button', {
      name: 'Creating account...'
    });

    const form = button.closest('form');

    expect(button).toBeDisabled();

    expect(form).toHaveAttribute(
      'aria-busy',
      'true'
    );

    expectFieldsDisabled();

    fireEvent.submit(form);

    expect(registerUser).toHaveBeenCalledTimes(1);

    await act(async () => {
      request.resolve(registrationResponse);
    });

    expect(
      screen.getByText(
        'Your account has been created successfully.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Account created'
      })
    ).toBeDisabled();

    expect(form).toHaveAttribute(
      'aria-busy',
      'false'
    );

    fireEvent.submit(form);

    expect(registerUser).toHaveBeenCalledTimes(1);
    expect(loginUser).not.toHaveBeenCalled();
  });

  test('handles an already registered email', async () => {
    registerUser.mockRejectedValueOnce(
      new AuthApiError(
        'Email is already registered',
        409
      )
    );

    renderRegister();

    await waitForRegisterForm();

    fillForm();
    submitForm();

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Email is already registered'
    );

    expect(
      getFields().email
    ).toHaveAttribute(
      'aria-invalid',
      'true'
    );

    expect(
      getFields().email
    ).toBeEnabled();

    await waitForRegisterForm();

    expect(
      screen.getByTestId('auth-status')
    ).toHaveTextContent('unauthenticated');

    expect(registerUser).toHaveBeenCalledTimes(1);
  });

  test('displays backend field validation errors', async () => {
    registerUser.mockRejectedValueOnce(
      new AuthApiError(
        'Invalid registration data',
        400,
        {
          firstName: ['Invalid first name'],
          email: ['Invalid email address']
        }
      )
    );

    renderRegister();

    await waitForRegisterForm();

    fillForm();
    submitForm();

    expect(
      await screen.findByText(
        'Invalid first name'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'Invalid email address'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'Invalid registration data'
      )
    ).toHaveClass('auth-message--error');

    expect(
      getFields().firstName
    ).toHaveAttribute(
      'aria-invalid',
      'true'
    );

    expect(
      getFields().email
    ).toHaveAttribute(
      'aria-invalid',
      'true'
    );

    await waitForRegisterForm();

    expect(registerUser).toHaveBeenCalledTimes(1);
  });

  test('requires session verification after a network failure', async () => {
    registerUser.mockRejectedValueOnce(
      new AuthApiError(
        'Unable to connect to Gather. Please try again later.',
        0
      )
    );

    renderRegister();

    await waitForRegisterForm();

    fillForm();
    submitForm();

    expect(
      await screen.findByText(
        'Unable to connect to Gather. Please try again later.'
      )
    ).toHaveClass('auth-message--error');

    expect(
      screen.getByRole('button', {
        name: 'Verify session'
      })
    ).toBeEnabled();

    expect(
      screen.getByText(
        'Please verify your session before submitting your registration again.'
      )
    ).toBeInTheDocument();

    Object.values(getFields()).forEach((field) => {
      expect(field).toBeEnabled();
    });

    expectPreservedFields();

    expect(
      screen.getByTestId('auth-status')
    ).toHaveTextContent('error');

    expect(
      screen.getByTestId('auth-error-source')
    ).toHaveTextContent('register');

    expect(
      screen.getByTestId('auth-authenticated')
    ).toHaveTextContent('false');

    expect(registerUser).toHaveBeenCalledTimes(1);

    expect(
      screen.queryByText(
        'Your account has been created successfully.'
      )
    ).not.toBeInTheDocument();
  });
});

describe('Registration authentication integration', () => {
  test('disables registration while restoring the session', async () => {
    const request = createDeferred();

    getCurrentUser.mockReturnValueOnce(
      request.promise
    );

    renderRegister();

    const button = screen.getByRole('button', {
      name: 'Checking session...'
    });

    expect(button).toBeDisabled();

    expect(
      button.closest('form')
    ).toHaveAttribute(
      'aria-busy',
      'true'
    );

    expectFieldsDisabled();

    fireEvent.submit(button.closest('form'));

    expect(registerUser).not.toHaveBeenCalled();

    await act(async () => {
      request.reject(unauthorizedError());
    });

    await waitForRegisterForm();

    expect(
      screen.getByTestId('auth-status')
    ).toHaveTextContent('unauthenticated');
  });

  test('redirects an authenticated user away from registration', async () => {
    getCurrentUser.mockResolvedValueOnce(
      registrationResponse
    );

    renderRegisterWithRouting();

    await expectHomepage();

    expect(registerUser).not.toHaveBeenCalled();
    expect(loginUser).not.toHaveBeenCalled();
  });

  test('automatically authenticates and redirects after successful registration', async () => {
    renderRegisterWithRouting();

    await waitForRegisterForm();

    fillForm();
    submitForm();

    await expectHomepage();

    expect(registerUser).toHaveBeenCalledTimes(1);

    expect(registerUser).toHaveBeenCalledWith(
      registrationData
    );

    expect(loginUser).not.toHaveBeenCalled();
  });

  test('allows an unauthenticated user to navigate to login before registration', async () => {
    renderRegisterWithRouting();

    await waitForRegisterForm();

    userEvent.click(
      screen.getByRole('link', {
        name: 'Sign in'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Welcome back'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Create an account'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getByTestId('auth-authenticated')
    ).toHaveTextContent('false');

    expect(registerUser).not.toHaveBeenCalled();
    expect(loginUser).not.toHaveBeenCalled();
  });

  test('preserves registration fields and verifies the session before allowing retry', async () => {
    registerUser.mockRejectedValueOnce(
      new AuthApiError(
        'Connection unavailable',
        0
      )
    );

    renderRegisterWithRouting();

    await waitForRegisterForm();

    fillForm();
    submitForm();

    expect(
      await screen.findByText(
        'Connection unavailable'
      )
    ).toHaveClass('auth-message--error');

    expectPreservedFields();

    expect(
      screen.getByTestId('auth-status')
    ).toHaveTextContent('error');

    expect(
      screen.getByTestId('auth-error-source')
    ).toHaveTextContent('register');

    const verificationRequest = createDeferred();

    getCurrentUser.mockReturnValueOnce(
      verificationRequest.promise
    );

    userEvent.click(
      screen.getByRole('button', {
        name: 'Verify session'
      })
    );

    const checkingButton = screen.getByRole(
      'button',
      {
        name: 'Checking session...'
      }
    );

    expect(checkingButton).toBeDisabled();

    expectFieldsDisabled();

    fireEvent.submit(
      checkingButton.closest('form')
    );

    expect(registerUser).toHaveBeenCalledTimes(1);
    expect(getCurrentUser).toHaveBeenCalledTimes(2);

    await act(async () => {
      verificationRequest.reject(
        unauthorizedError()
      );
    });

    await waitForRegisterForm();

    expectPreservedFields();

    expect(
      screen.getByTestId('auth-status')
    ).toHaveTextContent('unauthenticated');

    expect(registerUser).toHaveBeenCalledTimes(1);

    submitForm();

    await expectHomepage();

    expect(registerUser).toHaveBeenCalledTimes(2);
    expect(loginUser).not.toHaveBeenCalled();
  });

  test('blocks registration when initial session verification fails', async () => {
    getCurrentUser.mockRejectedValueOnce(
      new AuthApiError(
        'Session verification unavailable',
        0
      )
    );

    renderRegisterWithRouting();

    expect(
      await screen.findByRole('heading', {
        name: 'Unable to verify your session'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'Session verification unavailable'
    );

    expect(
      screen.queryByRole('heading', {
        name: 'Create an account'
      })
    ).not.toBeInTheDocument();

    expect(registerUser).not.toHaveBeenCalled();

    expect(
      screen.getByTestId('auth-status')
    ).toHaveTextContent('error');

    userEvent.click(
      screen.getByRole('button', {
        name: 'Try again'
      })
    );

    await waitForRegisterForm();

    expect(
      screen.getByRole('heading', {
        name: 'Create an account'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByTestId('auth-status')
    ).toHaveTextContent('unauthenticated');

    expect(getCurrentUser).toHaveBeenCalledTimes(2);
    expect(registerUser).not.toHaveBeenCalled();
  });

  test('prevents registration submission for an authenticated user', async () => {
    getCurrentUser.mockResolvedValueOnce(
      registrationResponse
    );

    renderRegister();

    await waitFor(() => {
      expect(
        screen.getByTestId('auth-authenticated')
      ).toHaveTextContent('true');
    });

    const button = screen.getByRole('button', {
      name: 'Account created'
    });

    expect(button).toBeDisabled();

    expectFieldsDisabled();

    fireEvent.submit(button.closest('form'));

    expect(registerUser).not.toHaveBeenCalled();
  });

  test('restores an authenticated session after an uncertain registration without resubmitting', async () => {
    registerUser.mockRejectedValueOnce(
      new AuthApiError(
        'Connection unavailable',
        0
      )
    );

    renderRegisterWithRouting();

    await waitForRegisterForm();

    fillForm();
    submitForm();

    const verifyButton = await screen.findByRole(
      'button',
      {
        name: 'Verify session'
      }
    );

    getCurrentUser.mockResolvedValueOnce(
      registrationResponse
    );

    userEvent.click(verifyButton);

    await expectHomepage();

    expect(registerUser).toHaveBeenCalledTimes(1);
    expect(getCurrentUser).toHaveBeenCalledTimes(2);
    expect(loginUser).not.toHaveBeenCalled();
  });

  test('blocks further registration when verification after an uncertain registration fails', async () => {
    registerUser.mockRejectedValueOnce(
      new AuthApiError(
        'Registration connection unavailable',
        0
      )
    );

    renderRegisterWithRouting();

    await waitForRegisterForm();

    fillForm();
    submitForm();

    const verifyButton = await screen.findByRole(
      'button',
      {
        name: 'Verify session'
      }
    );

    getCurrentUser.mockRejectedValueOnce(
      new AuthApiError(
        'Session verification unavailable',
        0
      )
    );

    userEvent.click(verifyButton);

    expect(
      await screen.findByRole('heading', {
        name: 'Unable to verify your session'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'Session verification unavailable'
    );

    expect(
      screen.queryByRole('button', {
        name: 'Create account'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getByTestId('auth-error-source')
    ).toHaveTextContent('session');

    expect(registerUser).toHaveBeenCalledTimes(1);
    expect(getCurrentUser).toHaveBeenCalledTimes(2);
  });

  test('requires session verification after a registration server failure', async () => {
    registerUser.mockRejectedValueOnce(
      new AuthApiError(
        'Internal server error',
        500
      )
    );

    renderRegisterWithRouting();

    await waitForRegisterForm();

    fillForm();
    submitForm();

    expect(
      await screen.findByText(
        'Internal server error'
      )
    ).toHaveClass('auth-message--error');

    expect(
      screen.getByRole('button', {
        name: 'Verify session'
      })
    ).toBeEnabled();

    expectPreservedFields();

    expect(
      screen.getByTestId('auth-error-source')
    ).toHaveTextContent('register');

    expect(
      screen.getByTestId('auth-status')
    ).toHaveTextContent('error');

    expect(registerUser).toHaveBeenCalledTimes(1);
  });

  test('allows retry after a registration rate limit response', async () => {
    registerUser.mockRejectedValueOnce(
      new AuthApiError(
        'Too many registration attempts',
        429
      )
    );

    renderRegisterWithRouting();

    await waitForRegisterForm();

    fillForm();
    submitForm();

    expect(
      await screen.findByText(
        'Too many registration attempts'
      )
    ).toHaveClass('auth-message--error');

    await waitForRegisterForm();

    expectPreservedFields();

    expect(
      screen.getByTestId('auth-status')
    ).toHaveTextContent('unauthenticated');

    expect(
      screen.queryByRole('button', {
        name: 'Verify session'
      })
    ).not.toBeInTheDocument();

    expect(registerUser).toHaveBeenCalledTimes(1);
  });

  test.each([
    '/REGISTER',
    '/register/'
  ])(
    'preserves the registration form after an uncertain request at %s',
    async (path) => {
      registerUser.mockRejectedValueOnce(
        new AuthApiError(
          'Connection unavailable',
          0
        )
      );

      renderRegisterWithRouting(path);

      await waitForRegisterForm();

      fillForm();
      submitForm();

      expect(
        await screen.findByRole('button', {
          name: 'Verify session'
        })
      ).toBeEnabled();

      expect(
        screen.getByRole('heading', {
          name: 'Create an account'
        })
      ).toBeInTheDocument();

      expectPreservedFields();

      expect(
        screen.queryByRole('heading', {
          name: 'Unable to verify your session'
        })
      ).not.toBeInTheDocument();

      expect(registerUser).toHaveBeenCalledTimes(1);
    }
  );
});