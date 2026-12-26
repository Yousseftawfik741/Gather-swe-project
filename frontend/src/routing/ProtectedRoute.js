import {
  Link,
  Navigate,
  Outlet,
  useLocation
} from 'react-router-dom';

import { useAuth } from '../context/AuthContext';
import '../pages/Auth.css';

function ProtectedRoute({ children, allowedRoles }) {
  const location = useLocation();

  const {
    user,
    status,
    isAuthenticated,
    authError,
    restoreSession
  } = useAuth();

  if (status === 'loading') {
    return (
      <main className="auth-page">
        <section className="auth-form-panel">
          <div className="auth-form-content">
            <div className="auth-heading" role="status">
              <h1>Checking your session</h1>
              <p>Please wait a moment.</p>
            </div>
          </div>
        </section>
      </main>
    );
  }

  if (status === 'error') {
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

  if (status !== 'authenticated' || !isAuthenticated || !user) {
    return (
      <Navigate
        to={allowedRoles?.length === 1 && allowedRoles[0] === 'ADMIN' ? '/admin/login' : allowedRoles?.length === 1 && allowedRoles[0] === 'PROVIDER' ? '/partner/login' : '/login'}
        replace
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash
          }
        }}
      />
    );
  }

  if (
    allowedRoles !== undefined &&
    (
      !Array.isArray(allowedRoles) ||
      !allowedRoles.includes(user.role)
    )
  ) {
    return (
      <main className="auth-page">
        <section className="auth-form-panel">
          <div className="auth-form-content">
            <div className="auth-heading">
              <h1>Access denied</h1>
              <p>
                Your account does not have permission
                to access this page.
              </p>
            </div>

            <Link to="/" className="auth-success-link">
              Return to homepage
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return children ?? <Outlet />;
}

export default ProtectedRoute;