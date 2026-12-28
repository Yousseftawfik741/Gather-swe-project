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

import Login from './Login';
import GuestRoute from '../routing/GuestRoute';
import { AuthProvider } from '../context/AuthContext';

import {
  loginUser,
  getCurrentUser,
  AuthApiError
} from '../services/authService';

jest.mock('../services/authService', () => ({
  ...jest.requireActual('../services/authService'),
  loginUser: jest.fn(),
  getCurrentUser: jest.fn()
}));

const testUser = {
  id: 'customer-001',
  firstName: 'Test',
  lastName: 'User',
  email: 'test@example.com',
  role: 'CUSTOMER'
};

const loginResponse = {
  success: true,
  data: {
    user: testUser
  }
};

beforeEach(() => {
  jest.resetAllMocks();

  getCurrentUser.mockRejectedValue(
    new AuthApiError('Authentication required', 401)
  );

  loginUser.mockResolvedValue(loginResponse);
});

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <Login />
      </AuthProvider>
    </MemoryRouter>
  );
}

function renderLoginWithRouting() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <Routes>
          <Route
            path="/login"
            element={
              <GuestRoute>
                <Login />
              </GuestRoute>
            }
          />

          <Route
            path="/"
            element={<h1>Gather homepage</h1>}
          />

          <Route
            path="/register"
            element={
              <GuestRoute>
                <h1>Create an account</h1>
              </GuestRoute>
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
      screen.getByRole('button', { name: 'Sign in' })
    ).toBeEnabled();
  });
}

function fillForm({
  email = 'test@example.com',
  password = 'Test1234'
} = {}) {
  userEvent.type(
    screen.getByLabelText('Email address'),
    email
  );

  userEvent.type(
    screen.getByLabelText('Password', { exact: true }),
    password
  );
}

function submitForm() {
  userEvent.click(
    screen.getByRole('button', { name: 'Sign in' })
  );
}

