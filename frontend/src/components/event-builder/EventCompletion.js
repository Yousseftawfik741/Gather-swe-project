
import { Link } from 'react-router-dom';
import './EventCompletion.css';

const eventTypes = {
  WEDDING: 'Wedding',
  BIRTHDAY: 'Birthday',
  CORPORATE: 'Corporate event',
  OTHER: 'Other celebration'
};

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
    maximumFractionDigits: 2
  }).format(Number(value));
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
  const totalExpenses = expenses.reduce(
    (total, expense) =>
      total + Number(expense.amount),
    0
  );

  const confirmedGuests = guests.filter(
    (guest) => guest.status === 'Confirmed'
  ).length;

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
          {eventTypes[event.type] || 'Celebration'}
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
            value={
              venue.externalVenueName ||
              'Not selected'
            }
          />

          <CompletionDetail
            label="Expected guests"
            value={
              event.guestCount === ''
                ? 'Not specified'
                : `${event.guestCount} guests`
            }
          />

          <CompletionDetail
            label="Planned budget"
            value={formatCurrency(
              event.plannedBudget
            )}
          />

          <CompletionDetail
            label="Recorded expenses"
            value={formatCurrency(totalExpenses)}
          />

          <CompletionDetail
            label="Selected services"
            value={`${selectedServices.length} services`}
          />

          <CompletionDetail
            label="Confirmed guests"
            value={`${confirmedGuests} guests`}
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
