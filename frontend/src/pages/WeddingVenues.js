import { useState } from 'react';
import { Link } from 'react-router-dom';
import './WeddingVenues.css';

const featuredVenues = [
  {
    id: 1,
    name: 'The Royal Garden',
    location: 'New Cairo, Egypt',
    image: '/images/wedding-venues/f6b603fbf90667c86f520a1ca05a3315.jpg',
    description: 'An enchanting setting for an unforgettable celebration.',
    capacity: 'Up to 500 guests',
    price: 'EGP 85,000'
  },
  {
    id: 2,
    name: 'The Grand Ballroom',
    location: 'Cairo, Egypt',
    image: '/images/wedding-venues/d3942f8b92370b767e5723b7ea35705f.jpg',
    description: 'A luxurious ballroom designed for extraordinary weddings.',
    capacity: 'Up to 350 guests',
    price: 'EGP 70,000'
  },
  {
    id: 3,
    name: 'Garden of Dreams',
    location: 'Sheikh Zayed, Egypt',
    image: '/images/wedding-venues/f5d8c313e864903914ed3867654e1f2e (1).jpg',
    description: 'A beautiful outdoor escape surrounded by natural elegance.',
    capacity: 'Up to 250 guests',
    price: 'EGP 55,000'
  }
];

const venues = [
  {
    id: 4,
    name: 'The White Palace',
    location: 'New Cairo, Egypt',
    type: 'Ballroom',
    capacity: '300 guests',
    price: 'EGP 65,000',
    rating: '4.9',
    image: '/images/wedding-venues/cbea3909126d9b359e7157fd48622854.jpg'
  },
  {
    id: 5,
    name: 'Rosewood Gardens',
    location: 'Sheikh Zayed, Egypt',
    type: 'Garden',
    capacity: '200 guests',
    price: 'EGP 48,000',
    rating: '4.8',
    image: '/images/wedding-venues/61146aaa40fdfdece482bfc69251fc84.jpg'
  },
  {
    id: 6,
    name: 'The Royal Terrace',
    location: 'Maadi, Egypt',
    type: 'Outdoor',
    capacity: '180 guests',
    price: 'EGP 42,000',
    rating: '4.9',
    image: '/images/wedding-venues/f5d8c313e864903914ed3867654e1f2e (2).jpg'
  },
  {
    id: 7,
    name: 'Grand Celebration Hall',
    location: 'Heliopolis, Egypt',
    type: 'Ballroom',
    capacity: '400 guests',
    price: 'EGP 90,000',
    rating: '4.7',
    image: '/images/wedding-venues/8f2b2dfb689eaa59f02a5d212c05f116.jpg'
  }
];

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

      <div className="featured-venue">
        <img
          key={currentVenue.id}
          className="featured-venue-image"
          src={currentVenue.image}
          alt={currentVenue.name}
        />

        <div className="featured-venue-overlay"></div>

        <div className="featured-venue-content">
          <span className="featured-venue-label">
            FEATURED VENUE
          </span>

          <h3>{currentVenue.name}</h3>

          <p>{currentVenue.description}</p>

          <div className="featured-venue-details">
            <span>⌖ {currentVenue.location}</span>
            <span>♧ {currentVenue.capacity}</span>
          </div>

          <div className="featured-venue-bottom">
            <div>
              <span className="featured-price-label">
                Starting from
              </span>

              <strong>{currentVenue.price}</strong>
            </div>

            <Link
              to={`/venues/${currentVenue.id}`}
              className="featured-venue-button"
            >
              View Venue <span>↗</span>
            </Link>
          </div>
        </div>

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
      </div>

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

      <div className="venues-horizontal-list">
        {venues.map((venue) => (
          <article className="venue-card" key={venue.id}>
            <div className="venue-card-image">
              <img
                src={venue.image}
                alt={venue.name}
                loading="lazy"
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
                <span>★ {venue.rating}</span>
              </div>

              <p className="venue-location">
                ⌖ {venue.location}
              </p>

              <p className="venue-capacity">
                {venue.capacity}
              </p>

              <div className="venue-card-footer">
                <div>
                  <span>Starting from</span>
                  <strong>{venue.price}</strong>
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