import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';

import {
  AuthApiError,
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser
} from '../services/authService';

const AuthContext = createContext(undefined);

function extractUser(response) {
  const user = response?.data?.user;

  if (
    !user ||
    typeof user.id !== 'string' ||
    typeof user.firstName !== 'string' ||
    typeof user.lastName !== 'string' ||
    typeof user.email !== 'string' ||
    typeof user.role !== 'string'
  ) {
    throw new AuthApiError(
      'An invalid authentication response was received.',
      0
    );
  }

  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  const [authError, setAuthError] = useState(null);
  const [errorSource, setErrorSource] = useState(null);

  const requestVersion = useRef(0);
  const mounted = useRef(false);
  const mutationInProgress = useRef(false);

  const restoreSession = useCallback(async (background = false) => {
    if (mutationInProgress.current) {
      return null;
    }

    const version = ++requestVersion.current;

    if (background !== true) setStatus('loading');
    setAuthError(null);
    setErrorSource(null);

    try {
      const response = await getCurrentUser();
      const currentUser = extractUser(response);

      if (
        !mounted.current ||
        version !== requestVersion.current
      ) {
        return null;
      }

      setUser(previous => previous && Object.keys(currentUser).every(key => previous[key] === currentUser[key])
        ? previous : currentUser);
      setStatus('authenticated');

      return currentUser;
    } catch (error) {
      if (
        mounted.current &&
        version === requestVersion.current
      ) {
        if (background === true && ![401, 403].includes(error?.status)) return null;
        setUser(null);

        if (error?.status === 401) {
          setStatus('unauthenticated');
          setAuthError(null);
          setErrorSource(null);
        } else {
          setStatus('error');
          setErrorSource('session');
          setAuthError(
            error?.message ||
              'Unable to verify your session.'
          );
        }
      }

      return null;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;

    restoreSession();

    return () => {
      mounted.current = false;
      requestVersion.current += 1;
    };
  }, [restoreSession]);

  useEffect(() => {
    if (status !== 'authenticated') {
      return undefined;
    }

    let lastCheck = Date.now();
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'input', 'pointermove'];
    function onActivity() {
      if (Date.now() - lastCheck >= 5 * 60 * 1000) verifyActiveSession();
    }

    function verifyActiveSession() {
      if (
        document.visibilityState === 'visible' &&
        !mutationInProgress.current
      ) {
        lastCheck = Date.now();
        restoreSession(true);
      }
    }

    events.forEach(name => window.addEventListener(name, onActivity, { passive: true }));
    window.addEventListener('focus', verifyActiveSession);

    return () => {
      events.forEach(name => window.removeEventListener(name, onActivity));
      window.removeEventListener(
        'focus',
        verifyActiveSession
      );
    };
  }, [status, restoreSession]);

  const runProtectedRequest = useCallback(
    async (request) => {
      const version = requestVersion.current;

      try {
        return await request();
      } catch (error) {
        if (
          error?.status === 401 &&
          mounted.current &&
          version === requestVersion.current &&
          !mutationInProgress.current
        ) {
          await restoreSession();
        }

        throw error;
      }
    },
    [restoreSession]
  );

  const login = useCallback(async (credentials) => {
    if (mutationInProgress.current) {
      throw new AuthApiError(
        'An authentication request is already in progress.',
        0
      );
    }

    mutationInProgress.current = true;

    const version = ++requestVersion.current;

    setStatus('loading');
    setAuthError(null);
    setErrorSource(null);

    try {
      const response = await loginUser(credentials);
      const currentUser = extractUser(response);

      if (
        mounted.current &&
        version === requestVersion.current
      ) {
        setUser(currentUser);
        setStatus('authenticated');
      }

      return response;
    } catch (error) {
      if (
        mounted.current &&
        version === requestVersion.current
      ) {
        setUser(null);

        setStatus(
          error?.status === 401 || error?.status === 400
            ? 'unauthenticated'
            : 'error'
        );

        setErrorSource('login');

        setAuthError(
          error?.message || 'Unable to sign in.'
        );
      }

      throw error;
    } finally {
      mutationInProgress.current = false;
    }
  }, []);

  const register = useCallback(async (registrationData) => {
    if (mutationInProgress.current) {
      throw new AuthApiError(
        'An authentication request is already in progress.',
        0
      );
    }

    mutationInProgress.current = true;

    const version = ++requestVersion.current;

    setStatus('loading');
    setAuthError(null);
    setErrorSource(null);

    try {
      const response = await registerUser(registrationData);
      const currentUser = extractUser(response);

      if (
        mounted.current &&
        version === requestVersion.current
      ) {
        setUser(currentUser);
        setStatus('authenticated');
      }

      return response;
    } catch (error) {
      if (
        mounted.current &&
        version === requestVersion.current
      ) {
        setUser(null);

        const isRejectedRegistration =
          error?.status === 400 ||
          error?.status === 409 ||
          error?.status === 429;

        setStatus(
          isRejectedRegistration
            ? 'unauthenticated'
            : 'error'
        );

        setErrorSource('register');

        setAuthError(
          error?.message || 'Unable to create your account.'
        );
      }

      throw error;
    } finally {
      mutationInProgress.current = false;
    }
  }, []);

  const logout = useCallback(async () => {
    if (mutationInProgress.current) {
      throw new AuthApiError(
        'An authentication request is already in progress.',
        0
      );
    }

    mutationInProgress.current = true;

    const version = ++requestVersion.current;

    setStatus('loading');
    setAuthError(null);
    setErrorSource(null);

    try {
      const response = await logoutUser();

      if (
        mounted.current &&
        version === requestVersion.current
      ) {
        setUser(null);
        setStatus('unauthenticated');
      }

      return response;
    } catch (error) {
      if (
        mounted.current &&
        version === requestVersion.current
      ) {
        setUser(null);

        if (error?.status === 401) {
          setStatus('unauthenticated');
          setAuthError(null);
          setErrorSource(null);
        } else {
          setStatus('error');
          setErrorSource('logout');
          setAuthError(
            error?.message ||
              'Unable to confirm that you have signed out.'
          );
        }
      }

      throw error;
    } finally {
      mutationInProgress.current = false;
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      status,
      isAuthenticated:
        status === 'authenticated' && user !== null,
      isLoading: status === 'loading',
      authError,
      errorSource,
      login,
      register,
      logout,
      restoreSession,
      runProtectedRequest
    }),
    [
      user,
      status,
      authError,
      errorSource,
      login,
      register,
      logout,
      restoreSession,
      runProtectedRequest
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (context === undefined) {
    throw new Error(
      'useAuth must be used within an AuthProvider.'
    );
  }

  return context;
}