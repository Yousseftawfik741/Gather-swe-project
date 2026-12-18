import { EVENT_STATUSES } from '../../utils/eventCollectionStorage';
import { getPlanningProgress } from '../../utils/eventPlanningProgress';
import { getEventOccasionLabel } from '../../utils/eventOccasions';
import { venues } from '../../data/venues';
import './FeaturedEvent.css';

function formatDate(value) {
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

function formatBudget(value) {
  if (
    value === '' ||
    value == null ||
    !Number.isFinite(Number(value)) ||
    Number(value) < 0
  ) {
    return 'Not specified';
  }

  return `${Number(value).toLocaleString('en-GB')} EGP`;
}

function formatGuestCount(value) {
  if (value === '' || value == null) {
    return 'Not specified';
  }

  const count = Number(value);

  if (!Number.isInteger(count) || count < 0) {
    return 'Not specified';
  }

  return `${count.toLocaleString('en-GB')} ${
    count === 1 ? 'guest' : 'guests'
  }`;
}

function getDaysRemaining(value) {
  const today = new Date();
  const eventDate = new Date(value);

  const todayDay = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const eventDay = Date.UTC(
    eventDate.getFullYear(),
    eventDate.getMonth(),
    eventDate.getDate()
  );

  return Math.max(
    0,
    Math.round(
      (eventDay - todayDay) / 86400000
    )
  );
}

function getCountdownLabel(daysRemaining) {
  if (daysRemaining === 0) {
    return 'Today is the day';
  }

  if (daysRemaining === 1) {
    return 'Day to go';
  }

  return 'Days to go';
}

export function getFeaturedEvent(events) {
  if (!Array.isArray(events)) {
    return null;
  }

  const now = Date.now();

  const upcomingEvents = events.filter((record) => {
    if (
      !record?.event?.startDate ||
      record.status === EVENT_STATUSES.COMPLETED
    ) {
      return false;
    }

    const timestamp = new Date(
      record.event.startDate
    ).getTime();

    return (
      Number.isFinite(timestamp) &&
      timestamp >= now
    );
  });

  upcomingEvents.sort(
    (first, second) =>
      new Date(first.event.startDate).getTime() -
      new Date(second.event.startDate).getTime()
  );

  return upcomingEvents[0] || null;
}

function FeaturedEvent({ events, onOpen, onCreate }) {
  const record = getFeaturedEvent(events);

  if (!record) {
    return (
      <section className="gather-featured-event gather-featured-event--empty">
        <div className="gather-featured-copy">
          <span className="gather-featured-eyebrow">
            Beautiful moments begin here
          </span>

          <h2>Your next celebration awaits.</h2>

          <p>
            Create an event and bring every detail
            of your vision together in one place.
          </p>

          <button
            type="button"
            className="gather-featured-action"
            onClick={onCreate}
            disabled={typeof onCreate !== 'function'}
          >
            {'Create an Event '}
            <span aria-hidden="true">→</span>
          </button>
        </div>

        <div
          className="gather-featured-empty-decoration"
          aria-hidden="true"
        >
          ✧
        </div>
      </section>
    );
  }

  const { event, venue, status } = record;

  const title =
    event.title?.trim() || 'Untitled Event';

  const eventType = getEventOccasionLabel(event);

  const selectedMarketplaceVenue = venues.find(
    (item) => item.id === venue?.venueId
  );

  const venueName =
    selectedMarketplaceVenue?.name ||
    venue?.externalVenueName?.trim() ||
    '';

  const venueCity =
    selectedMarketplaceVenue?.city ||
    venue?.externalVenueCity?.trim() ||
    '';

  let location = event.city?.trim() || 'Location not selected';

  if (venueName && venueCity) {
    location = `${venueName}, ${venueCity}`;
  } else if (venueName) {
    location = venueName;
  }

  const daysRemaining = getDaysRemaining(
    event.startDate
  );

  const countdownLabel =
    getCountdownLabel(daysRemaining);

  const progress = getPlanningProgress(record);

  const isDraft =
    status === EVENT_STATUSES.DRAFT;

  return (
    <section
      className="gather-featured-event"
      aria-label="Next upcoming event"
    >
      <div className="gather-featured-copy">
        <span className="gather-featured-eyebrow">
          Your next celebration
        </span>

        <div className="gather-featured-labels">
          <span>{eventType}</span>

          <span className="gather-featured-status">
            {isDraft ? 'Draft' : 'Planned'}
          </span>
        </div>

        <h2>{title}</h2>

        <p className="gather-featured-location">
          {formatDate(event.startDate)}
          <span aria-hidden="true"> · </span>
          {location}
        </p>

        <div className="gather-featured-metrics">
          <div>
            <span>Expected guests</span>

            <strong>
              {formatGuestCount(event.guestCount)}
            </strong>
          </div>

          <div>
            <span>Planned budget</span>

            <strong>
              {formatBudget(event.plannedBudget)}
            </strong>
          </div>
        </div>

        <div className="gather-featured-progress">
          <div className="gather-featured-progress-heading">
            <span>Planning progress</span>
            <strong>{progress}%</strong>
          </div>

          <progress
            className="gather-featured-progress-track"
            aria-label="Featured event planning progress"
            max={100}
            value={progress}
          />
        </div>

        <button
          type="button"
          className="gather-featured-action"
          disabled={typeof onOpen !== 'function'}
          onClick={() => onOpen(record.id)}
        >
          {isDraft ? 'Continue Planning' : 'View Event'}
          <span aria-hidden="true">→</span>
        </button>
      </div>

      <div className="gather-featured-visual">
        <div className="gather-featured-countdown">
          <span className="gather-featured-countdown-label">
            The countdown begins
          </span>

          <strong>
            {daysRemaining.toLocaleString('en-GB')}
          </strong>

          <span className="gather-featured-countdown-unit">
            {countdownLabel}
          </span>

          <div
            className="gather-featured-ornament"
            aria-hidden="true"
          >
            <span />
            {'✧'}
            <span />
          </div>

          <p>Make every moment count.</p>
        </div>
      </div>
    </section>
  );
}

export default FeaturedEvent;