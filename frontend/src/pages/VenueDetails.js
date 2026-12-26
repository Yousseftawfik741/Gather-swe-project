import { demoListingsEnabled } from '../utils/demoListings';

import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { venues } from '../data/venues';
import { decorationStyles } from '../data/decorationStyles';
import { getVenueById } from '../services/venueService';
import {
  isBackendVenueId,
  normalizeBackendVenue
} from '../services/venueAdapter';
import VenuePlanningActions from '../components/VenuePlanningActions';
import VenueRecommendations from '../components/VenueRecommendations';
import { buildVenuePeriod, venueEventTypes } from '../services/venuePlanningService';
import { VenueFavoriteButton, VenueFavoriteControls } from '../components/VenueFavoriteControls';
import VenueCustomerReviews from '../components/VenueCustomerReviews';
import { venueBrowseDestination } from '../utils/venueNavigationContext';
import './VenueDetails.css';

const galleries = {
  "venue-001": [
    { id: 1, label: "Garden wedding", image: "https://images.unsplash.com/photo-1519741497674-611481863552?w=1400&q=85" },
    { id: 2, label: "Outdoor reception", image: "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?w=1400&q=85" },
    { id: 3, label: "Garden ceremony", image: "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=1400&q=85" },
    { id: 4, label: "Floral decoration", image: "https://images.unsplash.com/photo-1507504031003-b417219a0fde?w=1400&q=85" },
    { id: 5, label: "Wedding reception", image: "https://images.unsplash.com/photo-1519225421980-715cb0215aed?w=1400&q=85" }
  ],
  "venue-002": [
    { id: 1, label: "Palace ballroom", image: "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=1400&q=85" },
    { id: 2, label: "Luxury reception", image: "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=1400&q=85" },
    { id: 3, label: "Elegant interiors", image: "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?w=1400&q=85" },
    { id: 4, label: "Grand celebration", image: "https://images.unsplash.com/photo-1507504031003-b417219a0fde?w=1400&q=85" },
    { id: 5, label: "Royal wedding setup", image: "https://images.unsplash.com/photo-1519225421980-715cb0215aed?w=1400&q=85" }
  ],
  "venue-003": [
    { id: 1, label: "Beachfront ceremony", image: "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?w=1400&q=85" },
    { id: 2, label: "Seaside reception", image: "https://images.unsplash.com/photo-1507504031003-b417219a0fde?w=1400&q=85" },
    { id: 3, label: "Ocean view", image: "https://images.unsplash.com/photo-1510414842594-a61c69b5ae57?w=1400&q=85" },
    { id: 4, label: "Beach celebration", image: "https://images.unsplash.com/photo-1519225421980-715cb0215aed?w=1400&q=85" },
    { id: 5, label: "Coastal wedding", image: "https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=1400&q=85" }
  ]
};

const informationCards = [
  {
    id: 'capacity',
    eyebrow: 'CAPACITY',
    title: 'Guest Accommodation',
    description: 'Guest capacity depends on the selected venue.',
    note: 'Final seating arrangements must be confirmed with the host.'
  },
  {
    id: 'services',
    eyebrow: 'SERVICES',
    title: 'Available Services',
    description: 'Venue facilities and amenities are listed below.',
    note: 'Additional provider services awaiting confirmation.'
  },
  {
    id: 'policies',
    eyebrow: 'RULES & POLICIES',
    title: 'Before Your Event',
    description: 'Venue-specific rules have not been provided yet.',
    note: 'Please confirm event restrictions and cancellation terms with the host.'
  }
];

