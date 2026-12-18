import {
  matchPath,
  Navigate,
  useLocation
} from 'react-router-dom';

import { useAuth } from '../context/AuthContext';
import { getSafeReturnPath } from './returnPath';

function GuestRoute({ children }) {
  const location = useLocation();

  const {
    status,
    isAuthenticated,
    authError,
    errorSource,
    restoreSession
  } = useAuth();

  if (isAuthenticated) {
    return (
      <Navigate
        to={getSafeReturnPath(location.state?.from)}
        replace
      />
    );
  }

  const isLoginRoute = Boolean(
    matchPath('/login', location.pathname)
  );

  const isRegisterRoute = Boolean(
    matchPath('/register', location.pathname)
  );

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