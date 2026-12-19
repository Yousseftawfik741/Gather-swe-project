import { useState } from 'react';
import { Link } from 'react-router-dom';

import { EVENT_STATUSES } from '../../utils/eventCollectionStorage';
import { getPlanningProgress } from '../../utils/eventPlanningProgress';

import {
  getEventOccasionKey,
  getEventOccasionLabel
} from '../../utils/eventOccasions';

import { venues } from '../../data/venues';

import './EventCard.css';
import './EventCardImages.css';

const eventTypes = Object.freeze({
  WEDDING: {
    symbol: '\u2661',
    theme: 'wedding',
    image: '/images/wedding-marketplace/introduction/villa-wedding-couple.jpg'
  },
  BIRTHDAY: {
    symbol: '\u2726',
    theme: 'birthday',
    image: '/images/birthday-discovery/birthday-cake.jpg'
  },
  ENGAGEMENT: {
    symbol: '\u25C7',
    theme: 'wedding',
    image: '/images/wedding-discovery/romantic-couple.jpg'
  },
  BUSINESS: {
    symbol: '\u25C7',
    theme: 'corporate',
    image: '/images/corporate/corporate-hero.jpg'
  },
  CONFERENCE: {
    symbol: '\u2727',
    theme: 'corporate',
    image: '/images/corporate/corporate-hero.jpg'
  },
  GRADUATION: {
    symbol: '\u2726',
    theme: 'other',
    image: '/images/celebrations/graduation.png'
  },
  ANNIVERSARY: {
    symbol: '\u2661',
    theme: 'wedding',
    image: '/images/celebrations/celebrations-hero-5.jpg'
  },
  PRIVATE_PARTY: {
    symbol: '\u2727',
    theme: 'other',
    image: '/images/celebrations/celebrations-hero-6.jpg'
  },
  OTHER: {
    symbol: '\u2727',
    theme: 'other',
    image: '/images/celebrations/celebrations-hero.jpg'
  }
});

const statusLabels = Object.freeze({
  [EVENT_STATUSES.DRAFT]: 'Draft',
  [EVENT_STATUSES.PLANNED]: 'Planned',
  [EVENT_STATUSES.COMPLETED]: 'Completed'
});

function formatEventDate(value) {
  if (!value) {
    return 'Date not selected';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Date not selected';
  }

  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

function getGuestCount(event) {
  if (
    event.guestCount === '' ||
    event.guestCount == null
  ) {
    return 'Not specified';
  }

  const count = Number(event.guestCount);

  if (!Number.isInteger(count) || count < 0) {
    return 'Not specified';
  }

  return `${count.toLocaleString('en-GB')} ${
    count === 1 ? 'guest' : 'guests'
  }`;
}

function EventCardCover({
  eventType,
  occasionLabel,
  statusLabel
}) {
  const [failedImage, setFailedImage] = useState('');

  const imagePath = eventType.image
    ? `${process.env.PUBLIC_URL || ''}${eventType.image}`
    : '';

  const hasImage = Boolean(
    imagePath &&
    failedImage !== imagePath
  );

  return (
    <div
      className={[
        'gather-event-card-cover',
        `gather-event-card-cover--${eventType.theme}`,
        hasImage ? 'gather-event-card-cover--photo' : ''
      ].filter(Boolean).join(' ')}
    >
      {hasImage ? (
        <>
          <img
            className="gather-event-card-photo"
            src={imagePath}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailedImage(imagePath)}
          />

          <div
            className="gather-event-card-photo-overlay"
            aria-hidden="true"
          />
        </>
      ) : (
        <>
          <div
            className="gather-event-card-decoration"
            aria-hidden="true"
          />

          <span
            className="gather-event-card-symbol"
            aria-hidden="true"
          >
            {eventType.symbol}
          </span>
        </>
      )}

      <span
        className={`gather-event-card-status gather-event-card-status--${statusLabel.toLowerCase()}`}
      >
        {statusLabel}
      </span>

      <span className="gather-event-card-type">
        {occasionLabel}
      </span>
    </div>
  );
}