function VenueViewer({ label, className, onClose, children }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;

    dialog.showModal();
    dialog.querySelector('.venue-lightbox-close')?.focus();

    return () => {
      if (dialog.open) {
        dialog.close();
      }

      if (previousFocus instanceof HTMLElement) {
        previousFocus.focus();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={className}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <button
        type="button"
        className="venue-viewer-backdrop"
        aria-label={`Dismiss ${label}`}
        tabIndex={-1}
        onClick={onClose}
      />

      {children}
    </dialog>
  );
}

function VenueDetails() {
  const { venueId } = useParams();
  const { search } = useLocation();
  const browseDestination = venueBrowseDestination(search);

  const demoVenue = demoListingsEnabled ? venues.find((item) => item.id === venueId) : null;

  const [backendVenue, setBackendVenue] = useState(null);
  const [detailsError, setDetailsError] = useState(null);

  useEffect(() => {
    let isActive = true;

    setBackendVenue(null);
    setDetailsError(null);

    if (demoVenue || !isBackendVenueId(venueId)) {
      return () => {
        isActive = false;
      };
    }

    getVenueById(venueId)
      .then((record) => {
        const normalized = normalizeBackendVenue(record);

        if (isActive) {
          setBackendVenue(normalized);
        }
      })
      .catch((error) => {
        if (isActive) {
          setDetailsError({
            venueId,
            message: error?.status === 404
              ? 'This venue is no longer available or could not be found.'
              : 'Unable to load this venue. Please try again later.'
          });
        }
      });

    return () => {
      isActive = false;
    };
  }, [venueId, demoVenue]);

  const selectedVenue =
    demoVenue ||
    (backendVenue?.id === venueId ? backendVenue : null);
  const gallery = galleries[venueId] || (selectedVenue?.images || [])
    .filter(Boolean)
    .map((image, index) => ({
      id: index + 1,
      label: index === 0
        ? `${selectedVenue.name} cover photo`
        : `${selectedVenue.name} photo ${index + 1}`,
      image
    }));

  const videos = demoVenue && gallery.length >= 5 ? [
    {
      id: 1,
      title: 'Venue walkthrough',
      description: 'Explore the main spaces and surroundings.',
      image: gallery[0].image
    },
    {
      id: 2,
      title: 'Venue atmosphere',
      description: 'Discover the venue and its surroundings.',
      image: gallery[1].image
    },
    {
      id: 3,
      title: 'Event setup inspiration',
      description: 'See inspiration for memorable celebrations.',
      image: gallery[4].image
    }
  ] : [];

  const venue = selectedVenue
    ? {
        name: selectedVenue.name,
        category: selectedVenue.type,
        location: selectedVenue.location || [selectedVenue.address, selectedVenue.city].filter(Boolean).join(', '),
        demoAddress: selectedVenue.location || [selectedVenue.address, selectedVenue.city].filter(Boolean).join(', '),
        description: selectedVenue.description,
        capacity: selectedVenue.capacity,
        price: selectedVenue.price,
        currency: selectedVenue.currency,
        amenities: [
          'Venue facilities',
          'Event space',
          'Guest seating',
          'Event setup',
          'Parking arrangements',
          'Host coordination'
        ]
      }
    : null;

  const now = new Date();
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');

  const [activeImage, setActiveImage] = useState(0);
  useEffect(() => {
    setActiveImage(0);
  }, [venueId]);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [selectedDecoration, setSelectedDecoration] = useState('classic');
  useEffect(() => {
    setSelectedDecoration('classic');
  }, [venueId]);

  const [eventType, setEventType] = useState('Wedding');
  const [eventNature, setEventNature] = useState('Private');
  const [eventDate, setEventDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('16:00');
  const [guests, setGuests] = useState(100);
  const [accommodation, setAccommodation] = useState(false);
  const [estimateRequested, setEstimateRequested] = useState(false);
  const [validationError, setValidationError] = useState('');

  const activeDecoration = decorationStyles.find(
    (style) => style.id === selectedDecoration
  );


  const closeViewer = () => {
    setLightboxOpen(false);
    setSelectedVideo(null);
  };

  useEffect(() => {
    if (!lightboxOpen && !selectedVideo) {
      return undefined;
    }

    const handleKeyDown = (event) => {

      if (lightboxOpen && event.key === 'ArrowLeft') {
        setActiveImage((current) => (current - 1 + gallery.length) % gallery.length);
      }

      if (lightboxOpen && event.key === 'ArrowRight') {
        setActiveImage((current) => (current + 1) % gallery.length);
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [lightboxOpen, selectedVideo, gallery.length]);

  if (
    !venue &&
    isBackendVenueId(venueId) &&
    detailsError?.venueId !== venueId
  ) {
    return (
      <main className="venue-details-page">
        <div className="venue-details-container">
          <p role="status">Loading venue details...</p>
        </div>
      </main>
    );
  }

  if (detailsError?.venueId === venueId) {
    return (
      <main className="venue-details-page">
        <div className="venue-details-container">
          <p role="alert">{detailsError.message}</p>
          <Link to={browseDestination} className="venue-back-link">
            Back to venues
          </Link>
        </div>
      </main>
    );
  }

  if (!venue) {
    return <Navigate to={browseDestination} replace />;
  }

  const clearEstimate = () => {
    setEstimateRequested(false);
    setValidationError('');
  };

  const handleEstimate = (event) => {
    event.preventDefault();

    setEstimateRequested(false);
    setValidationError('');

    if (!eventDate || !endDate) {
      setValidationError('Please select both event dates.');
      return;
    }

    if (eventDate < today) {
      setValidationError('The event date cannot be in the past.');
      return;
    }

    if (endDate < eventDate) {
      setValidationError('End date cannot be earlier than start date.');
      return;
    }

    if (eventDate === endDate && endTime <= startTime) {
      setValidationError('End time must be later than start time.');
      return;
    }

    if (!Number.isInteger(Number(guests)) || Number(guests) < 1 || Number(guests) > venue.capacity) {
      setValidationError(
        `Guest count must be between 1 and ${venue.capacity}.`
      );
      return;
    }

    setEstimateRequested(true);
  };

  return (
    <main className="venue-details-page">
      <div className="venue-details-container">

        <Link to={browseDestination} className="venue-back-link">
          <span>←</span> Back to venues
        </Link>

        <section
          className={`venue-details-gallery ${
            gallery.length === 1 ? 'venue-details-gallery-single' : ''
          }`}
        >
          {gallery.length > 0 ? (
            <>
              <button
                type="button"
                className="venue-gallery-main"
                onClick={() => setLightboxOpen(true)}
                aria-label="Open main venue photo"
              >
                <img
                  src={gallery[activeImage].image}
                  alt={gallery[activeImage].label}
                />

                <span className="venue-gallery-open">
                  View full photo ↗
                </span>

                <span className="venue-gallery-count">
                  {activeImage + 1} / {gallery.length}
                </span>
              </button>

              {gallery.length > 1 && (
                <div className="venue-gallery-side">
                  {gallery
                    .filter((image) => image.id !== gallery[activeImage].id)
                    .slice(0, 2)
                    .map((image) => (
                      <button
                        type="button"
                        key={image.id}
                        className="venue-gallery-side-image"
                        onClick={() =>
                          setActiveImage(
                            gallery.findIndex((item) => item.id === image.id)
                          )
                        }
                      >
                        <img src={image.image} alt={image.label} />
                        <span>{image.label}</span>
                        <small>View photo ↗</small>
                      </button>
                    ))}
                </div>
              )}
            </>
          ) : (
            <div className="venue-gallery-empty" role="status">
              No venue photos are available yet.
            </div>
          )}
        </section>

        {gallery.length > 1 && (
          <div className="venue-gallery-thumbnails">
            {gallery.map((image, index) => (
              <button
                key={image.id}
                type="button"
                className={activeImage === index ? 'active' : ''}
                onClick={() => setActiveImage(index)}
                aria-label={`View ${image.label}`}
                aria-pressed={activeImage === index}
              >
                <img src={image.image} alt="" />
                <span>{image.label}</span>
              </button>
            ))}
          </div>
        )}

        <div className="venue-details-layout">

          <div className="venue-details-main">

            <section className="venue-overview">
              <span className="venue-details-eyebrow">
                {venue.category}
              </span>

              <h1>{venue.name}</h1>

              {selectedVenue.provider?.businessName && (
                <div className="venue-favorite-provider">
                  <p>Provider: {selectedVenue.provider.businessName}</p>
                  {selectedVenue.provider.description && <p>{selectedVenue.provider.description}</p>}
                  {selectedVenue.provider.phone && <p>Business phone: {selectedVenue.provider.phone}</p>}
                </div>
              )}

              {isBackendVenueId(selectedVenue.id) && (
                <>
                  <VenueFavoriteButton venue={selectedVenue} />
                  <VenueFavoriteControls />
                </>
              )}

              <p className="venue-details-location">
                <span>⌖</span> {venue.location}
              </p>

              <p className="venue-overview-description">
                {venue.description}
              </p>
            </section>

            <section className="venue-quick-info">
              <div>
                <span className="venue-info-label">Guest capacity</span>
                <strong>{venue.capacity} Guests</strong>
              </div>

              <div>
                <span className="venue-info-label">Starting price</span>
                <strong>
                  {venue.price.toLocaleString()} {venue.currency}
                </strong>
              </div>

              <div>
                <span className="venue-info-label">Venue type</span>
                <strong>{venue.category}</strong>
              </div>
            </section>

            <section className="venue-information">
              <span className="venue-details-eyebrow">
                GET TO KNOW THE SPACE
              </span>

              <h2>About the Venue</h2>

              <p className="venue-information-description">
                {venue.description}
              </p>

              <div className="venue-information-grid">
                {informationCards.map((card) => (
                  <article
                    key={card.id}
                    className="venue-information-card"
                  >
                    <span className="venue-details-eyebrow">
                      {card.eyebrow}
                    </span>

                    <h3>{card.title}</h3>
                    <p>{card.description}</p>
                    <small>{card.note}</small>
                  </article>
                ))}
              </div>
            </section>

            <section className="venue-location-section">
              <span className="venue-details-eyebrow">
                FIND YOUR WAY
              </span>

              <h2>Venue Location</h2>

              <p className="venue-decoration-intro">
                {demoVenue ? "Explore the venue's demonstration location." : 'Address published by the venue provider.'}
              </p>

              {demoVenue && <div className="venue-demo-map">
                <div className="venue-map-marker">
                  <span>📍</span>
                  <strong>Demo venue location</strong>
                </div>

                <span className="venue-map-disclaimer">
                  Illustrative map only
                </span>
              </div>}

              <div className="venue-address-card">
                <span className="venue-details-eyebrow">
                  {demoVenue ? "DEMONSTRATION ADDRESS" : "VENUE ADDRESS"}
                </span>

                <h3>{venue.demoAddress}</h3>

                <p>
                  {demoVenue ? "This is fictional demonstration information, not the verified venue address." : "Confirm directions and access details with the venue provider."}
                </p>

                {demoVenue && <div className="venue-nearby-landmarks">
                  <span className="venue-details-eyebrow">
                    NEARBY LANDMARK EXAMPLES
                  </span>

                  <p>
                    Shopping district · Main road · Public transportation
                  </p>

                  <small>
                    Illustrative examples only. Actual distances and landmarks
                    are not confirmed.
                  </small>
                </div>}

                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue.location)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="venue-map-link"
                >
                  Explore general area on Google Maps ↗
                </a>
              </div>
            </section>

            <section className="venue-amenities">
              <span className="venue-details-eyebrow">
                WHAT THIS VENUE OFFERS
              </span>

              <h2>Facilities & Amenities</h2>
              <p className="venue-decoration-intro">These are general planning considerations, not confirmed venue-specific inclusions.</p>

              <div className="venue-amenities-grid">
                {venue.amenities.map((amenity) => (
                  <div key={amenity} className="venue-amenity">
                    <span>✦</span>
                    {amenity}
                  </div>
                ))}
              </div>
            </section>

            <section className="venue-planning-panel" aria-label="Venue pricing and packages">
              <h2>Venue pricing and packages</h2>
              <p><strong>{venue.price.toLocaleString()} {venue.currency}</strong> starting venue hire price.</p>
              {demoVenue ? <p>No individual venue packages or included extras have been published. Confirm inclusions and final prices with the host.</p> : <p>View published venue packages and submit a booking request in the <Link to="/event-builder?mode=new">event planner</Link>.</p>}
            </section>

            <VenueRecommendations venue={selectedVenue} eventType={venueEventTypes[eventType]} />
            <VenueCustomerReviews venue={selectedVenue} />

            <section className="venue-decorations">
              <span className="venue-details-eyebrow">
                MAKE IT YOUR OWN
              </span>

              <h2>Decoration & Styling</h2>

              <p className="venue-decoration-intro">
                Choose a style that brings your celebration vision to life.
              </p>

              <div className="venue-decoration-grid">
                {decorationStyles.map((style) => (
                  <button
                    type="button"
                    key={style.id}
                    className={`venue-decoration-card ${
                      selectedDecoration === style.id ? 'selected' : ''
                    }`}
                    onClick={() => setSelectedDecoration(style.id)}
                    aria-pressed={selectedDecoration === style.id}
                  >
                    <div
                      className="venue-decoration-preview"
                      style={{ background: `linear-gradient(135deg, ${style.colors.join(', ')})` }}
                    >
                      <img
                        src={style.image}
                        alt=""
                        loading="lazy"
                        onError={(event) => { event.currentTarget.hidden = true; }}
                      />
                    </div>

                    <div className="venue-decoration-info">
                      <div className="decoration-palette" aria-hidden="true">
                        {style.colors.map((color) => (
                          <span key={color} style={{ backgroundColor: color }} />
                        ))}
                      </div>
                      <h3>{style.name}</h3>
                      <p>{style.description}</p>

                      <span className="decoration-select-label">
                        {selectedDecoration === style.id
                          ? '✓ Selected'
                          : 'Select design'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              <div className="venue-decoration-selection" aria-live="polite">
                <span className="venue-details-eyebrow">
                  YOUR SELECTED STYLE
                </span>

                <h3>{activeDecoration.name}</h3>
                <p>{activeDecoration.description}</p>
                <p className="decoration-disclaimer">
                  Inspiration only. Final availability and pricing must be confirmed with the host.
                </p>
              </div>
            </section>

            {videos.length > 0 && (
              <section className="venue-media">
                <span className="venue-details-eyebrow">
                  MOVING MOMENTS
                </span>

              <h2>Venue Videos</h2>

              <p className="venue-decoration-intro">
                Discover the atmosphere and spaces through video.
              </p>

              <div className="venue-video-grid">
                {videos.map((video) => (
                  <article className="venue-video-card" key={video.id}>
                    <button
                      type="button"
                      className="venue-video-thumbnail"
                      onClick={() => setSelectedVideo(video)}
                      aria-label={`View ${video.title} preview`}
                    >
                      <img src={video.image} alt={video.title} />

                      <span className="venue-video-play">
                        ▶
                      </span>

                      <span className="venue-video-label">
                        Video preview coming soon
                      </span>
                    </button>

                    <div className="venue-video-info">
                      <h3>{video.title}</h3>
                      <p>{video.description}</p>
                    </div>
                  </article>
                ))}
              </div>
              </section>
            )}

            <section className="venue-media">
              <span className="venue-details-eyebrow">
                EXPLORE THE SPACE
              </span>

              <h2>Venue Photo Gallery</h2>

              <p className="venue-decoration-intro">
                Explore the different spaces and details of the venue.
              </p>

              {gallery.length > 0 ? (
                <div className="venue-photo-grid">
                  {gallery.map((image, index) => (
                    <button
                      type="button"
                      key={image.id}
                      className="venue-photo-card"
                      onClick={() => {
                        setActiveImage(index);
                        setLightboxOpen(true);
                      }}
                    >
                      <img src={image.image} alt={image.label} />
                      <span>{image.label}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="venue-decoration-intro" role="status">
                  No venue photos are available yet.
                </p>
              )}
            </section>

          </div>

          <aside className="venue-booking-card">

            <span className="venue-details-eyebrow">
              YOUR SPECIAL DAY STARTS HERE
            </span>

            <h2>Plan your celebration</h2>

            <p>
              Tell us about your event and explore your venue options.
            </p>

            <form onSubmit={handleEstimate}>

              <div className="booking-field">
                <label htmlFor="event-type">Event type</label>

                <select
                  id="event-type"
                  value={eventType}
                  onChange={(e) => {
                    setEventType(e.target.value);
                    clearEstimate();
                  }}
                >
                  <option>Wedding</option>
                  <option>Birthday</option>
                  <option>Engagement</option>
                  <option>Corporate Event</option>
                  <option>Private Party</option>
                  <option>Other</option>
                </select>
              </div>

              <fieldset className="booking-field booking-nature-field">
                <legend>Event nature</legend>

                <div className="booking-radio-group">
                  {['Professional', 'Private'].map((nature) => (
                    <label key={nature}>
                      <input
                        type="radio"
                        name="event-nature"
                        value={nature}
                        checked={eventNature === nature}
                        onChange={(e) => {
                          setEventNature(e.target.value);
                          clearEstimate();
                        }}
                      />
                      {nature}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="booking-field">
                <label htmlFor="event-date">Event date</label>

                <input
                  id="event-date"
                  type="date"
                  value={eventDate}
                  min={today}
                  onChange={(e) => {
                    setEventDate(e.target.value);

                    if (endDate && e.target.value > endDate) {
                      setEndDate('');
                    }

                    clearEstimate();
                  }}
                  required
                />
              </div>

              <div className="booking-field">
                <label htmlFor="event-end-date">End date</label>

                <input
                  id="event-end-date"
                  type="date"
                  value={endDate}
                  min={eventDate || today}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    clearEstimate();
                  }}
                  required
                />
              </div>

              <div className="booking-time-grid">
                <div className="booking-field">
                  <label htmlFor="start-time">Start time</label>

                  <input
                    id="start-time"
                    type="time"
                    value={startTime}
                    onChange={(e) => {
                      setStartTime(e.target.value);
                      clearEstimate();
                    }}
                    required
                  />
                </div>

                <div className="booking-field">
                  <label htmlFor="end-time">End time</label>

                  <input
                    id="end-time"
                    type="time"
                    value={endTime}
                    min={eventDate === endDate ? startTime : undefined}
                    onChange={(e) => {
                      setEndTime(e.target.value);
                      clearEstimate();
                    }}
                    required
                  />
                </div>
              </div>

              <div className="booking-field">
                <label htmlFor="guest-count">Number of guests</label>

                <input
                  id="guest-count"
                  type="number"
                  min="1"
                  max={venue.capacity}
                  value={guests}
                  onChange={(e) => {
                    setGuests(e.target.value);
                    clearEstimate();
                  }}
                  required
                />

                <small>
                  Maximum capacity: {venue.capacity} guests
                </small>
              </div>

              <label className="booking-accommodation">
                <input
                  type="checkbox"
                  checked={accommodation}
                  onChange={(e) => {
                    setAccommodation(e.target.checked);
                    clearEstimate();
                  }}
                />
                <span>Need accommodation?</span>
              </label>

              <div className="venue-booking-price">
                <span>Venue starting price</span>

                <strong>
                  {venue.price.toLocaleString()} {venue.currency}
                </strong>
              </div>

              {validationError && (
                <p className="booking-validation-error" role="alert">
                  {validationError}
                </p>
              )}

              <button
                type="submit"
                className="venue-booking-button"
              >
                Estimate venue price
              </button>

              {estimateRequested && (
                <output className="booking-estimate-result">
                  <strong>Your event details are ready!</strong>

                  <span className="booking-estimate-line">{eventType} · {eventNature}</span>

                  <span className="booking-estimate-line">
                    {guests} guests · {eventDate} to {endDate}
                  </span>

                  <span className="booking-estimate-line">
                    {startTime} – {endTime}
                  </span>

                  <span className="booking-estimate-line">
                    Accommodation: {accommodation ? 'Required' : 'Not required'}
                  </span>

                  <span className="booking-estimate-line">
                    Starting venue price: {venue.price.toLocaleString()} {venue.currency}
                  </span>

                  <small>
                    This is an indicative starting price, not a confirmed quote.
                    No request has been submitted. Live booking is available only for supported database venues.
                  </small>
                </output>
              )}

              <span className="venue-booking-note">
                Availability and final pricing will be confirmed with the host.
              </span>

            </form>
            <VenuePlanningActions
              key={venueId}
              venue={selectedVenue}
              period={buildVenuePeriod(eventDate, endDate, startTime, endTime)}
              eventType={venueEventTypes[eventType]}
              guests={guests}
            />
          </aside>

        </div>
      </div>

      {lightboxOpen && gallery.length > 0 && (
        <VenueViewer className="venue-lightbox" label="Venue photo viewer" onClose={closeViewer}>
          <button
            type="button"
            className="venue-lightbox-close"
            onClick={closeViewer}
            aria-label="Close photo viewer"
          >
            ×
          </button>

          <button
            type="button"
            className="venue-lightbox-arrow previous"
            onClick={() => {
              setActiveImage((current) => (current - 1 + gallery.length) % gallery.length);
            }}
            aria-label="Previous photo"
          >
            ‹
          </button>

          <div
            className="venue-lightbox-content"
          >
            <img
              src={gallery[activeImage].image}
              alt={gallery[activeImage].label}
            />

            <p>
              {gallery[activeImage].label} · {activeImage + 1} / {gallery.length}
            </p>
          </div>

          <button
            type="button"
            className="venue-lightbox-arrow next"
            onClick={() => {
              setActiveImage((current) => (current + 1) % gallery.length);
            }}
            aria-label="Next photo"
          >
            ›
          </button>
        </VenueViewer>
      )}

      {selectedVideo && (
        <VenueViewer className="venue-lightbox venue-video-message" label="Video preview information" onClose={closeViewer}>
          <div
            className="venue-video-message-card"
          >
            <button
              type="button"
              className="venue-lightbox-close"
              onClick={closeViewer}
              aria-label="Close video preview"
            >
              ×
            </button>

            <span className="venue-details-eyebrow">
              GATHER VENUE COLLECTION
            </span>

            <h2>{selectedVideo.title}</h2>

            <p>{selectedVideo.description}</p>

            <p>
              The video preview is not connected yet. A real venue video
              can be added when the media is available.
            </p>

            <button
              type="button"
              className="venue-booking-button"
              onClick={closeViewer}
            >
              Close preview
            </button>
          </div>
        </VenueViewer>
      )}

    </main>
  );
}

export default VenueDetails;
