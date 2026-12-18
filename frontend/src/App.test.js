import {
  act,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';

import App from './App';

import {
  AuthApiError,
  getCurrentUser,
  loginUser,
  registerUser,
  logoutUser
} from './services/authService';

jest.mock('./services/authService', () => ({
  ...jest.requireActual('./services/authService'),
  getCurrentUser: jest.fn(),
  loginUser: jest.fn(),
  registerUser: jest.fn(),
  logoutUser: jest.fn()
}));

const testUser = {
  id: 'customer-001',
  firstName: 'Gather',
  lastName: 'Tester',
  email: 'tester@example.com',
  role: 'CUSTOMER'
};

const userResponse = {
  success: true,
  data: {
    user: testUser
  }
};

const registrationData = {
  firstName: 'Gather',
  lastName: 'Tester',
  email: 'tester@example.com',
  password: 'TestPassword123!'
};

beforeEach(() => {
  jest.resetAllMocks();

  window.history.replaceState({}, '', '/');

  getCurrentUser.mockRejectedValue(
    new AuthApiError(
      'Authentication required',
      401
    )
  );

  loginUser.mockResolvedValue(userResponse);
  registerUser.mockResolvedValue(userResponse);
});

async function renderApp(path = '/') {
  window.history.replaceState({}, '', path);

  let renderedApp;

  await act(async () => {
    renderedApp = render(<App />);
  });

  return renderedApp;
}

function fillRegistrationForm() {
  userEvent.type(
    screen.getByLabelText('First name'),
    registrationData.firstName
  );

  userEvent.type(
    screen.getByLabelText('Last name'),
    registrationData.lastName
  );

  userEvent.type(
    screen.getByLabelText('Email address'),
    registrationData.email
  );

  userEvent.type(
    screen.getByLabelText('Password', {
      exact: true
    }),
    registrationData.password
  );

  userEvent.type(
    screen.getByLabelText('Confirm password', {
      exact: true
    }),
    registrationData.password
  );
}

function submitRegistration() {
  userEvent.click(
    screen.getByRole('button', {
      name: 'Create account'
    })
  );
}

async function expectHomepageAfterRegistration() {
  await waitFor(() => {
    expect(window.location.pathname).toBe('/');
  });

  expect(
    await screen.findByRole('banner')
  ).toBeInTheDocument();

  expect(
    await screen.findByRole('contentinfo')
  ).toBeInTheDocument();

  expect(
    screen.queryByRole('heading', {
      name: 'Create an account'
    })
  ).not.toBeInTheDocument();

  expect(loginUser).not.toHaveBeenCalled();
}

describe('Gather homepage', () => {
  test('renders the homepage components', async () => {
    await renderApp();

    expect(
      screen.getByRole('banner')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('navigation', {
        name: 'Main navigation'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', {
        name: /every occasion deserves to be unforgettable/i
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('contentinfo')
    ).toBeInTheDocument();
  });

  test('all internal navigation links point to existing sections', async () => {
    await renderApp();

    screen.getAllByRole('link').forEach((link) => {
      const href = link.getAttribute('href');

      if (href && href.startsWith('#')) {
        expect(
          document.getElementById(href.substring(1))
        ).toBeInTheDocument();
      }
    });
  });

  test('navigation contains implemented destinations', async () => {
    await renderApp();

    const navigation = screen.getByRole(
      'navigation',
      {
        name: 'Main navigation'
      }
    );

    expect(
      within(navigation).getByRole('link', {
        name: 'Home'
      })
    ).toHaveAttribute('href', '/');

    expect(
      within(navigation).getByRole('link', {
        name: 'Events'
      })
    ).toHaveAttribute('href', '/#events');

    expect(
      within(navigation).getByRole('link', {
        name: 'Venues'
      })
    ).toHaveAttribute('href', '/venues');

    expect(
      within(navigation).getByRole('link', {
        name: 'Log In'
      })
    ).toHaveAttribute('href', '/login');

    expect(
      within(navigation).getByRole('link', {
        name: 'Sign Up'
      })
    ).toHaveAttribute('href', '/register');

    expect(within(navigation).getByRole('link', { name: 'My Events' })).toHaveAttribute('href', '/my-events');

    ['Services', 'Packages'].forEach((label) => {
      expect(
        within(navigation).queryByRole('link', { name: label })
      ).not.toBeInTheDocument();
    });
  });

  test('Hero buttons navigate to the existing events section', async () => {
    await renderApp();

    expect(
      screen.getByRole('link', {
        name: /explore occasions/i
      })
    ).toHaveAttribute('href', '#events');

    expect(
      screen.getByRole('link', {
        name: /discover events/i
      })
    ).toHaveAttribute('href', '#events');
  });

  test('Footer links navigate to existing homepage sections', async () => {
    await renderApp();

    const footer = screen.getByRole('contentinfo');

    within(footer).getAllByRole('link').forEach(
      (link) => {
        const href = link.getAttribute('href');

        if (href && href.startsWith('#')) {
          expect(
            document.getElementById(
              href.substring(1)
            )
          ).toBeInTheDocument();
        }
      }
    );
  });

  test('renders all event categories', async () => {
    await renderApp();

    [
      'Weddings',
      'Birthdays',
      'Parties & Celebrations',
      'Corporate Events',
      'Live Entertainment'
    ].forEach((category) => {
      expect(
        screen.getByRole('heading', {
          name: category
        })
      ).toBeInTheDocument();
    });
  });
});

describe('Mobile navigation menu', () => {
  test('opens when the menu button is clicked', async () => {
    await renderApp();

    const menuButton = screen.getByRole(
      'button',
      {
        name: 'Open navigation menu'
      }
    );

    const navigation = screen.getByRole(
      'navigation',
      {
        name: 'Main navigation'
      }
    );

    expect(menuButton).toHaveAttribute(
      'aria-expanded',
      'false'
    );

    expect(navigation).not.toHaveClass('active');

    userEvent.click(menuButton);

    expect(
      screen.getByRole('button', {
        name: 'Close navigation menu'
      })
    ).toHaveAttribute(
      'aria-expanded',
      'true'
    );

    expect(navigation).toHaveClass('active');
  });

  test('closes when the menu button is clicked again', async () => {
    await renderApp();

    userEvent.click(
      screen.getByRole('button', {
        name: 'Open navigation menu'
      })
    );

    userEvent.click(
      screen.getByRole('button', {
        name: 'Close navigation menu'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Open navigation menu'
      })
    ).toHaveAttribute(
      'aria-expanded',
      'false'
    );

    expect(
      screen.getByRole('navigation', {
        name: 'Main navigation'
      })
    ).not.toHaveClass('active');
  });

  test('closes after selecting a navigation link', async () => {
    await renderApp();

    userEvent.click(
      screen.getByRole('button', {
        name: 'Open navigation menu'
      })
    );

    const navigation = screen.getByRole(
      'navigation',
      {
        name: 'Main navigation'
      }
    );

    userEvent.click(
      within(navigation).getByRole('link', {
        name: 'Events'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Open navigation menu'
      })
    ).toHaveAttribute(
      'aria-expanded',
      'false'
    );

    expect(navigation).not.toHaveClass('active');
  });

  test('contains authentication links when opened', async () => {
    await renderApp();

    userEvent.click(
      screen.getByRole('button', {
        name: 'Open navigation menu'
      })
    );

    const navigation = screen.getByRole(
      'navigation',
      {
        name: 'Main navigation'
      }
    );

    expect(navigation).toHaveClass('active');

    expect(
      within(navigation).getByRole('link', {
        name: 'Log In'
      })
    ).toBeInTheDocument();

    expect(
      within(navigation).getByRole('link', {
        name: 'Sign Up'
      })
    ).toBeInTheDocument();
  });
});

describe('Authentication navigation', () => {
  test('Log In opens the login page', async () => {
    await renderApp();

    userEvent.click(
      screen.getByRole('link', {
        name: 'Log In'
      })
    );

    expect(window.location.pathname).toBe('/login');

    expect(
      screen.getByRole('heading', {
        name: 'Welcome back'
      })
    ).toBeInTheDocument();
  });

  test('Sign Up opens the registration page', async () => {
    await renderApp();

    userEvent.click(
      screen.getByRole('link', {
        name: 'Sign Up'
      })
    );

    expect(window.location.pathname).toBe(
      '/register'
    );

    expect(
      screen.getByRole('heading', {
        name: /create an account/i
      })
    ).toBeInTheDocument();
  });

  test('navigates from login to registration', async () => {
    await renderApp('/login');

    userEvent.click(
      screen.getByRole('link', {
        name: 'Create an account'
      })
    );

    expect(window.location.pathname).toBe(
      '/register'
    );

    expect(
      screen.getByRole('heading', {
        name: /create an account/i
      })
    ).toBeInTheDocument();
  });

  test('navigates from registration to login', async () => {
    await renderApp('/register');

    userEvent.click(
      screen.getByRole('link', {
        name: 'Sign in'
      })
    );

    expect(window.location.pathname).toBe('/login');

    expect(
      screen.getByRole('heading', {
        name: 'Welcome back'
      })
    ).toBeInTheDocument();
  });

  test('returns from login to the homepage', async () => {
    await renderApp('/login');

    userEvent.click(
      screen.getByRole('link', {
        name: /back to home/i
      })
    );

    expect(window.location.pathname).toBe('/');

    expect(
      screen.getByRole('banner')
    ).toBeInTheDocument();
  });

  test('returns from registration to the homepage', async () => {
    await renderApp('/register');

    userEvent.click(
      screen.getByRole('link', {
        name: /back to home/i
      })
    );

    expect(window.location.pathname).toBe('/');

    expect(
      screen.getByRole('banner')
    ).toBeInTheDocument();
  });
});

describe('Application authentication integration', () => {
  test('restores the session when the application starts', async () => {
    await renderApp();

    expect(getCurrentUser).toHaveBeenCalledTimes(1);

    expect(
      screen.getByRole('banner')
    ).toBeInTheDocument();
  });

  test('redirects an authenticated user from login to the homepage', async () => {
    getCurrentUser.mockResolvedValueOnce(
      userResponse
    );

    await renderApp('/login');

    await waitFor(() => {
      expect(window.location.pathname).toBe('/');
    });

    expect(
      await screen.findByRole('banner')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Welcome back'
      })
    ).not.toBeInTheDocument();

    expect(loginUser).not.toHaveBeenCalled();
  });

  test('redirects an authenticated user from registration to the homepage', async () => {
    getCurrentUser.mockResolvedValueOnce(
      userResponse
    );

    await renderApp('/register');

    await waitFor(() => {
      expect(window.location.pathname).toBe('/');
    });

    expect(
      await screen.findByRole('banner')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Create an account'
      })
    ).not.toBeInTheDocument();
  });

  test('redirects to the homepage after successful login', async () => {
    await renderApp('/login');

    userEvent.type(
      screen.getByLabelText('Email address'),
      'tester@example.com'
    );

    userEvent.type(
      screen.getByLabelText('Password', {
        exact: true
      }),
      'TestPassword123!'
    );

    userEvent.click(
      screen.getByRole('button', {
        name: 'Sign in'
      })
    );

    await waitFor(() => {
      expect(window.location.pathname).toBe('/');
    });

    expect(
      await screen.findByRole('banner')
    ).toBeInTheDocument();

    expect(loginUser).toHaveBeenCalledTimes(1);

    expect(loginUser).toHaveBeenCalledWith({
      email: 'tester@example.com',
      password: 'TestPassword123!'
    });

    expect(
      screen.queryByRole('heading', {
        name: 'Welcome back'
      })
    ).not.toBeInTheDocument();
  });

  test('keeps the homepage accessible when session restoration fails', async () => {
    getCurrentUser.mockRejectedValueOnce(
      new AuthApiError(
        'Connection unavailable',
        0
      )
    );

    await renderApp();

    expect(window.location.pathname).toBe('/');

    expect(
      screen.getByRole('banner')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', {
        name: /every occasion deserves to be unforgettable/i
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('contentinfo')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Unable to verify your session'
      })
    ).not.toBeInTheDocument();
  });

  test('blocks login until failed session verification is resolved', async () => {
    getCurrentUser.mockRejectedValueOnce(
      new AuthApiError(
        'Session verification unavailable',
        0
      )
    );

    await renderApp('/login');

    expect(
      screen.getByRole('heading', {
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
        name: 'Welcome back'
      })
    ).not.toBeInTheDocument();

    userEvent.click(
      screen.getByRole('button', {
        name: 'Try again'
      })
    );

    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: 'Sign in'
        })
      ).toBeEnabled();
    });

    expect(window.location.pathname).toBe('/login');

    expect(
      screen.getByRole('heading', {
        name: 'Welcome back'
      })
    ).toBeInTheDocument();

    expect(getCurrentUser).toHaveBeenCalledTimes(2);
    expect(loginUser).not.toHaveBeenCalled();
  });

  test('blocks registration until failed session verification is resolved', async () => {
    getCurrentUser.mockRejectedValueOnce(
      new AuthApiError(
        'Session verification unavailable',
        0
      )
    );

    await renderApp('/register');

    expect(
      screen.getByRole('heading', {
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

    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: 'Create account'
        })
      ).toBeEnabled();
    });

    expect(window.location.pathname).toBe(
      '/register'
    );

    expect(
      screen.getByRole('heading', {
        name: 'Create an account'
      })
    ).toBeInTheDocument();

    expect(getCurrentUser).toHaveBeenCalledTimes(2);
  });

  test('preserves global authentication state across guest route navigation', async () => {
    await renderApp('/login');

    expect(getCurrentUser).toHaveBeenCalledTimes(1);

    userEvent.click(
      screen.getByRole('link', {
        name: 'Create an account'
      })
    );

    expect(window.location.pathname).toBe(
      '/register'
    );

    expect(
      screen.getByRole('button', {
        name: 'Create account'
      })
    ).toBeEnabled();

    userEvent.click(
      screen.getByRole('link', {
        name: 'Sign in'
      })
    );

    expect(window.location.pathname).toBe('/login');

    expect(
      screen.getByRole('button', {
        name: 'Sign in'
      })
    ).toBeEnabled();

    expect(getCurrentUser).toHaveBeenCalledTimes(1);
    expect(loginUser).not.toHaveBeenCalled();
  });
});

