import {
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

import Register from './Register';
import Login from './Login';
import ProviderPortal from './ProviderPortal';
import GuestRoute from '../routing/GuestRoute';
import ProtectedRoute from '../routing/ProtectedRoute';
import { AuthProvider } from '../context/AuthContext';

import {
  AuthApiError,
  getCurrentUser,
  registerUser,
  loginUser
} from '../services/authService';

import {
  getMyProviderProfile,
  submitProviderApplication
} from '../services/providerApplicationApi';

jest.mock('../services/authService', () => ({
  ...jest.requireActual('../services/authService'),
  getCurrentUser: jest.fn(),
  registerUser: jest.fn(),
  loginUser: jest.fn()
}));

jest.mock('../services/providerApplicationApi', () => ({
  ...jest.requireActual('../services/providerApplicationApi'),
  getMyProviderProfile: jest.fn(),
  submitProviderApplication: jest.fn()
}));

const customer = {
  id: 'customer-001',
  firstName: 'Gather',
  lastName: 'Customer',
  email: 'customer@example.com',
  role: 'CUSTOMER'
};

const provider = {
  ...customer,
  role: 'PROVIDER'
};

const registrationData = {
  firstName: 'Gather',
  lastName: 'Customer',
  email: 'customer@example.com',
  password: 'TestPassword123'
};

function response(user = customer) {
  return {
    success: true,
    data: {
      user
    }
  };
}

function renderFlow(entry = '/register') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <AuthProvider>
        <Routes>
          <Route
            path="/"
            element={<h1>Gather homepage</h1>}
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
            path="/login"
            element={
              <GuestRoute>
                <Login />
              </GuestRoute>
            }
          />

          <Route
            path="/provider"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER', 'PROVIDER']}>
                <ProviderPortal />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <h1>Admin dashboard area</h1>
              </ProtectedRoute>
            }
          />

          <Route
            path="/account"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER']}>
                <h1>Customer account area</h1>
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

function getCustomerOption() {
  return screen.getByRole('radio', {
    name: /customer account/i
  });
}

function getProviderOption() {
  return screen.getByRole('radio', {
    name: /provider account/i
  });
}

async function waitForRegistrationButton(
  name = 'Create account'
) {
  await waitFor(() => {
    expect(
      screen.getByRole('button', { name })
    ).toBeEnabled();
  });
}

async function waitForLoginButton() {
  await waitFor(() => {
    expect(
      screen.getByRole('button', {
        name: 'Sign in'
      })
    ).toBeEnabled();
  });
}

function fillRegistration() {
  fireEvent.change(
    screen.getByLabelText('First name'),
    {
      target: {
        value: registrationData.firstName
      }
    }
  );

  fireEvent.change(
    screen.getByLabelText('Last name'),
    {
      target: {
        value: registrationData.lastName
      }
    }
  );

  fireEvent.change(
    screen.getByLabelText('Email address'),
    {
      target: {
        value: registrationData.email
      }
    }
  );

  fireEvent.change(
    screen.getByLabelText('Password', {
      exact: true
    }),
    {
      target: {
        value: registrationData.password
      }
    }
  );

  fireEvent.change(
    screen.getByLabelText('Confirm password'),
    {
      target: {
        value: registrationData.password
      }
    }
  );
}

function fillLogin() {
  fireEvent.change(
    screen.getByLabelText('Email address'),
    {
      target: {
        value: registrationData.email
      }
    }
  );

  fireEvent.change(
    screen.getByLabelText('Password', {
      exact: true
    }),
    {
      target: {
        value: registrationData.password
      }
    }
  );
}

beforeEach(() => {
  jest.resetAllMocks();

  getCurrentUser.mockRejectedValue(
    new AuthApiError(
      'Authentication required',
      401
    )
  );

  registerUser.mockResolvedValue(response());
  loginUser.mockResolvedValue(response());

  getMyProviderProfile.mockResolvedValue({
    id: 'provider-001',
    businessName: 'Gather Business',
    description: null,
    phone: null,
    address: null,
    status: 'PENDING'
  });
});

