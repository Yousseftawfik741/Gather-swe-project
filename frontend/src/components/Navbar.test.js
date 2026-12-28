import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Navbar from './Navbar';
import { useAuth } from '../context/AuthContext';

jest.mock('../context/AuthContext', () => ({
  useAuth: jest.fn()
}));

const restoreSession = jest.fn();

const testUser = {
  id: 'customer-001',
  firstName: 'Gather',
  lastName: 'Tester',
  email: 'tester@example.com',
  role: 'CUSTOMER'
};

function mockAuth(overrides = {}) {
  useAuth.mockReturnValue({
    user: null,
    status: 'unauthenticated',
    isAuthenticated: false,
    isLoading: false,
    authError: null,
    restoreSession,
    ...overrides
  });
}

function mockAuthenticatedUser(overrides = {}) {
  mockAuth({
    user: testUser,
    status: 'authenticated',
    isAuthenticated: true,
    ...overrides
  });
}

function NavbarTestApp() {
  return (
    <MemoryRouter>
      <Navbar />
      <main>
        <h1>Gather homepage</h1>
        <section id="events">Event categories</section>
      </main>
    </MemoryRouter>
  );
}

function renderNavbar() {
  return render(<NavbarTestApp />);
}

function getAccountButton() {
  return screen.getByRole('button', {
    name: 'Account for Gather Tester'
  });
}

function getGuestButton() {
  return screen.getByRole('button', {
    name: 'Guest account'
  });
}

function openGuestPanel() {
  fireEvent.click(getGuestButton());
}

function getNavigation() {
  return screen.getByRole('navigation', {
    name: 'Main navigation'
  });
}

beforeEach(() => {
  jest.resetAllMocks();
  restoreSession.mockResolvedValue(null);
  mockAuth();
});