describe('Login form', () => {
  test('renders the login form', async () => {
    renderLogin();
    await waitForLoginForm();

    expect(
      screen.getByRole('heading', { name: 'Welcome back' })
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Email address')
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Password', { exact: true })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Sign in' })
    ).toBeInTheDocument();
  });

  test('displays errors when required fields are empty', async () => {
    renderLogin();
    await waitForLoginForm();

    submitForm();

    expect(
      screen.getByText('Please enter your email address.')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Please enter your password.')
    ).toBeInTheDocument();

    expect(loginUser).not.toHaveBeenCalled();
  });

  test('rejects an invalid email address', async () => {
    renderLogin();
    await waitForLoginForm();

    fillForm({ email: 'invalid@example' });
    submitForm();

    expect(
      screen.getByText('Please enter a valid email address.')
    ).toBeInTheDocument();

    expect(loginUser).not.toHaveBeenCalled();
  });

  test('shows and hides the password', async () => {
    renderLogin();
    await waitForLoginForm();

    const passwordInput = screen.getByLabelText(
      'Password',
      { exact: true }
    );

    expect(passwordInput).toHaveAttribute('type', 'password');

    userEvent.click(
      screen.getByRole('button', { name: 'Show password' })
    );

    expect(passwordInput).toHaveAttribute('type', 'text');

    userEvent.click(
      screen.getByRole('button', { name: 'Hide password' })
    );

    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  test('submits valid login credentials successfully', async () => {
    renderLogin();
    await waitForLoginForm();

    fillForm();
    submitForm();

    expect(
      await screen.findByText('You have signed in successfully.')
    ).toBeInTheDocument();

    expect(loginUser).toHaveBeenCalledTimes(1);

    expect(loginUser).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'Test1234',
      accountType: 'customer'
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    expect(
      screen.getByLabelText('Email address')
    ).toBeDisabled();

    expect(
      screen.getByLabelText('Password', { exact: true })
    ).toBeDisabled();

    expect(
      screen.getByLabelText('Password', { exact: true })
    ).toHaveValue('');

    expect(
      screen.getByRole('button', { name: 'Signed in' })
    ).toBeDisabled();

    expect(
      screen.getByRole('link', { name: 'Continue to Gather' })
    ).toHaveAttribute('href', '/');

    expect(
      screen.queryByRole('link', { name: 'Create an account' })
    ).not.toBeInTheDocument();
  });

  test('clears validation errors after correcting the fields', async () => {
    renderLogin();
    await waitForLoginForm();

    submitForm();

    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(loginUser).not.toHaveBeenCalled();

    fillForm();
    submitForm();

    expect(
      await screen.findByText('You have signed in successfully.')
    ).toBeInTheDocument();

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(loginUser).toHaveBeenCalledTimes(1);
  });

  test('prevents duplicate submissions while signing in', async () => {
    let resolveLogin;

    loginUser.mockImplementationOnce(
      () => new Promise((resolve) => {
        resolveLogin = resolve;
      })
    );

    renderLogin();
    await waitForLoginForm();

    fillForm();
    submitForm();

    const button = screen.getByRole('button', {
      name: 'Signing in...'
    });

    expect(button).toBeDisabled();

    expect(button.closest('form')).toHaveAttribute(
      'aria-busy',
      'true'
    );

    expect(
      screen.getByLabelText('Email address')
    ).toBeDisabled();

    expect(
      screen.getByLabelText('Password', { exact: true })
    ).toBeDisabled();

    expect(
      screen.getByRole('button', { name: 'Show password' })
    ).toBeDisabled();

    fireEvent.submit(button.closest('form'));

    expect(loginUser).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveLogin(loginResponse);
    });

    expect(
      screen.getByText('You have signed in successfully.')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Signed in' })
    ).toBeDisabled();

    expect(button.closest('form')).toHaveAttribute(
      'aria-busy',
      'false'
    );

    expect(loginUser).toHaveBeenCalledTimes(1);
  });

  test('handles invalid login credentials', async () => {
    loginUser.mockRejectedValueOnce(
      new AuthApiError('Invalid email or password', 401)
    );

    renderLogin();
    await waitForLoginForm();

    fillForm({ password: 'WrongPassword123' });
    submitForm();

    expect(
      await screen.findByText('Invalid email or password')
    ).toHaveClass('auth-message--error');

    expect(
      screen.getByLabelText('Email address')
    ).toBeEnabled();

    expect(
      screen.getByLabelText('Password', { exact: true })
    ).toBeEnabled();

    expect(
      screen.getByRole('button', { name: 'Show password' })
    ).toBeEnabled();

    expect(
      screen.getByRole('button', { name: 'Sign in' })
    ).toBeEnabled();

    expect(
      screen.queryByRole('link', { name: 'Continue to Gather' })
    ).not.toBeInTheDocument();

    expect(loginUser).toHaveBeenCalledTimes(1);

    const passwordInput = screen.getByLabelText(
      'Password',
      { exact: true }
    );

    userEvent.clear(passwordInput);
    userEvent.type(passwordInput, 'Test1234');

    submitForm();

    expect(
      await screen.findByText('You have signed in successfully.')
    ).toBeInTheDocument();

    expect(
      screen.queryByText('Invalid email or password')
    ).not.toBeInTheDocument();

    expect(loginUser).toHaveBeenCalledTimes(2);
  });

  test('displays backend login field validation errors', async () => {
    loginUser.mockRejectedValueOnce(
      new AuthApiError('Invalid login data', 400, {
        email: ['Invalid email address'],
        password: ['Invalid password']
      })
    );

    renderLogin();
    await waitForLoginForm();

    fillForm();
    submitForm();

    expect(
      await screen.findByText('Invalid email address')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Invalid password')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Invalid login data')
    ).toHaveClass('auth-message--error');

    expect(
      screen.getByLabelText('Email address')
    ).toHaveAttribute('aria-invalid', 'true');

    expect(
      screen.getByLabelText('Password', { exact: true })
    ).toHaveAttribute('aria-invalid', 'true');

    expect(
      screen.getByLabelText('Email address')
    ).toBeEnabled();

    expect(
      screen.getByLabelText('Password', { exact: true })
    ).toBeEnabled();

    expect(
      screen.getByRole('button', { name: 'Sign in' })
    ).toBeEnabled();

    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(loginUser).toHaveBeenCalledTimes(1);

    expect(
      screen.queryByRole('link', { name: 'Continue to Gather' })
    ).not.toBeInTheDocument();
  });

  test('handles a network failure during login', async () => {
    loginUser.mockRejectedValueOnce(
      new AuthApiError(
        'Unable to connect to Gather. Please try again later.',
        0
      )
    );

    renderLogin();
    await waitForLoginForm();

    fillForm();
    submitForm();

    expect(
      await screen.findByText(
        'Unable to connect to Gather. Please try again later.'
      )
    ).toHaveClass('auth-message--error');

    expect(
      screen.getByLabelText('Email address')
    ).toBeEnabled();

    expect(
      screen.getByLabelText('Password', { exact: true })
    ).toBeEnabled();

    expect(
      screen.getByRole('button', { name: 'Show password' })
    ).toBeEnabled();

    const button = screen.getByRole('button', {
      name: 'Sign in'
    });

    expect(button).toBeEnabled();

    expect(button.closest('form')).toHaveAttribute(
      'aria-busy',
      'false'
    );

    expect(
      screen.queryByText('You have signed in successfully.')
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('link', { name: 'Continue to Gather' })
    ).not.toBeInTheDocument();

    expect(loginUser).toHaveBeenCalledTimes(1);
  });

  test('handles login rate limit errors', async () => {
    loginUser.mockRejectedValueOnce(
      new AuthApiError(
        'Too many login attempts. Please try again later.',
        429
      )
    );

    renderLogin();
    await waitForLoginForm();

    fillForm();
    submitForm();

    expect(
      await screen.findByText(
        'Too many login attempts. Please try again later.'
      )
    ).toHaveClass('auth-message--error');

    expect(
      screen.getByLabelText('Email address')
    ).toBeEnabled();

    expect(
      screen.getByLabelText('Password', { exact: true })
    ).toBeEnabled();

    const button = screen.getByRole('button', {
      name: 'Sign in'
    });

    expect(button).toBeEnabled();

    expect(button.closest('form')).toHaveAttribute(
      'aria-busy',
      'false'
    );

    expect(
      screen.queryByText('You have signed in successfully.')
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('link', { name: 'Continue to Gather' })
    ).not.toBeInTheDocument();

    expect(loginUser).toHaveBeenCalledTimes(1);
  });

  test('rejects an email exceeding the maximum length', async () => {
    renderLogin();
    await waitForLoginForm();

    const longEmail = 'a'.repeat(243) + '@example.com';

    expect(longEmail).toHaveLength(255);

    fireEvent.change(
      screen.getByLabelText('Email address'),
      {
        target: { value: longEmail }
      }
    );

    userEvent.type(
      screen.getByLabelText('Password', { exact: true }),
      'Test1234'
    );

    submitForm();

    expect(
      screen.getByText('Please enter a valid email address.')
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Email address')
    ).toHaveAttribute('aria-invalid', 'true');

    expect(loginUser).not.toHaveBeenCalled();
  });

  test('rejects a password exceeding the maximum length', async () => {
    renderLogin();
    await waitForLoginForm();

    userEvent.type(
      screen.getByLabelText('Email address'),
      'test@example.com'
    );

    fireEvent.change(
      screen.getByLabelText('Password', { exact: true }),
      {
        target: { value: 'a'.repeat(129) }
      }
    );

    submitForm();

    expect(
      screen.getByText('Password must not exceed 128 characters.')
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Password', { exact: true })
    ).toHaveAttribute('aria-invalid', 'true');

    expect(loginUser).not.toHaveBeenCalled();
  });
});