function EventCard({ record, onOpen }) {
  if (!record?.event) {
    return null;
  }

  const { event, status, venue } = record;

  const occasionKey = getEventOccasionKey(event);

  const eventType = Object.hasOwn(eventTypes, occasionKey)
    ? eventTypes[occasionKey]
    : eventTypes.OTHER;

  const occasionLabel = getEventOccasionLabel(event);

  const statusLabel = Object.hasOwn(statusLabels, status)
    ? statusLabels[status]
    : statusLabels[EVENT_STATUSES.DRAFT];

  const progress = getPlanningProgress(record);

  const title =
    event.title?.trim() || 'Untitled Event';

  const selectedMarketplaceVenue = venues.find(
    (item) => item.id === venue?.venueId
  );

  const venueName =
    selectedMarketplaceVenue?.name ||
    venue?.externalVenueName?.trim() ||
    '';

  const venueAddress =
    selectedMarketplaceVenue?.address ||
    venue?.externalVenueAddress?.trim() ||
    '';

  const venueCity =
    selectedMarketplaceVenue?.city ||
    venue?.externalVenueCity?.trim() ||
    '';

  const eventCity = event.city?.trim() || '';

  const isDraft =
    status === EVENT_STATUSES.DRAFT;

  const actionLabel = isDraft
    ? 'Continue Planning'
    : 'View Event';

  return (
    <article className="gather-event-card">
      <EventCardCover
        eventType={eventType}
        occasionLabel={occasionLabel}
        statusLabel={statusLabel}
      />

      <div className="gather-event-card-content">
        <h3 className="gather-event-card-title">
          {title}
        </h3>

        <div className="gather-event-card-details">
          <div className="gather-event-card-detail">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <rect
                x="3"
                y="5"
                width="18"
                height="16"
                rx="2"
              />

              <path d="M16 3v4M8 3v4M3 10h18" />
            </svg>

            <span>
              {formatEventDate(event.startDate)}
            </span>
          </div>

          <div className="gather-event-card-detail">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>

            <div className="gather-event-card-location">
              {venueName ? (
                <>
                  <span>{venueName}</span>

                  {venueCity && (
                    <span>{venueCity}</span>
                  )}

                  {!venueCity && venueAddress && (
                    <span>{venueAddress}</span>
                  )}
                </>
              ) : (
                <span>
                  {eventCity || 'Location not selected'}
                </span>
              )}
            </div>
          </div>

          <div className="gather-event-card-detail">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <circle cx="9" cy="7" r="3" />
              <path d="M3 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5v2" />
            </svg>

            <span>{getGuestCount(event)}</span>
          </div>
        </div>

        <div className="gather-event-card-progress">
          <div className="gather-event-card-progress-header">
            <span>Planning progress</span>

            <strong>{progress}%</strong>
          </div>

          <progress
            className="gather-event-card-progress-track"
            aria-label={`Planning progress for ${title}`}
            max={100}
            value={progress}
          />
        </div>

        <button
          type="button"
          className="gather-event-card-action"
          aria-label={`${actionLabel}: ${title}`}
          disabled={typeof onOpen !== 'function'}
          onClick={() => onOpen(record.id)}
        >
          <span>{actionLabel}</span>

          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <path d="M4 12h15M13 6l6 6-6 6" />
          </svg>
        </button>

        {record.id && (
          <>
            <Link
              to={`/my-events/${encodeURIComponent(record.id)}/dashboard`}
              className="gather-event-card-guests-action"
              aria-label={`Open event dashboard for ${title}`}
            >
              Event Dashboard
            </Link>

            <Link
              to={`/my-events/${encodeURIComponent(record.id)}/guests`}
              className="gather-event-card-guests-action"
              aria-label={`Manage guests for ${title}`}
            >
              Manage Guests
            </Link>

            <Link
              to={`/my-events/${encodeURIComponent(record.id)}/budget`}
              className="gather-event-card-guests-action"
              aria-label={`Manage budget for ${title}`}
            >
              Manage Budget
            </Link>
          </>
        )}
      </div>
    </article>
  );
}

export default EventCard;