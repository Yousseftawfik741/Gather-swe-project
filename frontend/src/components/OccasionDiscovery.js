
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import { loadPublishedVenues } from '../utils/useLiveDiscoveryOptions';
import { serviceCategoryImage } from '../utils/serviceCategoryImage';
import './OccasionDiscovery.css';

function DiscoveryCards({ heading, items, id }) {
  return (
    <section
      className="occasion-section"
      aria-labelledby={id}
    >
      <h2 id={id}>{heading}</h2>

      <div className="occasion-discovery-grid">
        {items.map((item) => (
          <Link
            key={item.id}
            to={item.href}
            className="occasion-discovery-card"
          >
            {item.image && (
              <img
                src={item.image}
                alt=""
                loading="lazy"
              />
            )}

            <div className="occasion-discovery-card-content">
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              <span className="occasion-card-action">
                {item.action || 'Explore'} →
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function OccasionDiscovery({ config }) {
  const navigate = useNavigate();

  const [selectedTypeId, setSelectedTypeId] = useState(
    config.eventTypes[0].id
  );

  const selectedType =
    config.eventTypes.find(
      (type) => type.id === selectedTypeId
    ) || config.eventTypes[0];

  const apiOccasion = selectedType.occasion === 'corporate' ? 'business' : selectedType.occasion === 'private-party' ? 'other' : selectedType.occasion;
  const venueHref = `/venues?occasion=${encodeURIComponent(apiOccasion)}`;
  const [liveVenues, setLiveVenues] = useState({ key: '', records: [], status: 'loading' });
  useEffect(() => {
    let active = true;
    loadPublishedVenues(apiOccasion).then(records => {
      if (active) setLiveVenues({ key: apiOccasion, records, status: 'ready' });
    }).catch(() => {
      if (active) setLiveVenues({ key: apiOccasion, records: [], status: 'error' });
    });
    return () => { active = false; };
  }, [apiOccasion]);
  const venueStatus = liveVenues.key === apiOccasion ? liveVenues.status : 'loading';
  const venueItems = venueStatus === 'ready' ? liveVenues.records.slice(0, 6).map(venue => ({
    id: venue.id,
    title: venue.name,
    description: [venue.type, venue.city, `Capacity: ${venue.capacity} guests`].filter(Boolean).join(' · '),
    image: venue.images?.[0],
    href: `/venues/${encodeURIComponent(venue.id)}`,
    action: 'View venue'
  })) : [];
  const serviceItems = config.services.map(item => ({
    ...item,
    href: item.href + '?occasion=' + encodeURIComponent(selectedType.occasion),
    image: serviceCategoryImage(item.href.split('/').pop(), config.id === 'entertainment' ? 'live' : selectedType.occasion)
  }));

  function handleStartPlanning() {
    void navigate('/event-builder?mode=new', {
      state: {
        occasion: selectedType.occasion
      }
    });
  }

  return (
    <div className={`occasion-page occasion-page--${config.id}`}>
      <Navbar />

      <main>
        <section
          className="occasion-hero"
          style={{
            '--occasion-hero-image': config.hero.image
              ? `url("${config.hero.image}")`
              : 'none'
          }}
          aria-labelledby={`${config.id}-title`}
        >
          <div className="occasion-hero-inner">
            <div className="occasion-hero-content">
              <h1 id={`${config.id}-title`}>
                {config.hero.title}
              </h1>

              <p>{config.hero.description}</p>

              <div className="occasion-actions">
                <button
                  type="button"
                  className="occasion-button occasion-button--primary"
                  onClick={handleStartPlanning}
                >
                  Start Planning
                </button>

                <Link
                  to={venueHref}
                  className="occasion-button occasion-button--outline"
                >
                  Explore Venues
                </Link>
              </div>
            </div>
          </div>
        </section>

        <div className="occasion-page-container">
          <section
            className="occasion-section"
            aria-labelledby={`${config.id}-types`}
          >
            <fieldset className="occasion-type-fieldset">
              <legend
                id={`${config.id}-types`}
                className="occasion-section-heading"
              >
                {config.selectionTitle}
              </legend>

              <div className="occasion-type-grid">
                {config.eventTypes.map((type) => (
                  <button
                    key={type.id}
                    type="button"
                    className={`occasion-type-card ${
                      selectedTypeId === type.id
                        ? 'occasion-type-card--selected'
                        : ''
                    }`}
                    aria-pressed={selectedTypeId === type.id}
                    onClick={() => setSelectedTypeId(type.id)}
                  >
                    <span className="occasion-type-title">
                      {type.title}
                    </span>

                    <span className="occasion-type-description">
                      {type.description}
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="occasion-selection-actions">
              <button
                type="button"
                className="occasion-button occasion-button--primary"
                onClick={handleStartPlanning}
              >
                Plan This Event
              </button>

              <Link
                to={venueHref}
                className="occasion-text-link"
              >
                Find suitable venues →
              </Link>
            </div>
          </section>

          {venueStatus === 'loading' && <p role="status">Loading approved venues…</p>}
          {venueStatus === 'error' && <p role="alert">Unable to load approved venues. <Link to={venueHref}>Browse venues</Link></p>}
          {venueStatus === 'ready' && !venueItems.length && <p>No approved venues match this occasion yet.</p>}
          {venueItems.length > 0 && <DiscoveryCards
            id={`${config.id}-venues`}
            heading={config.venuesTitle}
            items={venueItems}
          />}

          <DiscoveryCards
            id={`${config.id}-services`}
            heading={config.servicesTitle}
            items={serviceItems}
          />
        </div>

        <section className="occasion-bottom-cta">
          <h2>{config.ctaTitle}</h2>

          <button
            type="button"
            className="occasion-button occasion-button--primary"
            onClick={handleStartPlanning}
          >
            Start Planning
          </button>
        </section>
      </main>

      <Footer />
    </div>
  );
}
