import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import './Navbar.css';

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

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

  const handleEventsClick = (event) => {
    event.preventDefault();
    setMenuOpen(false);

    if (location.pathname === '/') {
      scrollToEvents();
    } else {
      navigate('/#events');
    }
  };

  const links = [
    { label: 'Home', href: '/' },
    { label: 'Events', href: '/#events', onClick: handleEventsClick },
    { label: 'Venues', href: '/venues' },
    { label: 'My Events', href: '/my-events' }
  ];

  return (
    <header className="navbar">
      <Link
        to="/"
        className="navbar-logo"
        onClick={() => setMenuOpen(false)}
      >
        Gather<span>.</span>
      </Link>

      <button
        type="button"
        className="navbar-toggle"
        onClick={() => setMenuOpen(!menuOpen)}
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
            onClick={link.onClick || (() => setMenuOpen(false))}
          >
            {link.label}
          </Link>
        ))}

        <div className="navbar-actions">
          <Link
            to="/login"
            className="navbar-login"
            onClick={() => setMenuOpen(false)}
          >
            Log In
          </Link>

          <Link
            to="/register"
            className="navbar-signup"
            onClick={() => setMenuOpen(false)}
          >
            Sign Up
          </Link>
        </div>
      </nav>
    </header>
  );
}

export default Navbar;