describe('Login authentication integration', () => {
  test('disables the form while restoring the session', async () => {
    let rejectSession;

    getCurrentUser.mockImplementationOnce(
      () => new Promise((resolve, reject) => {
        rejectSession = reject;
      })
    );

    renderLogin();

    const button = screen.getByRole('button', {
      name: 'Checking session...'
    });

    expect(button).toBeDisabled();

    expect(button.closest('form')).toHaveAttribute(
      'aria-busy',
      'true'
    );

    expect(
      screen.getByLabelText('Email address')
    ).toBeDisabled();

    expect(
      screen.getByLabelText('Password', { exact: true })
    ).toBeDisabled();

    fireEvent.submit(button.closest('form'));

    expect(loginUser).not.toHaveBeenCalled();

    await act(async () => {
      rejectSession(
        new AuthApiError('Authentication required', 401)
      );
    });

    await waitForLoginForm();
  });

  test('redirects to the homepage after successful login', async () => {
    renderLoginWithRouting();
    await waitForLoginForm();

    fillForm();
    submitForm();

    expect(
      await screen.findByRole('heading', {
        name: 'Gather homepage'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', { name: 'Welcome back' })
    ).not.toBeInTheDocument();

    expect(loginUser).toHaveBeenCalledTimes(1);
  });

  test('redirects an already authenticated user away from login', async () => {
    getCurrentUser.mockResolvedValueOnce(loginResponse);

    renderLoginWithRouting();

    expect(
      await screen.findByRole('heading', {
        name: 'Gather homepage'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', { name: 'Welcome back' })
    ).not.toBeInTheDocument();

    expect(loginUser).not.toHaveBeenCalled();
  });

  test('preserves the login form after a network failure and allows retry', async () => {
    loginUser.mockRejectedValueOnce(
      new AuthApiError('Connection unavailable', 0)
    );

    renderLoginWithRouting();
    await waitForLoginForm();

    fillForm();
    submitForm();

    expect(
      await screen.findByText('Connection unavailable')
    ).toHaveClass('auth-message--error');

    expect(
      screen.getByRole('heading', { name: 'Welcome back' })
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Email address')
    ).toHaveValue('test@example.com');

    expect(
      screen.getByLabelText('Password', { exact: true })
    ).toHaveValue('Test1234');

    expect(
      screen.queryByRole('heading', {
        name: 'Unable to verify your session'
      })
    ).not.toBeInTheDocument();

    await waitForLoginForm();
    submitForm();

    expect(
      await screen.findByRole('heading', {
        name: 'Gather homepage'
      })
    ).toBeInTheDocument();

    expect(loginUser).toHaveBeenCalledTimes(2);
  });

  test('preserves the login form after a server failure', async () => {
    loginUser.mockRejectedValueOnce(
      new AuthApiError('Internal server error', 500)
    );

    renderLoginWithRouting();
    await waitForLoginForm();

    fillForm();
    submitForm();

    expect(
      await screen.findByText('Internal server error')
    ).toHaveClass('auth-message--error');

    expect(
      screen.getByLabelText('Email address')
    ).toHaveValue('test@example.com');

    expect(
      screen.getByLabelText('Password', { exact: true })
    ).toHaveValue('Test1234');

    expect(
      screen.getByRole('button', { name: 'Sign in' })
    ).toBeEnabled();

    expect(
      screen.queryByRole('heading', {
        name: 'Unable to verify your session'
      })
    ).not.toBeInTheDocument();
  });

  test('requires session verification before registration after an uncertain login', async () => {
    loginUser.mockRejectedValueOnce(
      new AuthApiError('Connection unavailable', 0)
    );

    renderLoginWithRouting();
    await waitForLoginForm();

    fillForm();
    submitForm();

    await screen.findByText('Connection unavailable');

    userEvent.click(
      screen.getByRole('link', {
        name: 'Create an account'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Unable to verify your session'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Create an account'
      })
    ).not.toBeInTheDocument();

    userEvent.click(
      screen.getByRole('button', {
        name: 'Try again'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Create an account'
      })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(getCurrentUser).toHaveBeenCalledTimes(2);
    });
  });
});