describe('Application registration integration', () => {
  test('automatically authenticates and redirects to the homepage after successful registration', async () => {
    await renderApp('/register');

    fillRegistrationForm();
    submitRegistration();

    await expectHomepageAfterRegistration();

    expect(registerUser).toHaveBeenCalledTimes(1);

    expect(registerUser).toHaveBeenCalledWith(
      registrationData
    );

    expect(getCurrentUser).toHaveBeenCalledTimes(1);
  });

  test('preserves authenticated state across navigation after registration', async () => {
    await renderApp('/register');

    fillRegistrationForm();
    submitRegistration();

    await expectHomepageAfterRegistration();

    await act(async () => {
      window.history.pushState({}, '', '/login');

      window.dispatchEvent(
        new PopStateEvent('popstate')
      );
    });

    await waitFor(() => {
      expect(window.location.pathname).toBe('/');
    });

    expect(
      screen.queryByRole('heading', {
        name: 'Welcome back'
      })
    ).not.toBeInTheDocument();

    await act(async () => {
      window.history.pushState({}, '', '/register');

      window.dispatchEvent(
        new PopStateEvent('popstate')
      );
    });

    await expectHomepageAfterRegistration();

    expect(registerUser).toHaveBeenCalledTimes(1);
    expect(getCurrentUser).toHaveBeenCalledTimes(1);
    expect(loginUser).not.toHaveBeenCalled();
  });

  test('keeps the registration page accessible when the email is already registered', async () => {
    registerUser.mockRejectedValueOnce(
      new AuthApiError(
        'Email is already registered',
        409
      )
    );

    await renderApp('/register');

    fillRegistrationForm();
    submitRegistration();

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Email is already registered'
    );

    expect(window.location.pathname).toBe(
      '/register'
    );

    expect(
      screen.getByRole('heading', {
        name: 'Create an account'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Email address')
    ).toHaveAttribute(
      'aria-invalid',
      'true'
    );

    expect(
      screen.getByRole('button', {
        name: 'Create account'
      })
    ).toBeEnabled();

    expect(registerUser).toHaveBeenCalledTimes(1);
    expect(loginUser).not.toHaveBeenCalled();
  });

  test('recovers an authenticated session after uncertain registration without submitting again', async () => {
    registerUser.mockRejectedValueOnce(
      new AuthApiError(
        'Registration connection unavailable',
        0
      )
    );

    await renderApp('/register');

    fillRegistrationForm();
    submitRegistration();

    const verifyButton = await screen.findByRole(
      'button',
      {
        name: 'Verify session'
      }
    );

    expect(window.location.pathname).toBe(
      '/register'
    );

    expect(
      screen.getByText(
        'Registration connection unavailable'
      )
    ).toBeInTheDocument();

    getCurrentUser.mockResolvedValueOnce(
      userResponse
    );

    userEvent.click(verifyButton);

    await expectHomepageAfterRegistration();

    expect(registerUser).toHaveBeenCalledTimes(1);
    expect(getCurrentUser).toHaveBeenCalledTimes(2);
  });

  test('verifies a guest session before allowing another registration submission', async () => {
    registerUser.mockRejectedValueOnce(
      new AuthApiError(
        'Registration connection unavailable',
        0
      )
    );

    await renderApp('/register');

    fillRegistrationForm();
    submitRegistration();

    const verifyButton = await screen.findByRole(
      'button',
      {
        name: 'Verify session'
      }
    );

    expect(registerUser).toHaveBeenCalledTimes(1);

    userEvent.click(verifyButton);

    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: 'Create account'
        })
      ).toBeEnabled();
    });

    expect(window.location.pathname).toBe(
      '/register'
    );

    expect(
      screen.getByLabelText('First name')
    ).toHaveValue(registrationData.firstName);

    expect(
      screen.getByLabelText('Last name')
    ).toHaveValue(registrationData.lastName);

    expect(
      screen.getByLabelText('Email address')
    ).toHaveValue(registrationData.email);

    expect(
      screen.getByLabelText('Password', {
        exact: true
      })
    ).toHaveValue(registrationData.password);

    expect(
      screen.getByLabelText('Confirm password', {
        exact: true
      })
    ).toHaveValue(registrationData.password);

    expect(getCurrentUser).toHaveBeenCalledTimes(2);
    expect(registerUser).toHaveBeenCalledTimes(1);

    submitRegistration();

    await expectHomepageAfterRegistration();

    expect(registerUser).toHaveBeenCalledTimes(2);

    expect(registerUser).toHaveBeenNthCalledWith(
      2,
      registrationData
    );
  });

  test('restores the registered user session after the application remounts', async () => {
    const { unmount } = await renderApp('/register');

    fillRegistrationForm();
    submitRegistration();

    await expectHomepageAfterRegistration();

    expect(registerUser).toHaveBeenCalledTimes(1);
    expect(getCurrentUser).toHaveBeenCalledTimes(1);

    unmount();

    getCurrentUser.mockResolvedValueOnce(
      userResponse
    );

    await renderApp('/register');

    await expectHomepageAfterRegistration();

    expect(getCurrentUser).toHaveBeenCalledTimes(2);
    expect(registerUser).toHaveBeenCalledTimes(1);
    expect(loginUser).not.toHaveBeenCalled();
  });
});

