import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';
import './NavbarAccountLink.css';

function GuestAccountActions({ closeMenus }) {
  return (
    <>
      <div className="navbar-account-identity">
        <span className="navbar-account-fullname">
          Welcome to Gather
        </span>
      </div>

      <div
        className="navbar-account-divider"
        aria-hidden="true"
      />

      <div className="navbar-guest-actions">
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
      </div>
    </>
  );
}

function SignedInAccountActions({
  user,
  fullName,
  roleLabel,
  accountOpen,
  currentPath,
  closeMenus,
  handleLogout,
  disabled
}) {
  const isCustomer = user.role === 'CUSTOMER';
  const isProvider = user.role === 'PROVIDER';
  const accountCurrent = currentPath === '/account'
    ? 'page'
    : undefined;

  return (
    <>
      <div className="navbar-account-identity">
        <span className="navbar-account-fullname">
          {fullName}
        </span>

        {accountOpen && user.email && (
          <span className="navbar-account-email">
            {user.email}
          </span>
        )}

        <span className="navbar-account-role">
          {roleLabel}
        </span>
      </div>

      <div
        className="navbar-account-divider"
        aria-hidden="true"
      />

      {isCustomer && (
        <Link
          to="/account"
          className="navbar-account-link"
          onClick={closeMenus}
          aria-current={accountCurrent}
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

      {isProvider && (
        <Link
          to="/provider"
          className="navbar-provider-link"
          onClick={closeMenus}
        >
          Provider account
        </Link>
      )}

      {user.role === 'ADMIN' && (
        <Link
          to="/admin"
          className="navbar-account-link"
          onClick={closeMenus}
          aria-current={currentPath === '/admin' ? 'page' : undefined}
        >
          Admin Dashboard
        </Link>
      )}

      <button
        type="button"
        className="navbar-logout-button"
        onClick={handleLogout}
        disabled={disabled}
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
    </>
  );
}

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

  const signedIn = Boolean(isAuthenticated && user);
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
    if (
      location.pathname === '/' &&
      location.hash === '#events'
    ) {
      const timer = setTimeout(scrollToEvents, 100);
      return () => clearTimeout(timer);
    }
  }, [location.pathname, location.hash]);

  useEffect(() => {
    setMenuOpen(false);
    setAccountOpen(false);
  }, [location.pathname, location.hash, location.search]);

  useEffect(() => {
    setAccountOpen(false);
  }, [
    status,
    isLoading,
    isAuthenticated,
    user?.id,
    user?.role
  ]);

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

    document.addEventListener(
      'pointerdown',
      handleOutsideClick
    );

    document.addEventListener(
      'keydown',
      handleEscape
    );

    return () => {
      document.removeEventListener(
        'pointerdown',
        handleOutsideClick
      );

      document.removeEventListener(
        'keydown',
        handleEscape
      );
    };
  }, [accountOpen]);

  const handleEventsClick = (event) => {
    event.preventDefault();
    closeMenus();

    if (location.pathname === '/') {
      scrollToEvents();
    } else {
      Promise.resolve(
        navigate('/#events')
      ).catch((error) => {
        console.error(
          'Unable to navigate to events.',
          error
        );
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
    {
      label: 'Home',
      href: '/'
    },
    {
      label: 'Events',
      href: '/#events',
      onClick: handleEventsClick
    },
    {
      label: 'Venues',
      href: '/venues'
    },
    {
      label: 'My Events',
      href: '/my-events'
    }
  ].filter((link) => !(signedIn && user.role !== 'CUSTOMER' && link.href === '/my-events'));
  if (signedIn && ['ADMIN', 'PROVIDER'].includes(user.role)) links.push({ label: 'Plan an event', href: '/event-builder' });

  const renderAccountDropdown = () => (
    <div
      className="navbar-account"
      ref={accountRef}
    >
      <button
        type="button"
        className="navbar-account-button"
        ref={accountButtonRef}
        onClick={() => setAccountOpen((current) => !current)}
        aria-label={
          signedIn
            ? `Account for ${fullName}`
            : 'Guest account'
        }
        aria-expanded={accountOpen}
        aria-controls="navbar-account-panel"
      >
        <span
          className="navbar-account-avatar"
          aria-hidden="true"
        >
          {signedIn ? initial : (
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="8" r="3.5" />
              <path d="M5 20v-1a7 7 0 0 1 14 0v1" />
            </svg>
          )}
        </span>

        <span className="navbar-account-name">
          {signedIn ? firstName : 'Guest'}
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
        {signedIn ? (
          <SignedInAccountActions
            user={user}
            fullName={fullName}
            roleLabel={roleLabel}
            accountOpen={accountOpen}
            currentPath={location.pathname}
            closeMenus={closeMenus}
            handleLogout={handleLogout}
            disabled={isLoggingOut || isLoading}
          />
        ) : (
          <GuestAccountActions
            closeMenus={closeMenus}
          />
        )}
      </div>
    </div>
  );

  const renderAuthActions = () => {
    if (isLoggingOut || isLoading) {
      return (
        <output className="navbar-session-status">
          {isLoggingOut
            ? 'Signing out...'
            : 'Checking session...'}
        </output>
      );
    }

    if (status === 'error') {
      return (
        <div className="navbar-session-error">
          <output className="navbar-session-message">
            {errorSource === 'logout'
              ? 'Unable to confirm that you have signed out. Please verify your session.'
              : authError || 'Unable to verify your session.'}
          </output>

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

    if (signedIn || status === 'unauthenticated') {
      return renderAccountDropdown();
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
        aria-label={
          menuOpen
            ? 'Close navigation menu'
            : 'Open navigation menu'
        }
        aria-expanded={menuOpen}
        aria-controls="main-navigation"
      >
        <span></span>
        <span></span>
        <span></span>
      </button>

      <nav
        id="main-navigation"
        className={`navbar-menu ${
          menuOpen ? 'active' : ''
        }`}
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
