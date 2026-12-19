import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  coversVenuePeriod,
  createVenueEvent,
  getVenueAvailability,
  requestVenueBooking
} from '../services/venuePlanningService';
import './VenuePlanningActions.css';

function describeError(error) {
  if (error?.status === 401) return 'Sign in to your Gather account before booking.';
  if (error?.status === 403) return 'Your account cannot perform this action.';
  if (error?.status === 409) return 'The venue is no longer available for this period. Check availability again.';
  return error?.message || 'Unable to complete the request. Please try again.';
}

function VenuePlanningActions({ venue, period, eventType, guests }) {
  const location = useLocation();
  const fromBuilder = new URLSearchParams(location.search).has('eventId');
  const [check, setCheck] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [booking, setBooking] = useState(null);
  const [savedEvent, setSavedEvent] = useState(null);
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const busy = useRef(false);
  const key = period ? [period.startAt, period.endAt, eventType, guests].join('|') : '';
  const currentCheck = check?.key === key ? check.data : null;
  const available = currentCheck && coversVenuePeriod(currentCheck.intervals, period);
  const supported = (venue.occasions || []).includes(eventType?.toLowerCase());
  const eligible = period && Date.parse(period.startAt) > Date.now() && supported && Number.isInteger(Number(guests)) &&
    Number(guests) > 0 && Number(guests) <= venue.capacity;

  async function checkAvailability() {
    if (!eligible || busy.current) return;
    busy.current = true;
    setChecking(true);
    setError('');
    setCheck(null);
    try {
      const data = await getVenueAvailability(venue.id, period);
      setCheck({ key, data });
    } catch (failure) {
      setError(describeError(failure));
    } finally {
      busy.current = false;
      setChecking(false);
    }
  }

  async function bookVenue() {
    if (!available || !eligible || busy.current || booking || uncertain || fromBuilder ||
        (savedEvent && savedEvent.key !== key)) return;
    busy.current = true;
    setLoading(true);
    setError('');
    let event = savedEvent?.event;
    let writing = false;
    try {
      const fresh = await getVenueAvailability(venue.id, period);
      setCheck({ key, data: fresh });
      if (!coversVenuePeriod(fresh.intervals, period)) {
        setError('The requested period is no longer fully available.');
        return;
      }
      if (!event) {
        writing = true;
        event = await createVenueEvent({
          title: `${venue.name} - ${eventType.toLowerCase().replaceAll('_', ' ')}`,
          type: eventType,
          period
        });
        if (!event?.id) throw new Error('The event response could not be verified.');
        setSavedEvent({ key, event });
      }
      writing = true;
      const result = await requestVenueBooking(event.id, venue.id, period.startAt);
      setBooking(result);
    } catch (failure) {
      setError(describeError(failure));
      if (writing && (!failure?.status || failure.status >= 500)) {
        setUncertain(true);
      }
      if (failure?.status === 409) setCheck(null);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  return (
    <section className="venue-planning-panel" aria-label="Venue availability and booking">
      <h3>Availability and booking</h3>
      {!venue.id || venue.source !== 'backend' ? (
        <p>This is a demonstration venue. Live availability and booking are not available.</p>
      ) : (
        <>
          <p>Choose future event dates and times above (up to 31 days), then check the live calendar. Times entered use your device time zone.</p>
          {period && <p>Selected time zone: {period.timeZone}</p>}
          {period && Date.parse(period.startAt) <= Date.now() && <p>Choose a future start time.</p>}
          {period && !supported && <p>This venue does not list the selected event type as supported.</p>}
          <button type="button" className="venue-planning-action"
            disabled={!eligible || checking || loading} onClick={checkAvailability}>
            {checking ? 'Checking availability...' : 'Check live availability'}
          </button>
          {currentCheck && (
            <div aria-live="polite">
              <p><strong>{available ? 'The requested period is available.' : 'The requested period is not fully available.'}</strong></p>
              {currentCheck.intervals.length > 0 ? (
                <ul className="venue-planning-slots">
                  {currentCheck.intervals.map((interval) => (
                    <li key={interval.startAt + interval.endAt}>
                      {new Date(interval.startAt).toLocaleString()} – {new Date(interval.endAt).toLocaleString()}
                    </li>
                  ))}
                </ul>
              ) : <p>No available intervals in this period.</p>}
              <p>Times are displayed in your device time zone. Availability may change before a request is accepted.</p>
            </div>
          )}
          {fromBuilder ? (
            <p>This visit is linked to an existing Event Builder draft. Use the Event Builder selection workflow rather than creating another event.</p>
          ) : (
            <>
              {savedEvent && <p>Event reference: {savedEvent.event.id}</p>}
              {savedEvent && savedEvent.key !== key &&
                <p>An event has already been created for another period. Do not create a duplicate; return to that period to continue.</p>}
              {available && !booking && !uncertain && (
                <>
                  <p>This creates a Gather event and requests the venue only. Guest count is used for capacity checking; decoration, accommodation and additional services are not included in the request.</p>
                  <button type="button" className="venue-planning-action"
                    disabled={loading || checking || Boolean(savedEvent && savedEvent.key !== key)}
                    onClick={bookVenue}>
                    {loading ? 'Submitting request...' : savedEvent ? 'Retry venue booking request' : 'Create event and request venue booking'}
                  </button>
                </>
              )}
            </>
          )}
          {error && <p role="alert">{error} {error.startsWith('Sign in') && <Link to="/login">Sign in</Link>}</p>}
          {uncertain && <p role="alert">The server result could not be verified. Do not submit again until your event and booking records have been checked.</p>}
          {booking && (
            <p role="status">Booking request submitted. Reference: {booking.id}. Status: {booking.status || 'Pending provider response'}.</p>
          )}
        </>
      )}
    </section>
  );
}

export default VenuePlanningActions;