describe('Application logout integration', () => {
  const logoutResponse = {
    success: true,
    message: 'Logout successful'
  };

  function getNavigation() {
    return within(
      screen.getByRole('navigation', {
        name: 'Main navigation'
      })
    );
  }

  function getAccountButton() {
    return getNavigation().getByRole('button', {
      name: 'Account for Gather Tester'
    });
  }

  async function renderAuthenticatedApp(path = '/') {
    getCurrentUser.mockResolvedValueOnce(
      userResponse
    );

    logoutUser.mockResolvedValue(
      logoutResponse
    );

    const renderedApp = await renderApp(path);

    await waitFor(() => {
      expect(
        getAccountButton()
      ).toBeInTheDocument();
    });

    return renderedApp;
  }

  function openAccount() {
    userEvent.click(getAccountButton());

    return getNavigation().getByRole('button', {
      name: 'Log out'
    });
  }

  function submitLogout() {
    userEvent.click(openAccount());
  }

  function createPendingLogout() {
    let resolve;
    let reject;

    const promise = new Promise(
      (resolvePromise, rejectPromise) => {
        resolve = resolvePromise;
        reject = rejectPromise;
      }
    );

    logoutUser.mockReturnValueOnce(promise);

    return {
      resolve,
      reject
    };
  }

  async function expectGuestNavigation() {
    await waitFor(() => {
      expect(
        getNavigation().getByRole('link', {
          name: 'Log In'
        })
      ).toBeInTheDocument();

      expect(
        getNavigation().getByRole('link', {
          name: 'Sign Up'
        })
      ).toBeInTheDocument();

      expect(
        getNavigation().queryByRole('button', {
          name: /account for/i
        })
      ).not.toBeInTheDocument();
    });
  }

  async function expectUncertainLogout() {
    const verifyButton = await getNavigation().findByRole(
      'button',
      {
        name: 'Verify session'
      }
    );

    expect(
      getNavigation().getByRole('status')
    ).toHaveTextContent(
      'Unable to confirm that you have signed out. Please verify your session.'
    );

    expect(
      getNavigation().queryByRole('link', {
        name: 'Log In'
      })
    ).not.toBeInTheDocument();

    expect(
      getNavigation().queryByRole('link', {
        name: 'Sign Up'
      })
    ).not.toBeInTheDocument();

    expect(
      getNavigation().queryByRole('button', {
        name: /account for/i
      })
    ).not.toBeInTheDocument();

    return verifyButton;
  }

  test.each([
    ['homepage', '/'],
    ['venue marketplace', '/venues'],
    ['venue details', '/venues/venue-001']
  ])(
    'successfully logs out from the %s without changing the current route',
    async (pageName, path) => {
      await renderAuthenticatedApp(path);

      submitLogout();

      await expectGuestNavigation();

      expect(window.location.pathname).toBe(path);

      expect(logoutUser).toHaveBeenCalledTimes(1);

      expect(getCurrentUser).toHaveBeenCalledTimes(1);

      expect(
        screen.getByRole('banner')
      ).toBeInTheDocument();

      expect(
        screen.getByRole('contentinfo')
      ).toBeInTheDocument();
    }
  );

  test('displays the signing out indicator while logout is pending', async () => {
    await renderAuthenticatedApp();

    const pendingLogout = createPendingLogout();

    submitLogout();

    expect(
      getNavigation().getByText('Signing out...')
    ).toBeInTheDocument();

    expect(
      getNavigation().queryByRole('link', {
        name: 'Log In'
      })
    ).not.toBeInTheDocument();

    expect(
      getNavigation().queryByRole('link', {
        name: 'Sign Up'
      })
    ).not.toBeInTheDocument();

    await act(async () => {
      pendingLogout.resolve(logoutResponse);
    });

    await expectGuestNavigation();

    expect(
      getNavigation().queryByText('Signing out...')
    ).not.toBeInTheDocument();
  });

  test('prevents duplicate logout requests while logout is pending', async () => {
    await renderAuthenticatedApp();

    const pendingLogout = createPendingLogout();

    const logoutButton = openAccount();

    userEvent.dblClick(logoutButton);

    expect(logoutUser).toHaveBeenCalledTimes(1);

    expect(
      getNavigation().queryByRole('button', {
        name: 'Log out'
      })
    ).not.toBeInTheDocument();

    await act(async () => {
      pendingLogout.resolve(logoutResponse);
    });

    await expectGuestNavigation();

    expect(logoutUser).toHaveBeenCalledTimes(1);
  });

  test('returns to guest navigation when logout returns HTTP 401', async () => {
    await renderAuthenticatedApp();

    logoutUser.mockRejectedValueOnce(
      new AuthApiError(
        'Authentication required',
        401
      )
    );

    submitLogout();

    await expectGuestNavigation();

    expect(
      getNavigation().queryByRole('button', {
        name: 'Verify session'
      })
    ).not.toBeInTheDocument();

    expect(window.location.pathname).toBe('/');

    expect(logoutUser).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['network failure', 0],
    ['server failure', 500]
  ])(
    'requires session verification after a logout %s',
    async (failureType, statusCode) => {
      await renderAuthenticatedApp();

      logoutUser.mockRejectedValueOnce(
        new AuthApiError(
          'Unable to confirm logout',
          statusCode
        )
      );

      submitLogout();

      await expectUncertainLogout();

      expect(window.location.pathname).toBe('/');

      expect(
        screen.getByRole('banner')
      ).toBeInTheDocument();

      expect(
        screen.getByRole('contentinfo')
      ).toBeInTheDocument();

      expect(logoutUser).toHaveBeenCalledTimes(1);
    }
  );

  test('restores guest navigation when verification confirms logout', async () => {
    await renderAuthenticatedApp();

    logoutUser.mockRejectedValueOnce(
      new AuthApiError(
        'Logout connection unavailable',
        0
      )
    );

    submitLogout();

    const verifyButton = await expectUncertainLogout();

    userEvent.click(verifyButton);

    await expectGuestNavigation();

    expect(getCurrentUser).toHaveBeenCalledTimes(2);

    expect(logoutUser).toHaveBeenCalledTimes(1);
  });

  test('restores the authenticated account when verification confirms an active session', async () => {
    await renderAuthenticatedApp();

    logoutUser.mockRejectedValueOnce(
      new AuthApiError(
        'Logout connection unavailable',
        0
      )
    );

    submitLogout();

    const verifyButton = await expectUncertainLogout();

    getCurrentUser.mockResolvedValueOnce(
      userResponse
    );

    userEvent.click(verifyButton);

    await waitFor(() => {
      expect(
        getAccountButton()
      ).toBeInTheDocument();
    });

    expect(
      getNavigation().queryByRole('link', {
        name: 'Log In'
      })
    ).not.toBeInTheDocument();

    expect(getCurrentUser).toHaveBeenCalledTimes(2);

    expect(logoutUser).toHaveBeenCalledTimes(1);

    expect(openAccount()).toBeEnabled();
  });

  test('preserves global logout state during public page navigation', async () => {
    await renderAuthenticatedApp();

    const pendingLogout = createPendingLogout();

    submitLogout();

    userEvent.click(
      getNavigation().getByRole('link', {
        name: 'Venues'
      })
    );

    expect(window.location.pathname).toBe('/venues');

    expect(
      getNavigation().queryByRole('link', {
        name: 'Log In'
      })
    ).not.toBeInTheDocument();

    expect(
      getNavigation().queryByRole('link', {
        name: 'Sign Up'
      })
    ).not.toBeInTheDocument();

    expect(
      getNavigation().queryByRole('button', {
        name: /account for/i
      })
    ).not.toBeInTheDocument();

    expect(
      getNavigation().getByRole('status')
    ).toHaveTextContent(
      /Signing out|Checking session/
    );

    expect(logoutUser).toHaveBeenCalledTimes(1);

    await act(async () => {
      pendingLogout.resolve(logoutResponse);
    });

    await expectGuestNavigation();

    expect(window.location.pathname).toBe('/venues');

    expect(getCurrentUser).toHaveBeenCalledTimes(1);

    expect(logoutUser).toHaveBeenCalledTimes(1);
  });

  test('restores a guest session after logout and application remount', async () => {
    const { unmount } = await renderAuthenticatedApp();

    submitLogout();

    await expectGuestNavigation();

    unmount();

    await renderApp();

    await expectGuestNavigation();

    expect(getCurrentUser).toHaveBeenCalledTimes(2);

    expect(logoutUser).toHaveBeenCalledTimes(1);
  });

  test('allows the user to log in again after successful logout', async () => {
    await renderAuthenticatedApp();

    submitLogout();

    await expectGuestNavigation();

    userEvent.click(
      getNavigation().getByRole('link', {
        name: 'Log In'
      })
    );

    expect(window.location.pathname).toBe('/login');

    userEvent.type(
      screen.getByLabelText('Email address'),
      registrationData.email
    );

    userEvent.type(
      screen.getByLabelText('Password', {
        exact: true
      }),
      registrationData.password
    );

    userEvent.click(
      screen.getByRole('button', {
        name: 'Sign in'
      })
    );

    await waitFor(() => {
      expect(window.location.pathname).toBe('/');

      expect(
        getAccountButton()
      ).toBeInTheDocument();
    });

    expect(loginUser).toHaveBeenCalledTimes(1);

    expect(loginUser).toHaveBeenCalledWith({
      email: registrationData.email,
      password: registrationData.password
    });

    expect(logoutUser).toHaveBeenCalledTimes(1);
  });

  test('supports successful logout through the mobile navigation menu', async () => {
    await renderAuthenticatedApp();

    userEvent.click(
      screen.getByRole('button', {
        name: 'Open navigation menu'
      })
    );

    expect(
      screen.getByRole('navigation', {
        name: 'Main navigation'
      })
    ).toHaveClass('active');

    submitLogout();

    await expectGuestNavigation();

    expect(logoutUser).toHaveBeenCalledTimes(1);

    expect(window.location.pathname).toBe('/');

    expect(
      getNavigation().queryByRole('button', {
        name: 'Log out'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('navigation', {
        name: 'Main navigation'
      })
    ).toHaveClass('active');
  });
});