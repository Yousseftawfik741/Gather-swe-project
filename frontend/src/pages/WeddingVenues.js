import { useState } from 'react';
import { Link } from 'react-router-dom';
import { venues } from '../data/venues';
import './WeddingVenues.css';

const featuredVenues = venues.slice(0, 3);

function formatLocation(venue) {
  if (!venue.address) {
    return venue.city || '';
  }

  if (!venue.city || venue.address.includes(venue.city)) {
    return venue.address;
  }

  return `${venue.address}, ${venue.city}`;
}

function formatPrice(venue) {
  return `${venue.currency} ${venue.price.toLocaleString('en-US')}`;
}

function WeddingVenues() {
  const [activeFeatured, setActiveFeatured] = useState(0);
  const [favorites, setFavorites] = useState([]);

  const currentVenue = featuredVenues[activeFeatured];

  const changeFeatured = (direction) => {
    setActiveFeatured((current) => (
      current + direction + featuredVenues.length
    ) % featuredVenues.length);
  };

  const toggleFavorite = (id) => {
    setFavorites((current) => (
      current.includes(id)
        ? current.filter((favorite) => favorite !== id)
        : [...current, id]
    ));
  };

  return (
    <section className="wedding-venues" id="wedding-venues">
      <div className="venues-heading">
        <div>
          <span className="venues-eyebrow">
            FIND YOUR PERFECT SETTING
          </span>

          <h2>
            Wedding venues,
            <br />
            <span>made for your story.</span>
          </h2>

          <p>
            Discover beautiful places where your most special
            memories will come to life.
          </p>
        </div>

        <Link
          to="/venues?occasion=wedding"
          className="venues-view-all"
        >
          Explore all venues <span>↗</span>
        </Link>
      </div>

      {currentVenue && (
        <div className="featured-venue">
          <img
            key={currentVenue.id}
            className="featured-venue-image"
            src={currentVenue.images[0]}
            alt={currentVenue.name}
            decoding="async"
          />

          <div className="featured-venue-overlay"></div>

          <div className="featured-venue-content">
            <span className="featured-venue-label">
              FEATURED VENUE
            </span>

            <h3>{currentVenue.name}</h3>

            <p>{currentVenue.description}</p>

            <div className="featured-venue-details">
              <span>⌖ {formatLocation(currentVenue)}</span>

              <span>
                ♧ Up to {currentVenue.capacity.toLocaleString('en-US')} guests
              </span>
            </div>

            <div className="featured-venue-bottom">
              <div>
                <span className="featured-price-label">
                  Starting from
                </span>

                <strong>{formatPrice(currentVenue)}</strong>
              </div>

              <Link
                to={`/venues/${currentVenue.id}`}
                className="featured-venue-button"
              >
                View Venue <span>↗</span>
              </Link>
            </div>
          </div>

          {featuredVenues.length > 1 && (
            <div className="featured-venue-controls">
              <span>
                {String(activeFeatured + 1).padStart(2, '0')}
                {' / '}
                {String(featuredVenues.length).padStart(2, '0')}
              </span>

              <button
                type="button"
                onClick={() => changeFeatured(-1)}
                aria-label="Previous featured venue"
              >
                ←
              </button>

              <button
                type="button"
                onClick={() => changeFeatured(1)}
                aria-label="Next featured venue"
              >
                →
              </button>
            </div>
          )}
        </div>
      )}

      <div className="venue-listing-heading">
        <div>
          <span className="venues-eyebrow">
            EXPLORE OUR COLLECTION
          </span>

          <h3>Beautiful venues for every dream.</h3>
        </div>

        <Link to="/venues?occasion=wedding">
          View all venues ↗
        </Link>
      </div>

      {venues.length === 0 && (
        <output style={{ display: 'block' }}>
          No venues are currently available to explore.
        </output>
      )}

      <div className="venues-horizontal-list">
        {venues.map((venue) => (
          <article className="venue-card" key={venue.id}>
            <div className="venue-card-image">
              <img
                src={venue.images[0]}
                alt={venue.name}
                loading="lazy"
                decoding="async"
              />

              <span className="venue-type">
                {venue.type}
              </span>

              <button
                type="button"
                className={`venue-favorite ${
                  favorites.includes(venue.id) ? 'selected' : ''
                }`}
                onClick={() => toggleFavorite(venue.id)}
                aria-label={
                  favorites.includes(venue.id)
                    ? `Remove ${venue.name} from favorites`
                    : `Add ${venue.name} to favorites`
                }
                aria-pressed={favorites.includes(venue.id)}
              >
                {favorites.includes(venue.id) ? '♥' : '♡'}
              </button>
            </div>

            <div className="venue-card-content">
              <div className="venue-card-title">
                <h4>{venue.name}</h4>

                {venue.rating != null && (
                  <span>★ {venue.rating}</span>
                )}
              </div>

              <p className="venue-location">
                ⌖ {formatLocation(venue)}
              </p>

              <p className="venue-capacity">
                {venue.capacity.toLocaleString('en-US')} guests
              </p>

              <div className="venue-card-footer">
                <div>
                  <span>Starting from</span>
                  <strong>{formatPrice(venue)}</strong>
                </div>

                <Link
                  to={`/venues/${venue.id}`}
                  aria-label={`View ${venue.name}`}
                >
                  ↗
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default WeddingVenues;