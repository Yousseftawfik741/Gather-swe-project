import { Link } from 'react-router-dom';
import './Footer.css';

const occasionLinks = [
  {
    label: 'Weddings',
    destination: '/#category-weddings'
  },
  {
    label: 'Birthdays',
    destination: '/#category-birthdays'
  },
  {
    label: 'Parties & Celebrations',
    destination: '/#category-celebrations'
  },
  {
    label: 'Corporate Events',
    destination: '/#category-corporate'
  },
  {
    label: 'Live Entertainment',
    destination: '/#category-entertainment'
  }
];

function Footer() {
  return (
    <footer className="gather-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <Link
            to="/#home"
            className="footer-logo"
          >
            Gather<span>.</span>
          </Link>

          <p>
            Every occasion deserves to be unforgettable.
            Discover unique experiences and everything you need
            to celebrate life's special moments.
          </p>

          <span className="footer-brand-note">
            Your moments, beautifully planned.
          </span>
        </div>

        <div className="footer-column">
          <h3>Explore</h3>

          <Link to="/#home">
            Home
          </Link>

          <Link to="/#events">
            Events
          </Link>

          <Link
            to="/venues"
            onClick={() => window.scrollTo(0, 0)}
          >
            Venues
          </Link>

          <Link
            to="/my-events"
            onClick={() => window.scrollTo(0, 0)}
          >
            My Events
          </Link>
        </div>

        <div className="footer-column">
          <h3>Occasions</h3>

          {occasionLinks.map((occasion) => (
            <Link
              key={occasion.destination}
              to={occasion.destination}
            >
              {occasion.label}
            </Link>
          ))}
        </div>

        <div className="footer-contact">
          <span className="footer-eyebrow">
            LET'S MAKE IT SPECIAL
          </span>

          <h3>
            Have a moment worth celebrating?
          </h3>

          <p>
            Start exploring and find everything
            you need for your next special occasion.
          </p>

          <Link
            to="/#events"
            className="footer-explore-button"
          >
            {'Explore Gather '}
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </div>

      <div className="footer-bottom">
        <p>
          © {new Date().getFullYear()} Gather. All rights reserved.
        </p>

        <nav className="footer-portal-links" aria-label="Business and staff access">
          <Link to="/partner/login" onClick={() => window.scrollTo(0, 0)}>
            Gather Partners
          </Link>
          <Link to="/admin/login" onClick={() => window.scrollTo(0, 0)}>
            Staff Access
          </Link>
        </nav>

        <span>
          Made for your special moments.
        </span>
      </div>
    </footer>
  );
}

export default Footer;