describe('Customer and provider account selection', () => {
  test('displays customer and provider choices', async () => {
    renderFlow();

    await waitForRegistrationButton();

    expect(getCustomerOption()).toBeChecked();
    expect(getProviderOption()).not.toBeChecked();
    expect(screen.getAllByRole('radio')).toHaveLength(2);
  });

  test('displays the provider continuation action when selected', async () => {
    renderFlow();

    await waitForRegistrationButton();

    fireEvent.click(getProviderOption());

    expect(getProviderOption()).toBeChecked();

    expect(
      screen.getByRole('button', {
        name: 'Continue to application'
      })
    ).toBeEnabled();

    expect(registerUser).not.toHaveBeenCalled();
  });

  test('preserves entered details when switching account types', async () => {
    renderFlow();

    await waitForRegistrationButton();

    fillRegistration();

    fireEvent.click(getProviderOption());
    fireEvent.click(getCustomerOption());

    expect(
      screen.getByLabelText('First name')
    ).toHaveValue(registrationData.firstName);

    expect(
      screen.getByLabelText('Email address')
    ).toHaveValue(registrationData.email);

    expect(
      screen.getByLabelText('Password', {
        exact: true
      })
    ).toHaveValue(registrationData.password);
  });

  test('registers a customer through the existing workflow', async () => {
    renderFlow();

    await waitForRegistrationButton();

    fillRegistration();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Create account'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Gather homepage'
      })
    ).toBeInTheDocument();

    expect(registerUser).toHaveBeenCalledWith(
      registrationData
    );

    expect(submitProviderApplication).not.toHaveBeenCalled();
  });

  test('directs provider applicants to the existing provider portal', async () => {
    renderFlow();

    await waitForRegistrationButton();

    fireEvent.click(getProviderOption());

    fillRegistration();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Continue to application'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Become a Gather provider'
      })
    ).toBeInTheDocument();

    expect(registerUser).toHaveBeenCalledTimes(1);

    expect(registerUser).toHaveBeenCalledWith(
      registrationData
    );

    expect(submitProviderApplication).not.toHaveBeenCalled();
  });

  test('supports direct provider registration links', async () => {
    renderFlow('/register?accountType=provider');

    await waitForRegistrationButton(
      'Continue to application'
    );

    expect(getProviderOption()).toBeChecked();

    expect(
      screen.getByRole('link', {
        name: 'Sign in'
      })
    ).toHaveAttribute(
      'href',
      '/login?accountType=provider'
    );
  });

  test('allows switching from provider registration back to customer registration', async () => {
    renderFlow('/register?accountType=provider');

    await waitForRegistrationButton(
      'Continue to application'
    );

    fireEvent.click(getCustomerOption());

    fillRegistration();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Create account'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Gather homepage'
      })
    ).toBeInTheDocument();
  });

  test('does not accept a privileged account type from the URL', async () => {
    renderFlow('/register?accountType=ADMIN');

    await waitForRegistrationButton();

    expect(getCustomerOption()).toBeChecked();

    fillRegistration();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Create account'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Gather homepage'
      })
    ).toBeInTheDocument();

    expect(registerUser).toHaveBeenCalledWith(
      registrationData
    );
  });

  test('allows an existing customer to sign in and continue to the provider application', async () => {
    renderFlow('/register?accountType=provider');

    await waitForRegistrationButton(
      'Continue to application'
    );

    fireEvent.click(
      screen.getByRole('link', {
        name: 'Sign in'
      })
    );

    await waitForLoginButton();

    fillLogin();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Sign in'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Become a Gather provider'
      })
    ).toBeInTheDocument();

    expect(loginUser).toHaveBeenCalledWith({
      email: registrationData.email,
      password: registrationData.password
    });

    expect(registerUser).not.toHaveBeenCalled();
  });

  test('directs existing provider accounts to their application status', async () => {
    loginUser.mockResolvedValue(
      response(provider)
    );

    renderFlow('/login?accountType=provider');

    await waitForLoginButton();

    fillLogin();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Sign in'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Provider application status'
      })
    ).toBeInTheDocument();

    expect(
      await screen.findByText('Pending approval')
    ).toBeInTheDocument();

    expect(submitProviderApplication).not.toHaveBeenCalled();
  });

  test('preserves provider intent when navigating from login to registration', async () => {
    renderFlow('/login?accountType=provider');

    await waitForLoginButton();

    fireEvent.click(
      screen.getByRole('link', {
        name: 'Create an account'
      })
    );

    await waitForRegistrationButton(
      'Continue to application'
    );

    expect(getProviderOption()).toBeChecked();
  });

  test('preserves a protected customer return destination', async () => {
    renderFlow({
      pathname: '/register',
      state: {
        from: {
          pathname: '/account'
        }
      }
    });

    await waitForRegistrationButton();

    fillRegistration();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Create account'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Customer account area'
      })
    ).toBeInTheDocument();
  });

  test('preserves provider intent when a guest visits the provider portal', async () => {
    renderFlow('/provider');

    await waitForLoginButton();

    expect(
      screen.getByRole('link', {
        name: 'Create an account'
      })
    ).toHaveAttribute(
      'href',
      '/register?accountType=provider'
    );

    expect(
      screen.queryByRole('heading', {
        name: 'Become a Gather provider'
      })
    ).not.toBeInTheDocument();
  });

  test('allows an applicant to change to a customer account explicitly', async () => {
    renderFlow({
      pathname: '/register',
      state: {
        from: {
          pathname: '/provider'
        }
      }
    });

    await waitForRegistrationButton(
      'Continue to application'
    );

    expect(getProviderOption()).toBeChecked();

    fireEvent.click(getCustomerOption());

    fillRegistration();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Create account'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Gather homepage'
      })
    ).toBeInTheDocument();
  });

  test('requires verification after uncertain provider registration without creating another account', async () => {
    registerUser.mockRejectedValueOnce(
      new AuthApiError(
        'Registration connection unavailable',
        0
      )
    );

    renderFlow('/register?accountType=provider');

    await waitForRegistrationButton(
      'Continue to application'
    );

    fillRegistration();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Continue to application'
      })
    );

    const verifyButton = await screen.findByRole('button', {
      name: 'Verify session'
    });

    expect(getCustomerOption()).toBeDisabled();
    expect(getProviderOption()).toBeDisabled();

    getCurrentUser.mockResolvedValueOnce(
      response()
    );

    fireEvent.click(verifyButton);

    expect(
      await screen.findByRole('heading', {
        name: 'Become a Gather provider'
      })
    ).toBeInTheDocument();

    expect(registerUser).toHaveBeenCalledTimes(1);

    expect(submitProviderApplication).not.toHaveBeenCalled();
  });

  test('does not direct administrators into the provider registration workflow', async () => {
    getCurrentUser.mockResolvedValue(
      response({
        ...customer,
        role: 'ADMIN'
      })
    );

    renderFlow('/register?accountType=provider');

    expect(
      await screen.findByRole('heading', {
        name: 'Admin dashboard area'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Become a Gather provider'
      })
    ).not.toBeInTheDocument();

    expect(registerUser).not.toHaveBeenCalled();
  });
});
