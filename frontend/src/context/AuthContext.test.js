describe('AuthContext expired session handling', () => {
  test('detects an expired session when the window regains focus', async () => {
    getCurrentUser.mockResolvedValue(userResponse);

    const { result } = renderAuth();

    await waitForStatus(result, 'authenticated');

    getCurrentUser.mockRejectedValue(
      unauthorizedError()
    );

    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

    await waitForStatus(result, 'unauthenticated');

    expect(result.current.user).toBeNull();
    expect(getCurrentUser).toHaveBeenCalledTimes(2);
  });

  test('does not revalidate a guest session on window focus', async () => {
    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

    expect(getCurrentUser).toHaveBeenCalledTimes(1);
  });

  test('keeps protected forms mounted while checking focus', async () => {
    getCurrentUser.mockResolvedValue(userResponse);
    const { result } = renderAuth();
    await waitForStatus(result, 'authenticated');
    getCurrentUser.mockImplementationOnce(() => new Promise(() => {}));
    act(() => { window.dispatchEvent(new Event('focus')); });
    expect(result.current.status).toBe('authenticated');
    expect(getCurrentUser).toHaveBeenCalledTimes(2);
  });

  test('preserves authentication when focus verification succeeds', async () => {
    getCurrentUser.mockResolvedValue(userResponse);

    const { result } = renderAuth();

    await waitForStatus(result, 'authenticated');

    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

    await waitForStatus(result, 'authenticated');

    expect(result.current.user).toEqual(testUser);
    expect(getCurrentUser).toHaveBeenCalledTimes(2);
  });

  test('distinguishes a focus verification failure from confirmed expiration', async () => {
    getCurrentUser.mockResolvedValue(userResponse);

    const { result } = renderAuth();

    await waitForStatus(result, 'authenticated');

    getCurrentUser.mockRejectedValue(
      new AuthApiError('Connection unavailable', 0)
    );

    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

    await waitForStatus(result, 'authenticated');
    expect(result.current.user).toEqual(testUser);
    expect(result.current.isAuthenticated).toBe(true);
  });

  test('revalidates the session after a protected request returns 401', async () => {
    getCurrentUser.mockResolvedValue(userResponse);

    const { result } = renderAuth();

    await waitForStatus(result, 'authenticated');

    const error = unauthorizedError();

    getCurrentUser.mockRejectedValue(error);

    await act(async () => {
      await expect(
        result.current.runProtectedRequest(
          () => Promise.reject(error)
        )
      ).rejects.toBe(error);
    });

    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.user).toBeNull();
  });

  test.each([403, 500, 0])(
    'does not invalidate authentication after protected request status %i',
    async (status) => {
      getCurrentUser.mockResolvedValue(userResponse);

      const { result } = renderAuth();

      await waitForStatus(result, 'authenticated');

      const error = new AuthApiError(
        'Request failed',
        status
      );

      await act(async () => {
        await expect(
          result.current.runProtectedRequest(
            () => Promise.reject(error)
          )
        ).rejects.toBe(error);
      });

      expect(result.current.status).toBe('authenticated');
      expect(result.current.user).toEqual(testUser);
      expect(getCurrentUser).toHaveBeenCalledTimes(1);
    }
  );

  test('returns successful protected request responses', async () => {
    getCurrentUser.mockResolvedValue(userResponse);

    const { result } = renderAuth();

    await waitForStatus(result, 'authenticated');

    const response = { success: true };

    await expect(
      result.current.runProtectedRequest(
        () => Promise.resolve(response)
      )
    ).resolves.toEqual(response);

    expect(getCurrentUser).toHaveBeenCalledTimes(1);
  });

  test('ignores an outdated protected request failure after a new login', async () => {
    getCurrentUser.mockResolvedValue(userResponse);

    const { result } = renderAuth();

    await waitForStatus(result, 'authenticated');

    const request = createDeferred();
    const error = unauthorizedError();

    const pendingRequest =
      result.current.runProtectedRequest(
        () => request.promise
      );

    const rejection = expect(
      pendingRequest
    ).rejects.toBe(error);

    await act(async () => {
      await result.current.logout();
      await result.current.login(credentials);
    });

    await act(async () => {
      request.reject(error);
      await rejection;
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(testUser);
    expect(getCurrentUser).toHaveBeenCalledTimes(1);
  });
});
import {
  act,
  renderHook,
  waitFor
} from '@testing-library/react';

import { AuthProvider, useAuth } from './AuthContext';

import {
  AuthApiError,
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser
} from '../services/authService';

jest.mock('../services/authService', () => ({
  ...jest.requireActual('../services/authService'),
  getCurrentUser: jest.fn(),
  loginUser: jest.fn(),
  logoutUser: jest.fn(),
  registerUser: jest.fn()
}));

const testUser = {
  id: 'customer-001',
  firstName: 'Gather',
  lastName: 'Tester',
  email: 'tester@example.com',
  role: 'CUSTOMER'
};

const credentials = {
  email: 'tester@example.com',
  password: 'TestPassword123!'
};

const registrationData = {
  firstName: testUser.firstName,
  lastName: testUser.lastName,
  email: testUser.email,
  password: credentials.password
};

const userResponse = {
  success: true,
  data: {
    user: testUser
  }
};

const logoutResponse = {
  success: true,
  message: 'Logout successful'
};

function wrapper({ children }) {
  return <AuthProvider>{children}</AuthProvider>;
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

function unauthorizedError() {
  return new AuthApiError(
    'Authentication required',
    401
  );
}

function renderAuth(options = {}) {
  return renderHook(() => useAuth(), {
    wrapper,
    ...options
  });
}

async function waitForStatus(result, status) {
  await waitFor(() => {
    expect(result.current.status).toBe(status);
  });
}

beforeEach(() => {
  jest.resetAllMocks();

  getCurrentUser.mockRejectedValue(
    unauthorizedError()
  );

  loginUser.mockResolvedValue(userResponse);
  logoutUser.mockResolvedValue(logoutResponse);
  registerUser.mockResolvedValue(userResponse);
});

describe('AuthContext', () => {
  test('starts in the authentication loading state', async () => {
    const request = createDeferred();

    getCurrentUser.mockReturnValue(request.promise);

    const { result } = renderAuth();

    expect(result.current.status).toBe('loading');
    expect(result.current.isLoading).toBe(true);
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();

    await act(async () => {
      request.resolve(userResponse);
    });

    expect(result.current.status).toBe('authenticated');
  });

  test('restores an authenticated user session', async () => {
    getCurrentUser.mockResolvedValue(userResponse);

    const { result } = renderAuth();

    await waitForStatus(result, 'authenticated');

    expect(result.current.user).toEqual(testUser);
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
  });

  test('handles an unauthenticated session', async () => {
    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  test('distinguishes a network failure from an unauthorized session', async () => {
    getCurrentUser.mockRejectedValue(
      new AuthApiError(
        'Unable to connect to Gather.',
        0
      )
    );

    const { result } = renderAuth();

    await waitForStatus(result, 'error');

    expect(result.current.authError).toBe(
      'Unable to connect to Gather.'
    );

    expect(result.current.errorSource).toBe('session');
    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  test('handles a server failure during session restoration', async () => {
    getCurrentUser.mockRejectedValue(
      new AuthApiError('Internal server error', 500)
    );

    const { result } = renderAuth();

    await waitForStatus(result, 'error');

    expect(result.current.authError).toBe(
      'Internal server error'
    );

    expect(result.current.errorSource).toBe('session');
    expect(result.current.isAuthenticated).toBe(false);
  });

  test('rejects an invalid authentication response', async () => {
    getCurrentUser.mockResolvedValue({
      success: true,
      data: {
        user: {
          id: 'invalid-user'
        }
      }
    });

    const { result } = renderAuth();

    await waitForStatus(result, 'error');

    expect(result.current.user).toBeNull();

    expect(result.current.authError).toBe(
      'An invalid authentication response was received.'
    );

    expect(result.current.errorSource).toBe('session');
  });

  test('updates the global authentication state after successful login', async () => {
    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    await act(async () => {
      await result.current.login(credentials);
    });

    expect(loginUser).toHaveBeenCalledWith(credentials);
    expect(result.current.user).toEqual(testUser);
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.status).toBe('authenticated');
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
  });

  test('handles incorrect login credentials', async () => {
    loginUser.mockRejectedValue(
      new AuthApiError(
        'Invalid email or password',
        401
      )
    );

    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    await act(async () => {
      await expect(
        result.current.login(credentials)
      ).rejects.toThrow(
        'Invalid email or password'
      );
    });

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.status).toBe('unauthenticated');

    expect(result.current.authError).toBe(
      'Invalid email or password'
    );

    expect(result.current.errorSource).toBe('login');
  });

  test('clears the global authentication state after successful logout', async () => {
    getCurrentUser.mockResolvedValue(userResponse);

    const { result } = renderAuth();

    await waitForStatus(result, 'authenticated');

    await act(async () => {
      await result.current.logout();
    });

    expect(logoutUser).toHaveBeenCalledTimes(1);
    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
  });

  test('does not report successful logout when the request fails', async () => {
    getCurrentUser.mockResolvedValue(userResponse);

    logoutUser.mockRejectedValue(
      new AuthApiError(
        'Unable to confirm logout.',
        0
      )
    );

    const { result } = renderAuth();

    await waitForStatus(result, 'authenticated');

    await act(async () => {
      await expect(
        result.current.logout()
      ).rejects.toThrow(
        'Unable to confirm logout.'
      );
    });

    expect(result.current.status).toBe('error');
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();

    expect(result.current.authError).toBe(
      'Unable to confirm logout.'
    );

    expect(result.current.errorSource).toBe('logout');
  });

  test('restores the session after a successful retry', async () => {
    getCurrentUser.mockRejectedValueOnce(
      new AuthApiError(
        'Connection unavailable',
        0
      )
    );

    const { result } = renderAuth();

    await waitForStatus(result, 'error');

    expect(result.current.errorSource).toBe('session');

    getCurrentUser.mockResolvedValue(userResponse);

    let restoredUser;

    await act(async () => {
      restoredUser =
        await result.current.restoreSession();
    });

    expect(restoredUser).toEqual(testUser);
    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(testUser);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
  });

  test('prevents an outdated session request from overwriting successful login', async () => {
    const oldRequest = createDeferred();

    getCurrentUser.mockReturnValue(
      oldRequest.promise
    );

    const { result } = renderAuth();

    await act(async () => {
      await result.current.login(credentials);
    });

    expect(result.current.isAuthenticated).toBe(true);

    await act(async () => {
      oldRequest.reject(unauthorizedError());
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(testUser);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
  });

  test('prevents concurrent authentication mutations', async () => {
    const loginRequest = createDeferred();

    loginUser.mockReturnValue(loginRequest.promise);

    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    let pendingLogin;

    act(() => {
      pendingLogin =
        result.current.login(credentials);
    });

    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      await expect(
        result.current.login(credentials)
      ).rejects.toThrow(
        'An authentication request is already in progress.'
      );

      await expect(
        result.current.logout()
      ).rejects.toThrow(
        'An authentication request is already in progress.'
      );
    });

    expect(loginUser).toHaveBeenCalledTimes(1);
    expect(logoutUser).not.toHaveBeenCalled();

    await act(async () => {
      loginRequest.resolve(userResponse);
      await pendingLogin;
    });

    expect(result.current.isAuthenticated).toBe(true);
  });

  test('restores authentication correctly under React StrictMode', async () => {
    const firstRequest = createDeferred();

    getCurrentUser
      .mockReturnValueOnce(firstRequest.promise)
      .mockResolvedValue(userResponse);

    const { result } = renderAuth({
      reactStrictMode: true
    });

    expect(getCurrentUser).toHaveBeenCalledTimes(2);

    await waitForStatus(result, 'authenticated');

    await act(async () => {
      firstRequest.reject(unauthorizedError());
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(testUser);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
  });

  test('invalidates an authenticated session when restoration returns 401', async () => {
    getCurrentUser.mockResolvedValue(userResponse);

    const { result } = renderAuth();

    await waitForStatus(result, 'authenticated');

    getCurrentUser.mockRejectedValue(
      unauthorizedError()
    );

    await act(async () => {
      await result.current.restoreSession();
    });

    expect(result.current.user).toBeNull();
    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
  });

  test('requires useAuth to be used within AuthProvider', () => {
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    try {
      expect(() => {
        renderHook(() => useAuth());
      }).toThrow(
        'useAuth must be used within an AuthProvider.'
      );
    } finally {
      consoleError.mockRestore();
    }
  });
});

describe('AuthContext authentication error classification', () => {
  test('classifies a login network failure as an uncertain login', async () => {
    loginUser.mockRejectedValueOnce(
      new AuthApiError(
        'Login connection unavailable.',
        0
      )
    );

    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    await act(async () => {
      await expect(
        result.current.login(credentials)
      ).rejects.toThrow(
        'Login connection unavailable.'
      );
    });

    expect(result.current.status).toBe('error');
    expect(result.current.errorSource).toBe('login');

    expect(result.current.authError).toBe(
      'Login connection unavailable.'
    );

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.isLoading).toBe(false);
  });

  test('classifies a login server failure as an uncertain login', async () => {
    loginUser.mockRejectedValueOnce(
      new AuthApiError(
        'Internal server error',
        500
      )
    );

    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    await act(async () => {
      await expect(
        result.current.login(credentials)
      ).rejects.toThrow(
        'Internal server error'
      );
    });

    expect(result.current.status).toBe('error');
    expect(result.current.errorSource).toBe('login');

    expect(result.current.authError).toBe(
      'Internal server error'
    );

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  test('keeps invalid login data in the unauthenticated state', async () => {
    loginUser.mockRejectedValueOnce(
      new AuthApiError(
        'Invalid login data',
        400
      )
    );

    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    await act(async () => {
      await expect(
        result.current.login(credentials)
      ).rejects.toThrow(
        'Invalid login data'
      );
    });

    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.errorSource).toBe('login');

    expect(result.current.authError).toBe(
      'Invalid login data'
    );

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  test('clears previous login errors when a new login begins and succeeds', async () => {
    loginUser.mockRejectedValueOnce(
      new AuthApiError(
        'Connection unavailable',
        0
      )
    );

    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    await act(async () => {
      await expect(
        result.current.login(credentials)
      ).rejects.toThrow(
        'Connection unavailable'
      );
    });

    expect(result.current.errorSource).toBe('login');
    expect(result.current.status).toBe('error');

    const retryRequest = createDeferred();

    loginUser.mockReturnValueOnce(
      retryRequest.promise
    );

    let pendingLogin;

    act(() => {
      pendingLogin =
        result.current.login(credentials);
    });

    expect(result.current.status).toBe('loading');
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();

    await act(async () => {
      retryRequest.resolve(userResponse);
      await pendingLogin;
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(testUser);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
    expect(loginUser).toHaveBeenCalledTimes(2);
  });

  test('clears previous session errors when verification confirms a guest session', async () => {
    getCurrentUser.mockRejectedValueOnce(
      new AuthApiError(
        'Session verification unavailable',
        0
      )
    );

    const { result } = renderAuth();

    await waitForStatus(result, 'error');

    expect(result.current.errorSource).toBe('session');

    const retryRequest = createDeferred();

    getCurrentUser.mockReturnValueOnce(
      retryRequest.promise
    );

    let pendingRestore;

    act(() => {
      pendingRestore =
        result.current.restoreSession();
    });

    expect(result.current.status).toBe('loading');
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();

    await act(async () => {
      retryRequest.reject(unauthorizedError());

      expect(
        await pendingRestore
      ).toBeNull();
    });

    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
    expect(getCurrentUser).toHaveBeenCalledTimes(2);
  });

  test('recovers authentication state after an uncertain logout', async () => {
    getCurrentUser.mockResolvedValue(userResponse);

    logoutUser.mockRejectedValueOnce(
      new AuthApiError(
        'Unable to confirm logout.',
        0
      )
    );

    const { result } = renderAuth();

    await waitForStatus(result, 'authenticated');

    await act(async () => {
      await expect(
        result.current.logout()
      ).rejects.toThrow(
        'Unable to confirm logout.'
      );
    });

    expect(result.current.status).toBe('error');
    expect(result.current.errorSource).toBe('logout');
    expect(result.current.user).toBeNull();

    await act(async () => {
      await result.current.restoreSession();
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(testUser);
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
  });

  test('ignores a stale successful session response after logout', async () => {
    getCurrentUser.mockResolvedValue(userResponse);

    const { result } = renderAuth();

    await waitForStatus(result, 'authenticated');

    const oldRequest = createDeferred();

    getCurrentUser.mockReturnValueOnce(
      oldRequest.promise
    );

    let pendingRestore;

    act(() => {
      pendingRestore =
        result.current.restoreSession();
    });

    expect(result.current.status).toBe('loading');

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.user).toBeNull();

    await act(async () => {
      oldRequest.resolve(userResponse);

      expect(
        await pendingRestore
      ).toBeNull();
    });

    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
  });

  test('prevents session restoration during an active authentication mutation', async () => {
    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    const loginRequest = createDeferred();

    loginUser.mockReturnValueOnce(
      loginRequest.promise
    );

    let pendingLogin;

    act(() => {
      pendingLogin =
        result.current.login(credentials);
    });

    expect(result.current.status).toBe('loading');

    await act(async () => {
      expect(
        await result.current.restoreSession()
      ).toBeNull();
    });

    expect(getCurrentUser).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('loading');

    await act(async () => {
      loginRequest.resolve(userResponse);
      await pendingLogin;
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(testUser);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
  });
});

describe('AuthContext registration integration', () => {
  test('authenticates the customer immediately after successful registration', async () => {
    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    await act(async () => {
      expect(
        await result.current.register(registrationData)
      ).toEqual(userResponse);
    });

    expect(registerUser).toHaveBeenCalledTimes(1);
    expect(registerUser).toHaveBeenCalledWith(registrationData);
    expect(loginUser).not.toHaveBeenCalled();
    expect(result.current.user).toEqual(testUser);
    expect(result.current.status).toBe('authenticated');
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
  });

  test('exposes the loading state while registration is pending', async () => {
    const request = createDeferred();

    registerUser.mockReturnValueOnce(request.promise);

    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    let pendingRegistration;

    act(() => {
      pendingRegistration =
        result.current.register(registrationData);
    });

    expect(result.current.status).toBe('loading');
    expect(result.current.isLoading).toBe(true);
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();

    await act(async () => {
      request.resolve(userResponse);
      await pendingRegistration;
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(testUser);
  });

  test.each([
    [400, 'Invalid registration data'],
    [409, 'Email already exists'],
    [429, 'Too many requests']
  ])(
    'remains unauthenticated after registration rejection with status %i',
    async (status, message) => {
      const error = new AuthApiError(message, status);

      registerUser.mockRejectedValueOnce(error);

      const { result } = renderAuth();

      await waitForStatus(result, 'unauthenticated');

      await act(async () => {
        await expect(
          result.current.register(registrationData)
        ).rejects.toBe(error);
      });

      expect(result.current.status).toBe('unauthenticated');
      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.isLoading).toBe(false);
      expect(result.current.authError).toBe(message);
      expect(result.current.errorSource).toBe('register');
      expect(loginUser).not.toHaveBeenCalled();
    }
  );

  test.each([
    [0, 'Registration connection unavailable'],
    [500, 'Internal server error']
  ])(
    'classifies registration failure with status %i as uncertain',
    async (status, message) => {
      const error = new AuthApiError(message, status);

      registerUser.mockRejectedValueOnce(error);

      const { result } = renderAuth();

      await waitForStatus(result, 'unauthenticated');

      await act(async () => {
        await expect(
          result.current.register(registrationData)
        ).rejects.toBe(error);
      });

      expect(result.current.status).toBe('error');
      expect(result.current.errorSource).toBe('register');
      expect(result.current.authError).toBe(message);
      expect(result.current.user).toBeNull();
      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.isLoading).toBe(false);
    }
  );

  test('rejects an invalid registration response', async () => {
    registerUser.mockResolvedValueOnce({
      success: true,
      data: {
        user: {
          id: 'invalid-user'
        }
      }
    });

    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    await act(async () => {
      await expect(
        result.current.register(registrationData)
      ).rejects.toThrow(
        'An invalid authentication response was received.'
      );
    });

    expect(result.current.status).toBe('error');
    expect(result.current.errorSource).toBe('register');
    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  test('prevents concurrent authentication requests during registration', async () => {
    const request = createDeferred();

    registerUser.mockReturnValueOnce(request.promise);

    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    let pendingRegistration;

    act(() => {
      pendingRegistration =
        result.current.register(registrationData);
    });

    await act(async () => {
      await expect(
        result.current.register(registrationData)
      ).rejects.toThrow(
        'An authentication request is already in progress.'
      );

      await expect(
        result.current.login(credentials)
      ).rejects.toThrow(
        'An authentication request is already in progress.'
      );

      await expect(
        result.current.logout()
      ).rejects.toThrow(
        'An authentication request is already in progress.'
      );

      expect(
        await result.current.restoreSession()
      ).toBeNull();
    });

    expect(registerUser).toHaveBeenCalledTimes(1);
    expect(loginUser).not.toHaveBeenCalled();
    expect(logoutUser).not.toHaveBeenCalled();
    expect(getCurrentUser).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('loading');

    await act(async () => {
      request.resolve(userResponse);
      await pendingRegistration;
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(testUser);
  });

  test('prevents an outdated session response from overwriting successful registration', async () => {
    const oldRequest = createDeferred();

    getCurrentUser.mockReturnValueOnce(oldRequest.promise);

    const { result } = renderAuth();

    await act(async () => {
      await result.current.register(registrationData);
    });

    expect(result.current.isAuthenticated).toBe(true);

    await act(async () => {
      oldRequest.reject(unauthorizedError());
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(testUser);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
  });

  test('recovers an authenticated session after uncertain registration', async () => {
    registerUser.mockRejectedValueOnce(
      new AuthApiError('Connection unavailable', 0)
    );

    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    await act(async () => {
      await expect(
        result.current.register(registrationData)
      ).rejects.toThrow('Connection unavailable');
    });

    expect(result.current.status).toBe('error');
    expect(result.current.errorSource).toBe('register');

    getCurrentUser.mockResolvedValueOnce(userResponse);

    await act(async () => {
      expect(
        await result.current.restoreSession()
      ).toEqual(testUser);
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(testUser);
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
    expect(registerUser).toHaveBeenCalledTimes(1);
    expect(loginUser).not.toHaveBeenCalled();
  });

  test('allows registration again after verification confirms a guest session', async () => {
    registerUser.mockRejectedValueOnce(
      new AuthApiError('Connection unavailable', 0)
    );

    const { result } = renderAuth();

    await waitForStatus(result, 'unauthenticated');

    await act(async () => {
      await expect(
        result.current.register(registrationData)
      ).rejects.toThrow('Connection unavailable');
    });

    expect(result.current.status).toBe('error');

    await act(async () => {
      expect(
        await result.current.restoreSession()
      ).toBeNull();
    });

    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.user).toBeNull();
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();

    await act(async () => {
      await result.current.register(registrationData);
    });

    expect(registerUser).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(testUser);
    expect(result.current.authError).toBeNull();
    expect(result.current.errorSource).toBeNull();
  });
});