describe('Navbar guest navigation', () => {
  test('displays the existing public navigation links', () => {
    renderNavbar();

    const navigation = getNavigation();

    expect(within(navigation).getByRole('link', { name: 'Home' }))
      .toHaveAttribute('href', '/');

    expect(within(navigation).getByRole('link', { name: 'Events' }))
      .toHaveAttribute('href', '/#events');

    expect(within(navigation).getByRole('link', { name: 'Venues' }))
      .toHaveAttribute('href', '/venues');
  });

  test('displays login and registration links in the guest dropdown', () => {
    renderNavbar();

    expect(getGuestButton()).toHaveAttribute('aria-expanded', 'false');
    expect(getGuestButton()).toHaveTextContent('Guest');

    expect(screen.queryByRole('link', { name: 'Log In' }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Sign Up' }))
      .not.toBeInTheDocument();

    openGuestPanel();

    expect(getGuestButton()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Welcome to Gather')).toBeVisible();

    expect(screen.getByRole('link', { name: 'Log In' }))
      .toHaveAttribute('href', '/login');

    expect(screen.getByRole('link', { name: 'Sign Up' }))
      .toHaveAttribute('href', '/register');
  });

  test('does not display an authenticated account button for guests', () => {
    renderNavbar();

    expect(screen.queryByRole('button', { name: /^Account for/ }))
      .not.toBeInTheDocument();
  });

  test('closes the guest dropdown when its button is clicked again', () => {
    renderNavbar();
    openGuestPanel();
    fireEvent.click(getGuestButton());

    expect(getGuestButton()).toHaveAttribute('aria-expanded', 'false');

    expect(screen.queryByRole('link', { name: 'Log In' }))
      .not.toBeInTheDocument();
  });

  test('closes the guest dropdown on an outside pointer event', () => {
    renderNavbar();
    openGuestPanel();

    fireEvent.pointerDown(
      screen.getByRole('heading', { name: 'Gather homepage' })
    );

    expect(getGuestButton()).toHaveAttribute('aria-expanded', 'false');
  });

  test('closes the guest dropdown with Escape and restores focus', () => {
    renderNavbar();
    openGuestPanel();
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(getGuestButton()).toHaveAttribute('aria-expanded', 'false');
    expect(getGuestButton()).toHaveFocus();
  });

  test.each([
    ['Log In', '/login'],
    ['Sign Up', '/register']
  ])('closes both mobile menus after selecting %s', (label, destination) => {
    renderNavbar();

    fireEvent.click(
      screen.getByRole('button', { name: 'Open navigation menu' })
    );

    openGuestPanel();

    const link = within(getNavigation()).getByRole('link', {
      name: label
    });

    expect(link).toHaveAttribute('href', destination);
    fireEvent.click(link);

    expect(getGuestButton()).toHaveAttribute('aria-expanded', 'false');
    expect(getNavigation()).not.toHaveClass('active');
  });

  test('closes the guest dropdown when authentication is established', () => {
    const { rerender } = renderNavbar();

    openGuestPanel();

    mockAuthenticatedUser();
    rerender(<NavbarTestApp />);

    expect(screen.queryByRole('button', { name: 'Guest account' }))
      .not.toBeInTheDocument();

    expect(getAccountButton()).toHaveAttribute('aria-expanded', 'false');

    expect(screen.queryByRole('link', { name: 'Log In' }))
      .not.toBeInTheDocument();
  });
});

describe('Navbar authenticated navigation', () => {
  beforeEach(() => {
    mockAuthenticatedUser();
  });

  test('displays the authenticated account button', () => {
    renderNavbar();

    expect(getAccountButton()).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: 'Guest account' }))
      .not.toBeInTheDocument();

    expect(getAccountButton()).toHaveTextContent(testUser.firstName);
  });

  test('displays the correct avatar initial', () => {
    renderNavbar();

    expect(within(getAccountButton()).getByText('G', { exact: true }))
      .toBeInTheDocument();
  });

  test('hides guest authentication links', () => {
    renderNavbar();

    expect(screen.queryByRole('link', { name: 'Log In' }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Sign Up' }))
      .not.toBeInTheDocument();
  });

  test('keeps the public navigation links available', () => {
    renderNavbar();

    const navigation = getNavigation();

    ['Home', 'Events', 'Venues'].forEach((name) => {
      expect(within(navigation).getByRole('link', { name }))
        .toBeInTheDocument();
    });
  });

  test('keeps the account panel closed initially', () => {
    renderNavbar();

    expect(getAccountButton()).toHaveAttribute('aria-expanded', 'false');

    expect(document.getElementById('navbar-account-panel'))
      .not.toBeVisible();
  });

  test('opens the account panel and displays the user identity', () => {
    renderNavbar();

    expect(screen.queryByText(testUser.email)).not.toBeInTheDocument();

    fireEvent.click(getAccountButton());

    expect(screen.getByText(testUser.email)).toBeVisible();

    expect(getAccountButton()).toHaveAttribute('aria-expanded', 'true');

    expect(screen.getByText('Gather Tester')).toBeVisible();

    expect(screen.getByText('Customer')).toBeVisible();
  });

  test('closes the account panel when the button is clicked again', () => {
    renderNavbar();

    fireEvent.click(getAccountButton());
    fireEvent.click(getAccountButton());

    expect(getAccountButton()).toHaveAttribute('aria-expanded', 'false');

    expect(document.getElementById('navbar-account-panel'))
      .not.toBeVisible();
  });

  test('closes the account panel when clicking outside', () => {
    renderNavbar();

    fireEvent.click(getAccountButton());

    fireEvent.pointerDown(
      screen.getByRole('heading', { name: 'Gather homepage' })
    );

    expect(getAccountButton()).toHaveAttribute('aria-expanded', 'false');
  });

  test('keeps the account panel open when clicking inside it', () => {
    renderNavbar();

    fireEvent.click(getAccountButton());

    fireEvent.pointerDown(
      screen.getByText('Gather Tester')
    );

    expect(getAccountButton()).toHaveAttribute('aria-expanded', 'true');
  });

  test('closes the account panel with Escape and restores focus', () => {
    renderNavbar();

    const accountButton = getAccountButton();

    fireEvent.click(accountButton);

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(accountButton).toHaveAttribute('aria-expanded', 'false');

    expect(accountButton).toHaveFocus();
  });

  test('closes the account panel after selecting a navigation link', () => {
    renderNavbar();

    fireEvent.click(getAccountButton());

    fireEvent.click(
      within(getNavigation()).getByRole('link', { name: 'Venues' })
    );

    expect(getAccountButton()).toHaveAttribute('aria-expanded', 'false');
  });

  test.each([
    ['CUSTOMER', 'Customer'],
    ['PROVIDER', 'Provider'],
    ['ADMIN', 'Admin']
  ])('displays the %s role correctly', (role, label) => {
    mockAuthenticatedUser({
      user: {
        ...testUser,
        role
      }
    });

    renderNavbar();

    fireEvent.click(getAccountButton());

    expect(screen.getByText(label, { exact: true })).toBeVisible();
  });

  test('preserves customer account navigation without offering provider conversion', () => {
    renderNavbar();
    fireEvent.click(getAccountButton());

    expect(screen.getByRole('link', { name: 'My Account' }))
      .toHaveAttribute('href', '/account');

    expect(screen.queryByRole('link', { name: 'Become a provider' }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Provider account' }))
      .not.toBeInTheDocument();
  });

  test('preserves provider account navigation for providers', () => {
    mockAuthenticatedUser({
      user: {
        ...testUser,
        role: 'PROVIDER'
      }
    });

    renderNavbar();
    fireEvent.click(getAccountButton());

    expect(screen.getByRole('link', { name: 'Provider account' }))
      .toHaveAttribute('href', '/provider');

    expect(screen.queryByRole('link', { name: 'My Account' }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Become a provider' }))
      .not.toBeInTheDocument();
  });

  test('does not display customer or provider actions for administrators', () => {
    mockAuthenticatedUser({
      user: {
        ...testUser,
        role: 'ADMIN'
      }
    });

    renderNavbar();
    fireEvent.click(getAccountButton());

    expect(screen.queryByRole('link', { name: 'My Account' }))
      .not.toBeInTheDocument();

    expect(
      screen.queryByRole('link', {
        name: /provider account|become a provider/i
      })
    ).not.toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Admin Dashboard' }))
      .toHaveAttribute('href', '/admin');

    expect(screen.queryByRole('link', { name: 'My Events' }))
      .not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Log out' }))
      .toBeVisible();
  });

  test('displays a different user dynamically', () => {
    mockAuthenticatedUser({
      user: {
        ...testUser,
        firstName: 'Youssef',
        lastName: 'Tawfik'
      }
    });

    renderNavbar();

    const accountButton = screen.getByRole('button', {
      name: 'Account for Youssef Tawfik'
    });

    expect(accountButton).toHaveTextContent('Youssef');

    expect(within(accountButton).getByText('Y', { exact: true }))
      .toBeInTheDocument();

    fireEvent.click(accountButton);

    expect(screen.getByText('Youssef Tawfik')).toBeVisible();
  });
});

describe('Navbar session verification', () => {
  test('displays a loading indicator during session restoration', () => {
    mockAuth({
      status: 'loading',
      isLoading: true
    });

    renderNavbar();

    expect(screen.getByRole('status'))
      .toHaveTextContent('Checking session...');
  });

  test('hides authentication controls while checking the session', () => {
    mockAuth({
      status: 'loading',
      isLoading: true
    });

    renderNavbar();

    expect(screen.queryByRole('button', { name: 'Guest account' }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Log In' }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Sign Up' }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('button', { name: /^Account for/ }))
      .not.toBeInTheDocument();
  });

  test('displays the session verification error and retry button', () => {
    mockAuth({
      status: 'error',
      authError: 'Session verification unavailable'
    });

    renderNavbar();

    expect(screen.getByRole('status'))
      .toHaveTextContent('Session verification unavailable');

    expect(screen.getByRole('button', { name: 'Verify session' }))
      .toBeEnabled();
  });

  test('displays a fallback session error message', () => {
    mockAuth({
      status: 'error'
    });

    renderNavbar();

    expect(screen.getByRole('status'))
      .toHaveTextContent('Unable to verify your session.');
  });

  test('does not display guest links during an uncertain session', () => {
    mockAuth({
      status: 'error'
    });

    renderNavbar();

    expect(screen.queryByRole('button', { name: 'Guest account' }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Log In' }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Sign Up' }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('button', { name: /^Account for/ }))
      .not.toBeInTheDocument();
  });

  test('allows the user to retry session verification', () => {
    mockAuth({
      status: 'error'
    });

    renderNavbar();

    fireEvent.click(
      screen.getByRole('button', { name: 'Verify session' })
    );

    expect(restoreSession).toHaveBeenCalledTimes(1);
  });

  test('displays guest links after session restoration confirms a guest', () => {
    mockAuth({
      status: 'loading',
      isLoading: true
    });

    const { rerender } = renderNavbar();

    mockAuth();

    rerender(<NavbarTestApp />);

    expect(getGuestButton()).toHaveAttribute('aria-expanded', 'false');

    openGuestPanel();

    expect(screen.getByRole('link', { name: 'Log In' }))
      .toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Sign Up' }))
      .toBeInTheDocument();

    expect(screen.queryByText('Checking session...'))
      .not.toBeInTheDocument();
  });

  test('displays the account after session restoration confirms authentication', () => {
    mockAuth({
      status: 'loading',
      isLoading: true
    });

    const { rerender } = renderNavbar();

    mockAuthenticatedUser();

    rerender(<NavbarTestApp />);

    expect(getAccountButton()).toBeInTheDocument();

    expect(screen.queryByText('Checking session...'))
      .not.toBeInTheDocument();
  });

  test('clears the account panel when authentication is lost', () => {
    mockAuthenticatedUser();

    const { rerender } = renderNavbar();

    fireEvent.click(getAccountButton());

    mockAuth();

    rerender(<NavbarTestApp />);

    expect(getGuestButton()).toHaveAttribute('aria-expanded', 'false');

    openGuestPanel();

    expect(screen.queryByRole('button', { name: /^Account for/ }))
      .not.toBeInTheDocument();

    expect(screen.queryByText('Gather Tester'))
      .not.toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Log In' }))
      .toBeInTheDocument();

    mockAuthenticatedUser();

    rerender(<NavbarTestApp />);

    expect(getAccountButton()).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('Navbar mobile menu behavior', () => {
  test('opens the mobile navigation menu', () => {
    renderNavbar();

    fireEvent.click(
      screen.getByRole('button', { name: 'Open navigation menu' })
    );

    expect(
      screen.getByRole('button', { name: 'Close navigation menu' })
    ).toHaveAttribute('aria-expanded', 'true');

    expect(getNavigation()).toHaveClass('active');
  });

  test('closes the mobile navigation menu', () => {
    renderNavbar();

    fireEvent.click(
      screen.getByRole('button', { name: 'Open navigation menu' })
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Close navigation menu' })
    );

    expect(
      screen.getByRole('button', { name: 'Open navigation menu' })
    ).toHaveAttribute('aria-expanded', 'false');

    expect(getNavigation()).not.toHaveClass('active');
  });

  test('includes the authenticated account control in the mobile menu', () => {
    mockAuthenticatedUser();

    renderNavbar();

    fireEvent.click(
      screen.getByRole('button', { name: 'Open navigation menu' })
    );

    expect(
      within(getNavigation()).getByRole('button', {
        name: 'Account for Gather Tester'
      })
    ).toBeInTheDocument();

    expect(
      within(getNavigation()).queryByRole('link', {
        name: 'Log In'
      })
    ).not.toBeInTheDocument();
  });

  test('closes the account panel when closing the mobile navigation menu', () => {
    mockAuthenticatedUser();

    renderNavbar();

    fireEvent.click(
      screen.getByRole('button', { name: 'Open navigation menu' })
    );

    fireEvent.click(getAccountButton());

    expect(getAccountButton()).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(
      screen.getByRole('button', { name: 'Close navigation menu' })
    );

    expect(getAccountButton()).toHaveAttribute('aria-expanded', 'false');

    expect(getNavigation()).not.toHaveClass('active');
  });

  test('closes both menus after selecting a public navigation link', () => {
    mockAuthenticatedUser();

    renderNavbar();

    fireEvent.click(
      screen.getByRole('button', { name: 'Open navigation menu' })
    );

    fireEvent.click(getAccountButton());

    fireEvent.click(
      within(getNavigation()).getByRole('link', { name: 'Venues' })
    );

    expect(getNavigation()).not.toHaveClass('active');

    expect(getAccountButton()).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('Navbar logout behavior', () => {
  const logout = jest.fn();

  function openAccountPanel() {
    fireEvent.click(getAccountButton());
  }

  function getLogoutButton() {
    return screen.getByRole('button', {
      name: 'Log out'
    });
  }

  function createLogoutRequest() {
    let resolve;
    let reject;

    const promise = new Promise((resolvePromise, rejectPromise) => {
      resolve = resolvePromise;
      reject = rejectPromise;
    });

    return {
      promise,
      resolve,
      reject
    };
  }

  beforeEach(() => {
    logout.mockResolvedValue({
      success: true,
      message: 'Logout successful'
    });
  });

  test('does not display logout for unauthenticated users', () => {
    mockAuth({ logout });

    renderNavbar();

    expect(screen.queryByRole('button', { name: 'Log out' }))
      .not.toBeInTheDocument();

    expect(logout).not.toHaveBeenCalled();
  });

  test('keeps logout hidden when the account panel is closed', () => {
    mockAuthenticatedUser({ logout });

    renderNavbar();

    expect(screen.queryByRole('button', { name: 'Log out' }))
      .not.toBeInTheDocument();

    expect(
      within(
        document.getElementById('navbar-account-panel')
      ).getByText('Log out')
    ).not.toBeVisible();
  });

  test('displays logout inside the open account panel', () => {
    mockAuthenticatedUser({ logout });

    renderNavbar();

    openAccountPanel();

    const panel = document.getElementById(
      'navbar-account-panel'
    );

    expect(within(panel).getByRole('button', { name: 'Log out' }))
      .toBeVisible();

    expect(getLogoutButton()).toBeEnabled();
  });

  test('calls the authentication logout function', async () => {
    mockAuthenticatedUser({ logout });

    renderNavbar();

    openAccountPanel();

    fireEvent.click(getLogoutButton());

    await screen.findByRole('button', {
      name: 'Account for Gather Tester'
    });

    expect(logout).toHaveBeenCalledTimes(1);
  });

  test('displays a signing out indicator while logout is pending', async () => {
    const request = createLogoutRequest();

    logout.mockReturnValueOnce(request.promise);

    mockAuthenticatedUser({ logout });

    renderNavbar();

    openAccountPanel();

    fireEvent.click(getLogoutButton());

    expect(screen.getByRole('status'))
      .toHaveTextContent('Signing out...');

    expect(screen.queryByRole('button', { name: 'Log out' }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('button', { name: 'Guest account' }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Log In' }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Sign Up' }))
      .not.toBeInTheDocument();

    await act(async () => {
      request.resolve({
        success: true
      });
    });
  });

  test('prevents repeated logout requests while logout is pending', async () => {
    const request = createLogoutRequest();

    logout.mockReturnValueOnce(request.promise);

    mockAuthenticatedUser({ logout });

    renderNavbar();

    openAccountPanel();

    const logoutButton = getLogoutButton();

    act(() => {
      logoutButton.click();
      logoutButton.click();
      logoutButton.click();
    });

    expect(logout).toHaveBeenCalledTimes(1);

    expect(screen.getByRole('status'))
      .toHaveTextContent('Signing out...');

    await act(async () => {
      request.resolve({
        success: true
      });
    });

    expect(logout).toHaveBeenCalledTimes(1);
  });

  test('closes the account panel after logout resolves', async () => {
    mockAuthenticatedUser({ logout });

    renderNavbar();

    openAccountPanel();

    fireEvent.click(getLogoutButton());

    await screen.findByRole('button', {
      name: 'Account for Gather Tester'
    });

    await waitFor(() => {
      expect(getAccountButton()).toHaveAttribute(
        'aria-expanded',
        'false'
      );
    });

    expect(document.getElementById('navbar-account-panel'))
      .not.toBeVisible();
  });

  test('displays guest navigation after the authentication state becomes unauthenticated', async () => {
    mockAuthenticatedUser({ logout });

    const { rerender } = renderNavbar();

    openAccountPanel();

    fireEvent.click(getLogoutButton());

    await screen.findByRole('button', {
      name: 'Account for Gather Tester'
    });

    mockAuth({ logout });

    rerender(<NavbarTestApp />);

    expect(getGuestButton()).toHaveAttribute('aria-expanded', 'false');

    openGuestPanel();

    expect(screen.getByRole('link', { name: 'Log In' }))
      .toBeVisible();

    expect(screen.getByRole('link', { name: 'Sign Up' }))
      .toBeVisible();

    expect(screen.queryByRole('button', { name: /^Account for/ }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('button', { name: 'Log out' }))
      .not.toBeInTheDocument();
  });

  test('displays a verification error after an uncertain logout', async () => {
    logout.mockRejectedValueOnce(
      new Error('Connection unavailable')
    );

    mockAuthenticatedUser({ logout });

    const { rerender } = renderNavbar();

    openAccountPanel();

    fireEvent.click(getLogoutButton());

    await screen.findByRole('button', {
      name: 'Account for Gather Tester'
    });

    mockAuth({
      logout,
      status: 'error',
      errorSource: 'logout',
      authError: 'Connection unavailable'
    });

    rerender(<NavbarTestApp />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Unable to confirm that you have signed out. Please verify your session.'
    );

    expect(screen.getByRole('button', { name: 'Verify session' }))
      .toBeEnabled();

    expect(screen.queryByRole('button', { name: 'Guest account' }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Log In' }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Sign Up' }))
      .not.toBeInTheDocument();
  });

  test('allows session verification after an uncertain logout', () => {
    mockAuth({
      logout,
      status: 'error',
      errorSource: 'logout'
    });

    renderNavbar();

    fireEvent.click(
      screen.getByRole('button', { name: 'Verify session' })
    );

    expect(restoreSession).toHaveBeenCalledTimes(1);

    expect(logout).not.toHaveBeenCalled();
  });

  test('restores the account control when verification confirms authentication', () => {
    mockAuth({
      logout,
      status: 'error',
      errorSource: 'logout'
    });

    const { rerender } = renderNavbar();

    fireEvent.click(
      screen.getByRole('button', { name: 'Verify session' })
    );

    mockAuthenticatedUser({ logout });

    rerender(<NavbarTestApp />);

    expect(getAccountButton()).toBeVisible();

    expect(getAccountButton()).toHaveAttribute('aria-expanded', 'false');

    expect(screen.queryByRole('button', { name: 'Verify session' }))
      .not.toBeInTheDocument();

    openAccountPanel();

    expect(getLogoutButton()).toBeEnabled();
  });

  test('supports logout through the mobile navigation menu', async () => {
    mockAuthenticatedUser({ logout });

    const { rerender } = renderNavbar();

    fireEvent.click(
      screen.getByRole('button', { name: 'Open navigation menu' })
    );

    expect(getNavigation()).toHaveClass('active');

    openAccountPanel();

    fireEvent.click(
      within(getNavigation()).getByRole('button', {
        name: 'Log out'
      })
    );

    await screen.findByRole('button', {
      name: 'Account for Gather Tester'
    });

    expect(logout).toHaveBeenCalledTimes(1);

    mockAuth({ logout });

    rerender(<NavbarTestApp />);

    expect(getGuestButton()).toHaveAttribute('aria-expanded', 'false');

    openGuestPanel();

    expect(
      within(getNavigation()).getByRole('link', {
        name: 'Log In'
      })
    ).toBeInTheDocument();

    expect(
      within(getNavigation()).getByRole('link', {
        name: 'Sign Up'
      })
    ).toBeInTheDocument();

    expect(
      within(getNavigation()).queryByRole('button', {
        name: /^Account for/
      })
    ).not.toBeInTheDocument();
  });
});
