import { venues } from '../../data/venues';
import { getEventOccasionLabel } from '../../utils/eventOccasions';
import './EventReview.css';

function formatCurrency(amount) {
  return `EGP ${Number(amount || 0).toLocaleString('en-US', {
    maximumFractionDigits: 2
  })}`;
}

function formatDate(value) {
  if (!value) {
    return 'Not specified';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Not specified';
  }

  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

function getReviewVenue(venue) {
  if (!venue) {
    return null;
  }

  if (venue.venueId) {
    const marketplaceVenue = venues.find(
      (item) => item.id === venue.venueId
    );

    if (!marketplaceVenue) {
      return null;
    }

    return {
      name: marketplaceVenue.name || 'Not specified',
      address: marketplaceVenue.address || 'Not specified',
      city: marketplaceVenue.city || 'Not specified'
    };
  }

  if (venue.externalVenueName?.trim()) {
    return {
      name: venue.externalVenueName.trim(),
      address:
        venue.externalVenueAddress?.trim() ||
        'Not specified',
      city:
        venue.externalVenueCity?.trim() ||
        'Not specified'
    };
  }

  return null;
}

function ReviewField({ label, value }) {
  return (
    <div className="event-review-field">
      <dt>{label}</dt>
      <dd>{value ?? 'Not specified'}</dd>
    </div>
  );
}

function ReviewSection({
  title,
  subtitle,
  step,
  onEdit,
  children
}) {
  return (
    <section className="event-review-section">
      <div className="event-review-section-header">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>

        <button
          type="button"
          className="event-review-edit"
          onClick={() => onEdit(step)}
          aria-label={`Edit ${title.toLowerCase()}`}
        >
          Edit
        </button>
      </div>

      <div className="event-review-section-content">
        {children}
      </div>
    </section>
  );
}

function ReviewVenueDetails({ venue }) {
  const selectedVenue = getReviewVenue(venue);

  if (selectedVenue) {
    return (
      <dl className="event-review-fields">
        <ReviewField
          label="Venue name"
          value={selectedVenue.name}
        />

        <ReviewField
          label="Venue address"
          value={selectedVenue.address}
        />

        <ReviewField
          label="Venue city"
          value={selectedVenue.city}
        />
      </dl>
    );
  }

  if (venue?.venueId) {
    return (
      <p className="event-review-warning" role="alert">
        The selected marketplace venue could not be found.
        Please review your venue selection.
      </p>
    );
  }

  return (
    <p className="event-review-empty">
      No venue selected yet.
    </p>
  );
}

function EventReview({
  event,
  venue,
  selectedServices,
  expenses,
  guests,
  onEdit
}) {
  const totalExpenses = expenses.reduce(
    (total, expense) =>
      total + Number(expense.amount || 0),
    0
  );

  const remainingBudget =
    Number(event.plannedBudget || 0) - totalExpenses;

  const confirmedGuests = guests.filter(
    (guest) => guest.status === 'Confirmed'
  ).length;

  const pendingGuests = guests.filter(
    (guest) => guest.status === 'Pending'
  ).length;

  const declinedGuests = guests.filter(
    (guest) => guest.status === 'Declined'
  ).length;

  const occasionLabel = getEventOccasionLabel(event, {
    fallback: 'Not specified',
    otherLabel: 'Other celebration',
    corporateLabel: 'Corporate event'
  });

  return (
    <section className="event-review">
      <span className="event-builder-eyebrow">
        YOUR CELEBRATION
      </span>

      <h2>Your event, beautifully planned.</h2>

      <p className="event-review-description">
        Review every detail of your celebration.
        You can return to any section and make changes
        before completing your event plan.
      </p>

      <div className="event-review-sections">
        <ReviewSection
          title="Event details"
          subtitle="The essentials of your celebration"
          step={0}
          onEdit={onEdit}
        >
          <dl className="event-review-fields">
            <ReviewField
              label="Event name"
              value={event.title || 'Not specified'}
            />

            <ReviewField
              label="Occasion"
              value={occasionLabel}
            />

            <ReviewField
              label="Start date"
              value={formatDate(event.startDate)}
            />

            <ReviewField
              label="End date"
              value={formatDate(event.endDate)}
            />

            <ReviewField
              label="Timezone"
              value={event.timeZone}
            />

            <ReviewField
              label="City"
              value={event.city || 'Not specified'}
            />

            <ReviewField
              label="Address"
              value={event.address || 'Not specified'}
            />

            <ReviewField
              label="Description"
              value={event.description || 'Not specified'}
            />
          </dl>
        </ReviewSection>

        <ReviewSection
          title="Venue"
          subtitle="The setting for your special occasion"
          step={1}
          onEdit={onEdit}
        >
          <ReviewVenueDetails venue={venue} />
        </ReviewSection>

        <ReviewSection
          title="Selected services"
          subtitle="The details that bring your event to life"
          step={2}
          onEdit={onEdit}
        >
          {selectedServices.length === 0 ? (
            <p className="event-review-empty">
              No services selected yet.
            </p>
          ) : (
            <ul className="event-review-services">
              {selectedServices.map((service) => (
                <li
                  key={service}
                  className="event-review-service"
                >
                  {service}
                </li>
              ))}
            </ul>
          )}
        </ReviewSection>

        <ReviewSection
          title="Budget overview"
          subtitle="A clear picture of your planned spending"
          step={3}
          onEdit={onEdit}
        >
          <div className="event-review-budget-grid">
            <div className="event-review-stat">
              <span>Planned budget</span>

              <strong>
                {event.plannedBudget !== ''
                  ? formatCurrency(event.plannedBudget)
                  : 'Not specified'}
              </strong>
            </div>

            <div className="event-review-stat">
              <span>Total expenses</span>

              <strong>
                {formatCurrency(totalExpenses)}
              </strong>
            </div>

            <div className="event-review-stat">
              <span>Remaining budget</span>

              <strong
                className={
                  event.plannedBudget !== '' &&
                  remainingBudget < 0
                    ? 'event-review-negative'
                    : ''
                }
              >
                {event.plannedBudget !== ''
                  ? formatCurrency(remainingBudget)
                  : 'Not specified'}
              </strong>
            </div>
          </div>

          {expenses.length > 0 ? (
            <div className="event-review-expenses">
              <h4>Expense breakdown</h4>

              {expenses.map((expense) => (
                <div
                  key={expense.id}
                  className="event-review-expense"
                >
                  <div>
                    <strong>{expense.description}</strong>
                    <span>{expense.category}</span>
                  </div>

                  <strong>
                    {formatCurrency(expense.amount)}
                  </strong>
                </div>
              ))}
            </div>
          ) : (
            <p className="event-review-empty">
              No expenses added yet.
            </p>
          )}

          {event.plannedBudget !== '' &&
            remainingBudget < 0 && (
              <p
                className="event-review-warning"
                role="alert"
              >
                Your expenses exceed your planned budget.
              </p>
            )}
        </ReviewSection>

        <ReviewSection
          title="Guest list"
          subtitle="The people sharing your celebration"
          step={4}
          onEdit={onEdit}
        >
          <dl className="event-review-fields">
            <ReviewField
              label="Expected attendance"
              value={event.guestCount || 'Not specified'}
            />
          </dl>

          <div className="event-review-guest-grid">
            <div className="event-review-stat">
              <span>Total guests</span>
              <strong>{guests.length}</strong>
            </div>

            <div className="event-review-stat">
              <span>Confirmed</span>
              <strong>{confirmedGuests}</strong>
            </div>

            <div className="event-review-stat">
              <span>Pending</span>
              <strong>{pendingGuests}</strong>
            </div>

            <div className="event-review-stat">
              <span>Declined</span>
              <strong>{declinedGuests}</strong>
            </div>
          </div>

          {guests.length === 0 ? (
            <p className="event-review-empty">
              No guests added yet.
            </p>
          ) : (
            <div className="event-review-guests">
              {guests.map((guest) => (
                <div
                  key={guest.id}
                  className="event-review-guest"
                >
                  <div className="event-review-guest-avatar">
                    {guest.name.charAt(0).toUpperCase()}
                  </div>

                  <div className="event-review-guest-info">
                    <strong>{guest.name}</strong>

                    <span>
                      {guest.email || 'No email provided'}
                    </span>

                    <span>{guest.group}</span>
                  </div>

                  <span
                    className={`event-review-status ${guest.status.toLowerCase()}`}
                  >
                    {guest.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          {event.guestCount !== '' &&
            guests.length > Number(event.guestCount) && (
              <p
                className="event-review-warning"
                role="alert"
              >
                Your guest list exceeds your expected attendance.
              </p>
            )}
        </ReviewSection>
      </div>
    </section>
  );
}

export default EventReview;