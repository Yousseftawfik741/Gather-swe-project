import {
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';

import App from '../App';

import {
  AuthApiError,
  getCurrentUser,
  loginUser,
  registerUser,
  logoutUser
} from '../services/authService';

jest.mock('../services/authService', () => ({
  ...jest.requireActual('../services/authService'),
  getCurrentUser: jest.fn(),
  loginUser: jest.fn(),
  registerUser: jest.fn(),
  logoutUser: jest.fn()
}));

const customer = {
  id: 'customer-account-001',
  firstName: 'Gather',
  lastName: 'Customer',
  email: 'customer@example.com',
  role: 'CUSTOMER'
};

function buildResponse(user = customer) {
  return {
    success: true,
    data: {
      user
    }
  };
}

async function renderAccountApp(path = '/account') {
  window.history.replaceState({}, '', path);

  render(<App />);

  await waitFor(() => {
    expect(
      screen.queryByText(
        /^(Checking session\.\.\.|Checking your session)$/i
      )
    ).not.toBeInTheDocument();
  });
}

beforeEach(() => {
  jest.resetAllMocks();

  window.history.replaceState({}, '', '/');

  getCurrentUser.mockResolvedValue(
    buildResponse()
  );

  loginUser.mockResolvedValue(buildResponse());
  registerUser.mockResolvedValue(buildResponse());

  logoutUser.mockResolvedValue({
    success: true
  });
});

describe('Customer account management', () => {
  test('renders the authenticated customer account', async () => {
    await renderAccountApp();

    expect(
      await screen.findByRole('heading', {
        name: 'My account'
      })
    ).toBeInTheDocument();

    expect(window.location.pathname).toBe('/account');
  });

  test('displays the authenticated customer name', async () => {
    await renderAccountApp();

    const main = screen.getByRole('main');

    expect(
      within(main).getByRole('heading', {
        name: 'Gather Customer'
      })
    ).toBeInTheDocument();
  });

  test('displays the customer email address', async () => {
    await renderAccountApp();

    const main = screen.getByRole('main');

    expect(
      within(main).getAllByText(customer.email)
    ).toHaveLength(2);
  });

  test('displays the account information labels', async () => {
    await renderAccountApp();

    const main = screen.getByRole('main');

    [
      'First name',
      'Last name',
      'Email address',
      'Account type'
    ].forEach((label) => {
      expect(
        within(main).getByText(label)
      ).toBeInTheDocument();
    });
  });

  test('does not display the internal customer identifier', async () => {
    await renderAccountApp();

    expect(
      screen.queryByText(customer.id)
    ).not.toBeInTheDocument();
  });

  test('displays the correct customer initials', async () => {
    await renderAccountApp();

    expect(
      within(
        screen.getByRole('main')
      ).getByText('GC')
    ).toBeInTheDocument();
  });

  test('displays another authenticated customer dynamically', async () => {
    getCurrentUser.mockResolvedValue(
      buildResponse({
        ...customer,
        firstName: 'Another',
        lastName: 'Member',
        email: 'another@example.com'
      })
    );

    await renderAccountApp();

    expect(
      screen.getByRole('heading', {
        name: 'Another Member'
      })
    ).toBeInTheDocument();

    expect(
      within(
        screen.getByRole('main')
      ).queryByText(customer.email)
    ).not.toBeInTheDocument();
  });

  test('handles empty name fields safely', async () => {
    getCurrentUser.mockResolvedValue(
      buildResponse({
        ...customer,
        firstName: '',
        lastName: ''
      })
    );

    await renderAccountApp();

    expect(
      screen.getByRole('heading', {
        name: 'Customer',
        exact: true
      })
    ).toBeInTheDocument();

    expect(
      screen.getAllByText('Not provided')
    ).toHaveLength(2);
  });

  test('provides access to existing events', async () => {
    await renderAccountApp();

    expect(
      screen.getByRole('link', {
        name: /view events/i
      })
    ).toHaveAttribute('href', '/my-events');
  });

  test('provides access to the event builder', async () => {
    await renderAccountApp();

    expect(
      screen.getByRole('link', {
        name: /create event/i
      })
    ).toHaveAttribute('href', '/event-builder');
  });

  test('provides access to the venues marketplace', async () => {
    await renderAccountApp();

    expect(
      within(
        screen.getByRole('main')
      ).getByRole('link', {
        name: /explore venues/i
      })
    ).toHaveAttribute('href', '/venues');
  });

  test('redirects unauthenticated visitors to login', async () => {
    getCurrentUser.mockRejectedValue(
      new AuthApiError(
        'Authentication required',
        401
      )
    );

    await renderAccountApp();

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });

    expect(
      screen.queryByRole('heading', {
        name: 'My account'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText(customer.email)
    ).not.toBeInTheDocument();
  });

  test('does not display account information when session verification fails', async () => {
    getCurrentUser.mockRejectedValue(
      new AuthApiError(
        'Connection unavailable',
        0
      )
    );

    await renderAccountApp();

    expect(
      screen.getByRole('heading', {
        name: 'Unable to verify your session'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByText(customer.email)
    ).not.toBeInTheDocument();
  });

  test('allows session verification to be retried', async () => {
    getCurrentUser.mockRejectedValueOnce(
      new AuthApiError(
        'Connection unavailable',
        0
      )
    );

    await renderAccountApp();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Try again'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'My account'
      })
    ).toBeInTheDocument();
  });

  test.each([
    'PROVIDER',
    'ADMIN'
  ])('prevents %s accounts from opening the customer account page', async (role) => {
    getCurrentUser.mockResolvedValue(
      buildResponse({
        ...customer,
        role
      })
    );

    await renderAccountApp();

    expect(
      screen.getByRole('heading', {
        name: 'Access denied'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'My account'
      })
    ).not.toBeInTheDocument();
  });

  test('opens the account page from the Navbar dropdown', async () => {
    await renderAccountApp('/');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Account for Gather Customer'
      })
    );

    fireEvent.click(
      screen.getByRole('link', {
        name: 'My Account'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'My account'
      })
    ).toBeInTheDocument();

    expect(window.location.pathname).toBe('/account');
  });

  test('identifies the active account navigation link', async () => {
    await renderAccountApp();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Account for Gather Customer'
      })
    );

    expect(
      screen.getByRole('link', {
        name: 'My Account'
      })
    ).toHaveAttribute('aria-current', 'page');
  });

  test('does not expose account navigation to guests', async () => {
    getCurrentUser.mockRejectedValue(
      new AuthApiError(
        'Authentication required',
        401
      )
    );

    await renderAccountApp('/');

    expect(
      screen.queryByRole('link', {
        name: 'My Account'
      })
    ).not.toBeInTheDocument();
  });

  test.each([
    'PROVIDER',
    'ADMIN'
  ])('does not display customer account navigation for %s', async (role) => {
    getCurrentUser.mockResolvedValue(
      buildResponse({
        ...customer,
        role
      })
    );

    await renderAccountApp('/');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Account for Gather Customer'
      })
    );

    expect(
      screen.queryByRole('link', {
        name: 'My Account'
      })
    ).not.toBeInTheDocument();
  });

  test('removes private account information after logout', async () => {
    await renderAccountApp();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Account for Gather Customer'
      })
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Log out'
      })
    );

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });

    expect(logoutUser).toHaveBeenCalledTimes(1);

    expect(
      screen.queryByText(customer.email)
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'My account'
      })
    ).not.toBeInTheDocument();
  });
});