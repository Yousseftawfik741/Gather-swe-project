import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import DashboardStats from '../components/dashboard/DashboardStats';
import FeaturedEvent, {
  getFeaturedEvent
} from '../components/dashboard/FeaturedEvent';
import EventCard from '../components/dashboard/EventCard';
import PlanningChecklist from '../components/dashboard/PlanningChecklist';
import EventFilters from '../components/dashboard/EventFilters';
import {
  EVENT_STATUSES,
  loadEventCollection
} from '../utils/eventCollectionStorage';
import {
  DEFAULT_EVENT_FILTERS,
  filterAndSortEvents
} from '../utils/eventFilters';
import './MyEvents.css';

function CreateEventIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function EmptyEvents({
  hasEvents,
  onCreate,
  onReset
}) {
  return (
    <div className="gather-events-empty">
      <div
        className="gather-events-empty-icon"
        aria-hidden="true"
      >
        {hasEvents ? '⌕' : '✧'}
      </div>

      <h3>
        {hasEvents
          ? 'No matching events.'
          : 'Your story starts here.'}
      </h3>

      <p>
        {hasEvents
          ? 'Try changing your search or filters to find your event.'
          : 'From intimate celebrations to unforgettable occasions, start planning your next beautiful moment.'}
      </p>

      <button
        type="button"
        className="gather-events-primary-button"
        onClick={hasEvents ? onReset : onCreate}
      >
        {hasEvents ? 'Reset filters' : 'Create your first event'}
      </button>
    </div>
  );
}

function MyEvents() {
  const navigate = useNavigate();

  const [collection, setCollection] = useState(
    () => loadEventCollection()
  );

  const [filters, setFilters] = useState(
    () => ({ ...DEFAULT_EVENT_FILTERS })
  );

  const refreshEvents = useCallback(() => {
    setCollection(loadEventCollection());
  }, []);

  useEffect(() => {
    window.addEventListener('focus', refreshEvents);
    window.addEventListener('storage', refreshEvents);

    return () => {
      window.removeEventListener('focus', refreshEvents);
      window.removeEventListener('storage', refreshEvents);
    };
  }, [refreshEvents]);

  const events = useMemo(
    () =>
      collection.success &&
      Array.isArray(collection.events)
        ? collection.events
        : [],
    [collection.success, collection.events]
  );

  const filteredEvents = useMemo(
    () => filterAndSortEvents(events, filters),
    [events, filters]
  );

  const featuredEvent = useMemo(
    () => getFeaturedEvent(events),
    [events]
  );

  const checklistEvent = useMemo(() => {
    if (featuredEvent) {
      return featuredEvent;
    }

    const sortedEvents = filterAndSortEvents(
      events,
      DEFAULT_EVENT_FILTERS
    );

    return (
      sortedEvents.find(
        (record) =>
          record.status === EVENT_STATUSES.DRAFT
      ) ||
      sortedEvents.find(
        (record) =>
          record.status === EVENT_STATUSES.PLANNED
      ) ||
      sortedEvents[0] ||
      null
    );
  }, [events, featuredEvent]);

  function handleCreateEvent() {
    if (!collection.success) {
      return;
    }

    void navigate('/event-builder?mode=new');

    window.scrollTo({
      top: 0,
      behavior: 'auto'
    });
  }

  function handleOpenEvent(eventId) {
    if (
      !collection.success ||
      typeof eventId !== 'string' ||
      !eventId.trim() ||
      !events.some((record) => record.id === eventId)
    ) {
      return;
    }

    const parameters = new URLSearchParams({
      eventId
    });

    void navigate(
      `/event-builder?${parameters.toString()}`
    );

    window.scrollTo({
      top: 0,
      behavior: 'auto'
    });
  }

  function handleResetFilters() {
    setFilters({ ...DEFAULT_EVENT_FILTERS });
  }

  return (
    <div className="gather-my-events-page">
      <Navbar />

      <main className="gather-my-events-main">
        <div className="gather-my-events-container">
          <nav
            className="gather-events-breadcrumb"
            aria-label="Breadcrumb"
          >
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">My Events</span>
          </nav>

          <header className="gather-events-header">
            <div className="gather-events-header-copy">
              <span className="gather-events-eyebrow">
                YOUR PERSONAL PLANNING SPACE
              </span>

              <h1>Beautiful moments start here.</h1>

              <p>
                Manage your events, organize every detail,
                and bring your celebrations to life.
              </p>
            </div>

            <button
              type="button"
              className="gather-events-primary-button gather-events-create"
              onClick={handleCreateEvent}
              disabled={!collection.success}
            >
              <CreateEventIcon />
              <span>Create an event</span>
            </button>
          </header>

          <div
            className="gather-events-warning"
            role="note"
            aria-label="Demo privacy notice"
          >
            <strong>Saved on this browser.</strong>
            {' '}
            Demonstration only. Your event plans and guest
            information are saved in this browser's local
            storage, not in your Gather account. This
            information is not protected by individual user
            accounts. Anyone using the same browser profile
            may be able to access it, and saved information
            may be lost if browser data is cleared.
            Please use fictional event details and guest
            information. Do not enter real names, email
            addresses, private addresses or other sensitive
            personal information.
          </div>

          {!collection.success ? (
            <section
              className="gather-events-error"
              role="alert"
            >
              <h2>We couldn't load your events.</h2>

              <p>
                {collection.error ||
                  'Your saved events are currently unavailable.'}
              </p>

              <p>
                Try loading your events again. Your saved
                information has not been intentionally removed.
              </p>

              <button
                type="button"
                className="gather-events-primary-button"
                onClick={refreshEvents}
              >
                Try again
              </button>
            </section>
          ) : (
            <>
              {collection.warning && (
                <output className="gather-events-warning">
                  {collection.warning}
                </output>
              )}

              <DashboardStats events={events} />

              <div className="gather-events-featured">
                <FeaturedEvent
                  events={events}
                  onOpen={handleOpenEvent}
                  onCreate={handleCreateEvent}
                />
              </div>

              <div className="gather-events-workspace">
                <section
                  className="gather-events-collection"
                  aria-labelledby="gather-your-events-heading"
                >
                  <header className="gather-events-section-header">
                    <span className="gather-events-eyebrow">
                      MADE FOR YOUR MOMENTS
                    </span>

                    <h2 id="gather-your-events-heading">
                      Your events.
                    </h2>

                    <p>
                      All your celebrations, beautifully
                      organized in one place.
                    </p>
                  </header>

                  <EventFilters
                    filters={filters}
                    onChange={setFilters}
                    totalCount={events.length}
                    filteredCount={filteredEvents.length}
                  />

                  {filteredEvents.length > 0 ? (
                    <div className="gather-events-grid">
                      {filteredEvents.map((record) => (
                        <EventCard
                          key={record.id}
                          record={record}
                          onOpen={handleOpenEvent}
                        />
                      ))}
                    </div>
                  ) : (
                    <EmptyEvents
                      hasEvents={events.length > 0}
                      onCreate={handleCreateEvent}
                      onReset={handleResetFilters}
                    />
                  )}
                </section>

                <aside
                  className="gather-events-sidebar"
                  aria-label="Event planning overview"
                >
                  {checklistEvent && (
                    <div className="gather-events-checklist-context">
                      <span>PLANNING OVERVIEW</span>

                      <h3>
                        {checklistEvent.event.title ||
                          'Untitled Event'}
                      </h3>
                    </div>
                  )}

                  <PlanningChecklist
                    record={checklistEvent}
                    onOpen={handleOpenEvent}
                  />
                </aside>
              </div>
            </>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default MyEvents;