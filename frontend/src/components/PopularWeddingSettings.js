import { useEffect, useState } from 'react';
import { demoListingsEnabled } from '../utils/demoListings';
import { loadPublishedVenues, venueDiscoveryOptions } from '../utils/useLiveDiscoveryOptions';
import { useNavigate } from 'react-router-dom';
import WeddingSearchIcon from './WeddingSearchIcon';

import {
  buildWeddingSearchDestination
} from '../utils/weddingSearch';

import { venues } from '../data/venues';

import './PopularWeddingSettings.css';

const weddingSettings = [
  {
    id: 'gardens',
    title: 'Garden weddings',
    description:
      'Celebrate your love surrounded by beautiful gardens and natural elegance.',
    venueType: 'Gardens',
    icon: 'gardens'
  },
  {
    id: 'hotels',
    title: 'Luxury hotel weddings',
    description:
      'Discover elegant hotels for sophisticated and unforgettable celebrations.',
    venueType: 'Hotels',
    icon: 'ballrooms'
  },
  {
    id: 'beach-resorts',
    title: 'Beachfront weddings',
    description:
      'Celebrate your special day surrounded by beautiful coastal scenery.',
    venueType: 'Beach Resorts',
    icon: 'outdoor'
  }
];

function getAvailableSettings(records) {
  return weddingSettings
  .map((setting) => ({
    ...setting,
    venue: records.find(
      (venue) => venue.type === setting.venueType
    )
  }))
  .filter((setting) => Boolean(setting.venue));
}

function PopularWeddingSettings() {
  const navigate = useNavigate();
  const [records, setRecords] = useState(() => demoListingsEnabled ? venues : []);
  const [loading, setLoading] = useState(!demoListingsEnabled);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (demoListingsEnabled) return undefined;
    let active = true;
    loadPublishedVenues('wedding').then(result => { if (active) setRecords(result); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const availableSettings = getAvailableSettings(records);

  function handleExplore(setting) {
    const result = buildWeddingSearchDestination({
      category: 'venues',
      venueType: setting.venueType
    }, undefined, demoListingsEnabled ? undefined : venueDiscoveryOptions(records));

    if (result.isValid) {
      void navigate(result.destination);
      window.scrollTo(0, 0);
    }
  }

  return (
    <section
      className="popular-wedding-settings"
      aria-labelledby="popular-wedding-heading"
    >
      <div className="popular-wedding-heading">
        <span className="popular-wedding-eyebrow">
          FIND YOUR PERFECT SETTING
        </span>

        <h2 id="popular-wedding-heading">
          Popular wedding{' '}
          <span>settings.</span>
        </h2>

        <p>
          From romantic gardens to elegant hotels and
          beautiful beachfront resorts, discover a
          setting that feels uniquely yours.
        </p>
      </div>

      {loading && <p role="status">Loading published wedding settings…</p>}
      {failed && <p role="alert">Unable to load wedding settings.</p>}
      {!loading && !failed && !availableSettings.length && <p>No wedding settings have been published yet.</p>}
      <div className="popular-wedding-grid">
        {availableSettings.map((setting) => (
          <article
            key={setting.id}
            className="popular-wedding-card"
          >
            <div className="popular-wedding-image">
              {setting.venue.images[0] && <img
                src={setting.venue.images[0]}
                alt={setting.title}
                loading="lazy"
                decoding="async"
              />}
            </div>

            <div className="popular-wedding-card-content">
              <div className="popular-wedding-icon">
                <WeddingSearchIcon
                  name={setting.icon}
                  size={28}
                />
              </div>

              <h3>{setting.title}</h3>

              <p>{setting.description}</p>

              <button
                type="button"
                className="popular-wedding-explore"
                aria-label={`Explore ${setting.title.toLowerCase()}`}
                onClick={() => handleExplore(setting)}
              >
                <span>Explore collection</span>

                <WeddingSearchIcon
                  name="arrow"
                  size={18}
                />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default PopularWeddingSettings;