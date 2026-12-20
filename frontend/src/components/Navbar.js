import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';
import './NavbarAccountLink.css';

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const accountRef = useRef(null);
  const accountButtonRef = useRef(null);
  const logoutLock = useRef(false);

  const location = useLocation();
  const navigate = useNavigate();

  const {
    user,
    status,
    isAuthenticated,
    isLoading,
    authError,
    errorSource,
    logout,
    restoreSession
  } = useAuth();

  const firstName = user?.firstName?.trim() || 'Account';

  const fullName = [
    user?.firstName,
    user?.lastName
  ].filter(Boolean).join(' ').trim() || 'Account';

  const initial = Array.from(firstName)[0].toUpperCase();

  const roleLabel = user?.role
    ? user.role.charAt(0).toUpperCase() +
      user.role.slice(1).toLowerCase()
    : 'Member';

  const closeMenus = () => {
    setMenuOpen(false);
    setAccountOpen(false);
  };

  const scrollToEvents = () => {
    const eventsSection = document.getElementById('events');

    if (typeof eventsSection?.scrollIntoView === 'function') {
      eventsSection.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }
  };

  useEffect(() => {
    if (location.pathname === '/' && location.hash === '#events') {
      const timer = setTimeout(scrollToEvents, 100);
      return () => clearTimeout(timer);
    }
  }, [location.pathname, location.hash]);

  useEffect(() => {
    setMenuOpen(false);
    setAccountOpen(false);
  }, [location.pathname, location.hash, location.search]);

  useEffect(() => {
    if (!isAuthenticated) {
      setAccountOpen(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!accountOpen) {
      return;
    }

    const handleOutsideClick = (event) => {
      if (
        accountRef.current &&
        !accountRef.current.contains(event.target)
      ) {
        setAccountOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setAccountOpen(false);
        accountButtonRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [accountOpen]);

  const handleEventsClick = (event) => {
    event.preventDefault();
    closeMenus();

    if (location.pathname === '/') {
      scrollToEvents();
    } else {
      Promise.resolve(navigate('/#events')).catch((error) => {
        console.error('Unable to navigate to events.', error);
      });
    }
  };

  const handleMenuToggle = () => {
    setMenuOpen((current) => !current);
    setAccountOpen(false);
  };

  const handleLogout = async () => {
    if (
      logoutLock.current ||
      isLoading ||
      !isAuthenticated
    ) {
      return;
    }

    logoutLock.current = true;
    setIsLoggingOut(true);

    try {
      await logout();
      setAccountOpen(false);
    } catch {
      setAccountOpen(false);
    } finally {
      logoutLock.current = false;
      setIsLoggingOut(false);
    }
  };

  const links = [
    { label: 'Home', href: '/' },
    { label: 'Events', href: '/#events', onClick: handleEventsClick },
    { label: 'Venues', href: '/venues' },
    { label: 'My Events', href: '/my-events' }
  ];

  const renderAuthActions = () => {
    if (isLoggingOut || isLoading) {
      return (
        <span
          className="navbar-session-status"
          role="status"
        >
          {isLoggingOut
            ? 'Signing out...'
            : 'Checking session...'}
        </span>
      );
    }

    if (status === 'error') {
      return (
        <div className="navbar-session-error">
          <span
            className="navbar-session-message"
            role="status"
          >
            {errorSource === 'logout'
              ? 'Unable to confirm that you have signed out. Please verify your session.'
              : authError || 'Unable to verify your session.'}
          </span>

          <button
            type="button"
            className="navbar-session-retry"
            onClick={() => restoreSession()}
          >
            Verify session
          </button>
        </div>
      );
    }

    if (isAuthenticated && user) {
      return (
        <div
          className="navbar-account"
          ref={accountRef}
        >
          <button
            type="button"
            className="navbar-account-button"
            ref={accountButtonRef}
            onClick={() => setAccountOpen((current) => !current)}
            aria-label={`Account for ${fullName}`}
            aria-expanded={accountOpen}
            aria-controls="navbar-account-panel"
          >
            <span
              className="navbar-account-avatar"
              aria-hidden="true"
            >
              {initial}
            </span>

            <span className="navbar-account-name">
              {firstName}
            </span>

            <svg
              className={`navbar-account-chevron ${
                accountOpen ? 'expanded' : ''
              }`}
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          <div
            id="navbar-account-panel"
            className="navbar-account-panel"
            hidden={!accountOpen}
          >
            <div className="navbar-account-identity">
              <span className="navbar-account-fullname">
                {fullName}
              </span>

              <span className="navbar-account-role">
                {roleLabel}
              </span>
            </div>

            <div
              className="navbar-account-divider"
              aria-hidden="true"
            />

            {user.role === 'CUSTOMER' && (
              <Link
                to="/account"
                className="navbar-account-link"
                onClick={closeMenus}
                aria-current={
                  location.pathname === '/account'
                    ? 'page'
                    : undefined
                }
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
                </svg>

                <span>My Account</span>
              </Link>
            )}

            {['CUSTOMER', 'PROVIDER'].includes(user.role) && (
              <Link to="/provider" className="navbar-provider-link" onClick={closeMenus}>
                {user.role === 'PROVIDER' ? 'Provider account' : 'Become a provider'}
              </Link>
            )}

            <button
              type="button"
              className="navbar-logout-button"
              onClick={handleLogout}
              disabled={isLoggingOut || isLoading}
            >
              <svg
                className="navbar-logout-icon"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M10 17l5-5-5-5" />
                <path d="M15 12H3" />
                <path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
              </svg>

              <span>Log out</span>
            </button>
          </div>
        </div>
      );
    }

    if (status === 'unauthenticated') {
      return (
        <>
          <Link
            to="/login"
            className="navbar-login"
            onClick={closeMenus}
          >
            Log In
          </Link>

          <Link
            to="/register"
            className="navbar-signup"
            onClick={closeMenus}
          >
            Sign Up
          </Link>
        </>
      );
    }

    return null;
  };

  return (
    <header className="navbar">
      <Link
        to="/"
        className="navbar-logo"
        onClick={closeMenus}
      >
        Gather<span>.</span>
      </Link>

      <button
        type="button"
        className="navbar-toggle"
        onClick={handleMenuToggle}
        aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={menuOpen}
        aria-controls="main-navigation"
      >
        <span></span>
        <span></span>
        <span></span>
      </button>

      <nav
        id="main-navigation"
        className={`navbar-menu ${menuOpen ? 'active' : ''}`}
        aria-label="Main navigation"
      >
        {links.map((link) => (
          <Link
            key={link.label}
            to={link.href}
            onClick={link.onClick || closeMenus}
          >
            {link.label}
          </Link>
        ))}

        <div className="navbar-actions">
          {renderAuthActions()}
        </div>
      </nav>
    </header>
  );
}

export default Navbar;