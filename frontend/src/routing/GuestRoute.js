import {
  matchPath,
  Navigate,
  useLocation
} from 'react-router-dom';

import { useAuth } from '../context/AuthContext';
import { getSafeReturnPath } from './returnPath';
import { getAuthReturnPath } from './accountType';

function GuestRoute({ children }) {
  const location = useLocation();

  const {
    user,
    status,
    isAuthenticated,
    authError,
    errorSource,
    restoreSession
  } = useAuth();

  const isLoginRoute = Boolean(
    ['/login', '/partner/login', '/admin/login'].some(path => matchPath(path, location.pathname))
  );

  const isRegisterRoute = Boolean(
    ['/register', '/partner/register'].some(path => matchPath(path, location.pathname))
  );

  if (isAuthenticated) {
    const destination =
      isLoginRoute || isRegisterRoute
        ? getAuthReturnPath(location, user)
        : getSafeReturnPath(location.state?.from);

    return (
      <Navigate
        to={destination}
        replace
      />
    );
  }

  const isLoginSubmissionError =
    errorSource === 'login' && isLoginRoute;

  const isRegistrationSubmissionError =
    errorSource === 'register' && isRegisterRoute;

  const isCurrentFormSubmissionError =
    isLoginSubmissionError || isRegistrationSubmissionError;

  if (status === 'error' && !isCurrentFormSubmissionError) {
    return (
      <main className="auth-page">
        <section className="auth-form-panel">
          <div className="auth-form-content">
            <div className="auth-heading">
              <h1>Unable to verify your session</h1>

              <p>Please check your connection and try again.</p>
            </div>

            <p
              className="auth-message auth-message--error"
              role="alert"
            >
              {authError || 'Unable to connect to Gather.'}
            </p>

            <button
              type="button"
              className="auth-submit"
              onClick={() => restoreSession()}
            >
              Try again
            </button>
          </div>
        </section>
      </main>
    );
  }

  return children;
}

export default GuestRoute;