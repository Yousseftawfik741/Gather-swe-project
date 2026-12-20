import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

import EventDashboardChecklist from '../components/dashboard/EventDashboardChecklist';

import { venues } from '../data/venues';

import {
  getEventById
} from '../utils/eventCollectionStorage';

import {
  formatBudgetMoney
} from '../utils/budgetManagement';

import {
  getEventDashboardSummary,
  formatDashboardDate,
  downloadEventSummary
} from '../utils/eventDashboard';

import {
  loadEventChecklist,
  saveEventChecklist,
  addChecklistTask,
  updateChecklistTask,
  removeChecklistTask
} from '../utils/eventDashboardChecklist';

import './EventDashboard.css';

function DashboardMetric({ label, value, description }) {
  return (
    <article className="gather-event-dashboard-metric">
      <span className="gather-event-dashboard-metric-label">
        {label}
      </span>

      <strong className="gather-event-dashboard-metric-value">
        {value}
      </strong>

      <p>{description}</p>
    </article>
  );
}

function DashboardDetail({ label, value }) {
  return (
    <div className="gather-event-dashboard-detail">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function DashboardPanel({
  title,
  description,
  action,
  children
}) {
  return (
    <section className="gather-event-dashboard-panel">
      <header className="gather-event-dashboard-panel-header">
        <div>
          <h2>{title}</h2>

          {description && (
            <p>{description}</p>
          )}
        </div>

        {action}
      </header>

      {children}
    </section>
  );
}

function DashboardUnavailable({ message }) {
  return (
    <>
      <Navbar />

      <main className="gather-event-dashboard">
        <div className="gather-event-dashboard-container">
          <section className="gather-event-dashboard-unavailable">
            <span className="gather-event-dashboard-eyebrow">
              My Events
            </span>

            <h1>Event unavailable</h1>

            <p role="alert">{message}</p>

            <Link
              to="/my-events"
              className="gather-event-dashboard-button"
            >
              Back to My Events
            </Link>
          </section>
        </div>
      </main>

      <Footer />
    </>
  );
}

function getTaskStatus(task) {
  if (task.completed) {
    return 'Completed';
  }

  if (task.skipped) {
    return 'Skipped';
  }

  return 'Pending';
}

function DashboardPlanning({ planning }) {
  return (
    <DashboardPanel
      title="Planning checklist"
      description="Your essential event planning milestones."
    >
      <div className="gather-event-dashboard-planning-progress">
        <div className="gather-event-dashboard-progress-heading">
          <span>Overall planning progress</span>

          <strong>{planning.progress}%</strong>
        </div>

        <progress
          max={100}
          value={planning.progress}
          aria-label="Overall planning progress"
        />
      </div>

      <ul className="gather-event-dashboard-planning-list">
        {planning.tasks.map((task) => {
          const status = getTaskStatus(task);

          return (
            <li
              key={task.id || task.title}
              className="gather-event-dashboard-planning-task"
            >
              <span className="gather-event-dashboard-planning-task-name">
                {task.title}
              </span>

              <span
                className={`gather-event-dashboard-task-status gather-event-dashboard-task-status--${status.toLowerCase()}`}
              >
                {status}
              </span>
            </li>
          );
        })}
      </ul>
    </DashboardPanel>
  );
}

function DashboardEventDetails({ summary }) {
  return (
    <DashboardPanel
      title="Event details"
      description="The essential information about your event."
    >
      <dl className="gather-event-dashboard-details-grid">
        <DashboardDetail
          label="Event name"
          value={summary.title}
        />

        <DashboardDetail
          label="Occasion"
          value={summary.occasion}
        />

        <DashboardDetail
          label="Start date"
          value={summary.startDate}
        />

        <DashboardDetail
          label="End date"
          value={summary.endDate}
        />

        <DashboardDetail
          label="Time zone"
          value={summary.timeZone}
        />

        <DashboardDetail
          label="Planned guests"
          value={
            summary.plannedGuestCount === null
              ? 'Not specified'
              : summary.plannedGuestCount.toLocaleString('en-GB')
          }
        />
      </dl>

      <div className="gather-event-dashboard-description">
        <h3>Event description</h3>

        <p>
          {summary.description || 'No description added yet.'}
        </p>
      </div>
    </DashboardPanel>
  );
}

function DashboardVenue({ venue }) {
  return (
    <DashboardPanel
      title="Your venue"
      description="Review your selected event location."
    >
      <div className="gather-event-dashboard-venue">
        <span className="gather-event-dashboard-venue-label">
          {venue.isMarketplaceVenue && 'Marketplace venue'}

          {venue.isExternalVenue && 'External venue'}

          {!venue.isSelected && 'Location pending'}
        </span>

        <h3>{venue.name}</h3>

        <dl className="gather-event-dashboard-details-grid">
          <DashboardDetail
            label="City"
            value={venue.city}
          />

          <DashboardDetail
            label="Address"
            value={venue.address}
          />
        </dl>

        {venue.isMarketplaceVenue && (
          <Link
            to={`/venues/${encodeURIComponent(venue.venueId)}`}
            className="gather-event-dashboard-secondary-button"
          >
            View venue details
          </Link>
        )}

        {!venue.isSelected && (
          <Link
            to="/venues"
            className="gather-event-dashboard-secondary-button"
          >
            Explore venues
          </Link>
        )}
      </div>
    </DashboardPanel>
  );
}

function DashboardServices({ services }) {
  return (
    <DashboardPanel
      title="Selected services"
      description="The services included in your event plan."
    >
      {services.length === 0 ? (
        <div className="gather-event-dashboard-empty-state">
          <h3>No services selected yet</h3>

          <p>
            Add services through Event Builder to complete your event plan.
          </p>
        </div>
      ) : (
        <ul className="gather-event-dashboard-services-list">
          {services.map((service) => (
            <li key={service}>
              <span className="gather-event-dashboard-service-symbol">
                &#10003;
              </span>

              <span>{service}</span>
            </li>
          ))}
        </ul>
      )}
    </DashboardPanel>
  );
}

function DashboardGuests({ guests, eventPath }) {
  return (
    <DashboardPanel
      title="Guest overview"
      description="Keep track of invitations and guest responses."
      action={
        <Link
          to={`${eventPath}/guests`}
          className="gather-event-dashboard-text-link"
        >
          Manage guests
        </Link>
      }
    >
      <div className="gather-event-dashboard-guest-grid">
        <DashboardMetric
          label="Total guests"
          value={guests.total}
          description="Guest list"
        />

        <DashboardMetric
          label="Confirmed"
          value={guests.confirmed}
          description="Accepted invitations"
        />

        <DashboardMetric
          label="Pending"
          value={guests.pending}
          description="Awaiting response"
        />

        <DashboardMetric
          label="Declined"
          value={guests.declined}
          description="Unable to attend"
        />
      </div>

      {guests.other > 0 && (
        <p className="gather-event-dashboard-muted">
          Other response statuses: {guests.other}
        </p>
      )}
    </DashboardPanel>
  );
}

function DashboardBudget({ budget, eventPath }) {
  const plannedBudget = budget.hasBudget
    ? formatBudgetMoney(budget.budgetCents)
    : 'Not specified';

  const recordedExpenses = formatBudgetMoney(
    budget.totalCents
  );

  const remainingBudget = budget.hasBudget
    ? formatBudgetMoney(budget.remainingCents)
    : 'Not available';

  const isOverBudget =
    budget.hasBudget && budget.remainingCents < 0;

  const utilization =
    budget.hasBudget && budget.budgetCents > 0
      ? Math.round(
          (budget.totalCents / budget.budgetCents) * 100
        )
      : 0;

  return (
    <DashboardPanel
      title="Budget overview"
      description="Monitor your event expenses and remaining budget."
      action={
        <Link
          to={`${eventPath}/budget`}
          className="gather-event-dashboard-text-link"
        >
          Manage budget
        </Link>
      }
    >
      <dl className="gather-event-dashboard-budget-grid">
        <DashboardDetail
          label="Planned budget"
          value={plannedBudget}
        />

        <DashboardDetail
          label="Recorded expenses"
          value={recordedExpenses}
        />

        <DashboardDetail
          label="Remaining budget"
          value={remainingBudget}
        />
      </dl>

      {budget.hasBudget && budget.budgetCents > 0 && (
        <div className="gather-event-dashboard-budget-progress">
          <div className="gather-event-dashboard-progress-heading">
            <span>Budget utilization</span>

            <strong>{utilization}%</strong>
          </div>

          <progress
            max={100}
            value={Math.min(100, Math.max(0, utilization))}
            aria-label="Budget utilization"
          />
        </div>
      )}

      {isOverBudget && (
        <p className="gather-event-dashboard-error">
          Your recorded expenses exceed your planned budget.
        </p>
      )}

      {!budget.hasBudget && (
        <p className="gather-event-dashboard-muted">
          Set a planned budget to monitor your remaining funds.
        </p>
      )}
    </DashboardPanel>
  );
}

function DashboardBooking({ booking }) {
  return (
    <DashboardPanel
      title="Booking overview"
      description="Review the current status of your booking request."
    >
      <div className="gather-event-dashboard-booking">
        <span
          className={`gather-event-dashboard-booking-status gather-event-dashboard-booking-status--${booking.status.toLowerCase().replaceAll('_', '-')}`}
        >
          {booking.label}
        </span>

        <p>{booking.description}</p>

        <dl className="gather-event-dashboard-details-grid">
          <DashboardDetail
            label="Prepared at"
            value={
              booking.createdAt
                ? formatDashboardDate(booking.createdAt)
                : 'Not applicable'
            }
          />

          <DashboardDetail
            label="Provider submission"
            value="Not submitted"
          />
        </dl>

        <div className="gather-event-dashboard-information">
          Booking requests prepared here are local planning drafts.
          They do not represent confirmed reservations or completed
          payments.
        </div>
      </div>
    </DashboardPanel>
  );
}

function EventDashboardContent({ record }) {
  const summary = getEventDashboardSummary(
    record,
    venues
  );

  const [checklist, setChecklist] = useState(
    () => loadEventChecklist(record.id)
  );

  const [exportError, setExportError] = useState('');

  const eventPath =
    `/my-events/${encodeURIComponent(record.id)}`;

  function persistChecklist(result) {
    if (!checklist.success) {
      return {
        success: false,
        error: 'The saved checklist is unavailable.'
      };
    }

    if (!result.success) {
      return result;
    }

    const saved = saveEventChecklist(
      record.id,
      result.tasks
    );

    if (!saved.success) {
      return saved;
    }

    setChecklist(saved);

    return saved;
  }

  function handleAddTask(title) {
    return persistChecklist(
      addChecklistTask(checklist.tasks, title)
    );
  }

  function handleUpdateTask(taskId, changes) {
    return persistChecklist(
      updateChecklistTask(
        checklist.tasks,
        taskId,
        changes
      )
    );
  }

  function handleRemoveTask(taskId) {
    return persistChecklist(
      removeChecklistTask(
        checklist.tasks,
        taskId
      )
    );
  }

  function handleExport() {
    setExportError('');

    try {
      downloadEventSummary(
        summary,
        checklist.tasks
      );
    } catch {
      setExportError(
        'The event summary could not be downloaded. Please try again.'
      );
    }
  }

  return (
    <>
      <Navbar />

      <main className="gather-event-dashboard">
        <div className="gather-event-dashboard-container">
          <nav
            className="gather-event-dashboard-breadcrumb"
            aria-label="Breadcrumb"
          >
            <Link to="/">Home</Link>

            <span aria-hidden="true">/</span>

            <Link to="/my-events">
              My Events
            </Link>

            <span aria-hidden="true">/</span>

            <span aria-current="page">
              Event Dashboard
            </span>
          </nav>

          <header className="gather-event-dashboard-hero">
            <div className="gather-event-dashboard-hero-content">
              <span className="gather-event-dashboard-eyebrow">
                Your event dashboard
              </span>

              <div className="gather-event-dashboard-hero-labels">
                <span className="gather-event-dashboard-occasion">
                  {summary.occasion}
                </span>

                <span
                  className={`gather-event-dashboard-event-status gather-event-dashboard-event-status--${summary.status.toLowerCase()}`}
                >
                  {summary.status}
                </span>
              </div>

              <h1>{summary.title}</h1>

              <p>
                Everything you need to organize your event,
                track your progress and manage the important details.
              </p>

              <div className="gather-event-dashboard-hero-actions">
                <Link
                  to="/my-events"
                  className="gather-event-dashboard-secondary-button"
                >
                  Back to My Events
                </Link>

                <button
                  type="button"
                  className="gather-event-dashboard-button"
                  onClick={handleExport}
                  disabled={!checklist.success}
                >
                  Download event summary
                </button>
              </div>

              {exportError && (
                <p
                  className="gather-event-dashboard-error"
                  role="alert"
                >
                  {exportError}
                </p>
              )}
            </div>

            <div className="gather-event-dashboard-hero-progress">
              <span>Planning progress</span>

              <strong>{summary.planning.progress}%</strong>

              <progress
                max={100}
                value={summary.planning.progress}
                aria-label="Event planning progress"
              />

              <p>Make every detail count.</p>
            </div>
          </header>

          <div className="gather-event-dashboard-overview">
            <DashboardMetric
              label="Planning progress"
              value={`${summary.planning.progress}%`}
              description="Essential planning milestones"
            />

            <DashboardMetric
              label="Guest list"
              value={summary.guests.total}
              description={`${summary.guests.confirmed} confirmed`}
            />

            <DashboardMetric
              label="Selected services"
              value={summary.services.length}
              description="Services in your event plan"
            />

            <DashboardMetric
              label="Recorded expenses"
              value={formatBudgetMoney(summary.budget.totalCents)}
              description="Current event spending"
            />
          </div>

          <div className="gather-event-dashboard-layout">
            <div className="gather-event-dashboard-main-column">
              <DashboardEventDetails summary={summary} />

              <DashboardPlanning
                planning={summary.planning}
              />

              <EventDashboardChecklist
                tasks={checklist.tasks}
                onAdd={handleAddTask}
                onUpdate={handleUpdateTask}
                onRemove={handleRemoveTask}
                disabled={!checklist.success}
                storageError={checklist.error || ''}
              />

              <DashboardGuests
                guests={summary.guests}
                eventPath={eventPath}
              />

              <DashboardBudget
                budget={summary.budget}
                eventPath={eventPath}
              />
            </div>

            <aside
              className="gather-event-dashboard-side-column"
              aria-label="Event selections and booking information"
            >
              <DashboardVenue
                venue={summary.venue}
              />

              <DashboardServices
                services={summary.services}
              />

              <DashboardBooking
                booking={summary.booking}
              />

              <DashboardPanel
                title="Quick actions"
                description="Manage your event from one place."
              >
                <div className="gather-event-dashboard-quick-actions">
                  <Link
                    to={`${eventPath}/guests`}
                    className="gather-event-dashboard-secondary-button"
                  >
                    Manage guest list
                  </Link>

                  <Link
                    to={`${eventPath}/seating`}
                    className="gather-event-dashboard-secondary-button"
                  >
                    Manage seating
                  </Link>

                  <Link
                    to={`${eventPath}/budget`}
                    className="gather-event-dashboard-secondary-button"
                  >
                    Manage event budget
                  </Link>

                  <button
                    type="button"
                    className="gather-event-dashboard-secondary-button"
                    onClick={handleExport}
                    disabled={!checklist.success}
                  >
                    Export event summary
                  </button>

                  <Link
                    to="/my-events"
                    className="gather-event-dashboard-secondary-button"
                  >
                    View all events
                  </Link>
                </div>
              </DashboardPanel>
            </aside>
          </div>

          <p className="gather-event-dashboard-storage-note">
            Your dashboard displays event planning information stored
            in this browser. Booking confirmation and account-based
            synchronization require connected backend services.
          </p>
        </div>
      </main>

      <Footer />
    </>
  );
}

function EventDashboard() {
  const { eventId } = useParams();

  const result = getEventById(eventId);

  if (!result.success) {
    return (
      <DashboardUnavailable
        message={
          result.error ||
          'Your event information could not be loaded.'
        }
      />
    );
  }

  if (!result.found || !result.event) {
    return (
      <DashboardUnavailable
        message="The requested event could not be found."
      />
    );
  }

  return (
    <EventDashboardContent
      key={eventId}
      record={result.event}
    />
  );
}

export default EventDashboard;