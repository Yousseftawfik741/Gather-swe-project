import { Link } from 'react-router-dom';
import { venues } from '../../data/venues';
import { getEventOccasionLabel } from '../../utils/eventOccasions';
import './EventCompletion.css';

function formatDate(value) {
  if (!value) {
    return 'Not specified';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Not specified';
  }

  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

function formatCurrency(value) {
  if (
    value === '' ||
    value === null ||
    value === undefined ||
    !Number.isFinite(Number(value))
  ) {
    return 'Not specified';
  }

  return new Intl.NumberFormat('en-EG', {
    style: 'currency',
    currency: 'EGP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(value));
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

function CompletionDetail({ label, value }) {
  return (
    <div className="event-completion-detail">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function EventCompletion({
  event,
  venue,
  selectedServices,
  expenses,
  guests,
  onEdit,
  isDraftSaved,
  isPastEvent = false
}) {
  const selectedMarketplaceVenue = venues.find(
    (item) => item.id === venue.venueId
  );

  const venueName =
    selectedMarketplaceVenue?.name ||
    venue.externalVenueName ||
    'Not selected';

  const venueAddress =
    selectedMarketplaceVenue?.address ||
    venue.externalVenueAddress ||
    '';

  const venueCity =
    selectedMarketplaceVenue?.city ||
    venue.externalVenueCity ||
    '';

  const totalExpenses = expenses.reduce(
    (total, expense) =>
      total + Number(expense.amount || 0),
    0
  );

  const confirmedGuests = guests.filter(
    (guest) => guest.status === 'Confirmed'
  ).length;

  const occasionLabel = getEventOccasionLabel(event, {
    fallback: 'Celebration',
    otherLabel: 'Other celebration',
    corporateLabel: 'Corporate event'
  });

  return (
    <section className="event-completion">
      <div
        className="event-completion-icon"
        aria-hidden="true"
      >
        ✓
      </div>

      <span className="event-builder-eyebrow">
        {isPastEvent
          ? 'YOUR BEAUTIFUL MEMORIES'
          : 'YOUR CELEBRATION AWAITS'}
      </span>

      <h2>
        {isPastEvent
          ? 'Your completed event.'
          : 'Your event plan is ready!'}
      </h2>

      <p className="event-completion-description">
        {isPastEvent
          ? 'Revisit the planning details of your completed celebration.'
          : "Every beautiful celebration begins with a plan. You've taken the first step toward yours."}
      </p>

      <div className="event-completion-summary">
        <span className="event-completion-type">
          {occasionLabel}
        </span>

        <h3>{event.title}</h3>

        <dl className="event-completion-details">
          <CompletionDetail
            label="Planning status"
            value={isPastEvent ? 'Completed' : 'Planned'}
          />

          <CompletionDetail
            label="Event date"
            value={formatDate(event.startDate)}
          />

          <CompletionDetail
            label="Location"
            value={event.city || 'Not specified'}
          />

          <CompletionDetail
            label="Venue"
            value={venueName}
          />

          <CompletionDetail
            label="Venue address"
            value={venueAddress || 'Not specified'}
          />

          <CompletionDetail
            label="Venue city"
            value={venueCity || 'Not specified'}
          />

          <CompletionDetail
            label="Expected guests"
            value={formatGuestCount(event.guestCount)}
          />

          <CompletionDetail
            label="Planned budget"
            value={formatCurrency(event.plannedBudget)}
          />

          <CompletionDetail
            label="Recorded expenses"
            value={formatCurrency(totalExpenses)}
          />

          <CompletionDetail
            label="Selected services"
            value={`${selectedServices.length} ${
              selectedServices.length === 1 ? 'service' : 'services'
            }`}
          />

          <CompletionDetail
            label="Confirmed guests"
            value={`${confirmedGuests} ${
              confirmedGuests === 1 ? 'guest' : 'guests'
            }`}
          />
        </dl>
      </div>

      <div className="event-completion-actions">
        <Link
          to="/my-events"
          className="event-completion-primary"
          onClick={() => window.scrollTo(0, 0)}
        >
          Return to My Events →
        </Link>

        {!isPastEvent && (
          <button
            type="button"
            className="event-completion-secondary"
            onClick={onEdit}
            disabled={typeof onEdit !== 'function'}
          >
            Edit Event Plan
          </button>
        )}
      </div>

      <p className="event-completion-note">
        {isDraftSaved
          ? 'Your event plan is saved in this browser.'
          : 'Your event plan has not been saved in this browser.'}
        {' '}
        Saving an event plan does not confirm any bookings.
      </p>
    </section>
  );
}

export default EventCompletion;