import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  availableEventTypes, buildServicePeriod, getServiceAvailability,
  listServicePlanningTargets, addServicePackageToEvent,
  createServiceOnlyEvent, requestServiceBooking
} from '../services/servicePlanningApi';

function describeError(error) {
  if (error?.status === 409) return 'This request conflicts with current availability or event selections. Check the details again.';
  if (error?.status === 401) return 'Sign in before submitting a request.';
  if (error?.status === 403) return 'Your account cannot perform this action.';
  return error?.message || 'Unable to complete the request.';
}

function mayHaveWritten(error) {
  return !error?.status || error.status >= 500;
}

export default function ServicePlanningActions({ service }) {
  const location = useLocation();
  const { user, status } = useAuth();
  const customerId = status === 'authenticated' && user?.role === 'CUSTOMER' ? user.id : null;
  return <ServicePlanningForm key={JSON.stringify([service.id, customerId, location.search])} service={service} customerId={customerId} search={location.search} />;
}

function ServicePlanningForm({ service, customerId, search }) {
  const params = new URLSearchParams(search);
  const linkedEventId = params.getAll('eventId').length === 1 ? params.get('eventId')?.trim() : null;
  const hasContext = params.has('eventId');
  const [selectedId, setSelectedId] = useState('');
  const [dateTime, setDateTime] = useState('');
  const [type, setType] = useState('');
  const [targets, setTargets] = useState([]);
  const [targetsStatus, setTargetsStatus] = useState('idle');
  const [targetKey, setTargetKey] = useState('');
  const [availability, setAvailability] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [savedEvent, setSavedEvent] = useState(null);
  const [booking, setBooking] = useState(null);
  const [selection, setSelection] = useState(null);
  const [uncertain, setUncertain] = useState(false);
  const lock = useRef(false);
  const packages = service.packages || [];
  const activePackage = packages.find((item) => item.id === selectedId);
  const period = activePackage ? buildServicePeriod(dateTime, activePackage.durationMinutes) : null;
  const supported = (service.supportedEventTypes || []).filter((item) => Object.hasOwn(availableEventTypes, item));
  const key = period ? [selectedId, period.startAt, period.endAt, type].join('|') : '';
  const currentAvailability = availability?.key === key ? availability.data : null;
  const compatibleTargets = activePackage ? targets.filter((target) =>
    target.currency === activePackage.currency && (!target.type || supported.includes(target.type))) : [];
  const target = compatibleTargets.find((item) => `${item.kind}:${item.id}` === targetKey);

  useEffect(() => {
    let active = true;
    setTargets([]);
    setTargetKey('');
    setSavedEvent(null);
    setBooking(null);
    setSelection(null);
    setUncertain(false);
    setTargetsStatus(customerId ? 'loading' : 'idle');
    if (customerId) {
      listServicePlanningTargets().then((items) => {
        if (!active) return;
        setTargets(items);
        setTargetsStatus('ready');
        const match = items.find((item) => item.id === linkedEventId);
        if (match) setTargetKey(`${match.kind}:${match.id}`);
      }).catch(() => {
        if (active) setTargetsStatus('error');
      });
    }
    return () => { active = false; };
  }, [customerId, linkedEventId]);

  function selectPackage(id) {
    setSelectedId(id);
    setAvailability(null);
    setError('');
  }

  async function checkAvailability() {
    if (!period || lock.current) return;
    lock.current = true;
    setBusy('check');
    setError('');
    setAvailability(null);
    try {
      const data = await getServiceAvailability(service.id, selectedId, period);
      setAvailability({ key, data });
    } catch (failure) {
      setError(describeError(failure));
    } finally {
      lock.current = false;
      setBusy('');
    }
  }

  async function addToEvent() {
    if (!customerId || !target || !activePackage || lock.current || selection || booking || uncertain || savedEvent || (dateTime && !period)) return;
    lock.current = true;
    setBusy('selection');
    setError('');
    try {
      const result = await addServicePackageToEvent(target, selectedId, period?.startAt);
      setSelection(result);
    } catch (failure) {
      setError(describeError(failure));
      if (mayHaveWritten(failure)) setUncertain(true);
    } finally {
      lock.current = false;
      setBusy('');
    }
  }

  async function bookIndependentService() {
    if (!customerId || !period || !activePackage || !currentAvailability?.available ||
      !supported.includes(type) || activePackage.currency !== 'EGP' || hasContext ||
      lock.current || booking || selection || uncertain || (savedEvent && savedEvent.key !== key)) return;
    lock.current = true;
    setBusy('booking');
    setError('');
    let writing = false;
    try {
      const fresh = await getServiceAvailability(service.id, selectedId, period);
      setAvailability({ key, data: fresh });
      if (!fresh.available) {
        setError('This service is no longer available at the selected time.');
        return;
      }
      let event = savedEvent?.event;
      if (!event) {
        writing = true;
        event = await createServiceOnlyEvent(service.name, type, period);
        setSavedEvent({ key, event });
      }
      writing = true;
      setBooking(await requestServiceBooking(event.id, selectedId, period.startAt));
    } catch (failure) {
      setError(describeError(failure));
      if (writing && mayHaveWritten(failure)) setUncertain(true);
      if (failure?.status === 409) setAvailability(null);
    } finally {
      lock.current = false;
      setBusy('');
    }
  }

  const locked = Boolean(busy || booking || selection || uncertain || savedEvent);

  return (
    <section className="registered-service-planning" aria-label="Service packages and booking">
      <h2>Available packages</h2>
      {!packages.length && <p>No active packages have been published.</p>}
      <div className="provider-package-grid">
        {packages.map((item) => (
          <article key={item.id} className={`provider-package-card${selectedId === item.id ? ' provider-package-selected' : ''}`}>
            <h3>{item.name}</h3>
            <p>{item.description}</p>
            <strong>{item.currency} {item.price.toLocaleString('en-US')}</strong>
            <p>{item.durationMinutes ?? 120} minutes{item.durationMinutes === null ? ' (default booking duration)' : ''}</p>
            <button type="button" className="provider-package-button" aria-pressed={selectedId === item.id}
              disabled={locked} onClick={() => selectPackage(item.id)}>
              {selectedId === item.id ? 'Selected' : `Select ${item.name}`}
            </button>
          </article>
        ))}
      </div>

      {activePackage && (
        <div className="registered-service-booking-fields">
          <h2>Plan your service</h2>
          <label>Scheduled date and time
            <input type="datetime-local" value={dateTime} disabled={locked} onChange={(event) => { setDateTime(event.target.value); setAvailability(null); }} />
          </label>
          <p>Times use your device time zone. A booking covers the selected package duration.</p>
          <button type="button" className="provider-package-button" disabled={!period || Boolean(busy || booking || selection || uncertain)}
            onClick={checkAvailability}>Check service availability</button>
          {currentAvailability && <p role="status">{currentAvailability.available ? 'Service is available for the selected period.' : 'Service is unavailable for the selected period.'}</p>}

          {!customerId ? <p>Sign in with a customer account to request a booking. <Link to="/login">Sign in</Link></p> : (
            <>
              <h3>Add to an existing event or draft</h3>
              {targetsStatus === 'loading' && <p>Loading your events...</p>}
              {targetsStatus === 'error' && <p role="alert">Saved events could not be loaded.</p>}
              {hasContext && targetsStatus === 'ready' && !targets.some((item) => item.id === linkedEventId) &&
                <p>The linked Event Builder draft could not be matched to a server record. Select a verified saved event or draft to continue.</p>}
              <label>Saved event or draft
                <select value={targetKey} disabled={locked} onChange={(event) => setTargetKey(event.target.value)}>
                  <option value="">Select an event</option>
                  {compatibleTargets.map((item) => (
                    <option key={`${item.kind}:${item.id}`} value={`${item.kind}:${item.id}`}>{item.title || 'Untitled event'} ({item.kind})</option>
                  ))}
                </select>
              </label>
              <button type="button" className="provider-package-button" disabled={!target || locked || Boolean(dateTime && !period)} onClick={addToEvent}>Add to Event</button>
              <p>Adding a selection does not create a confirmed booking.</p>

              {!hasContext && (
                <>
                  <h3>Book this service independently</h3>
                  <label>Event type
                    <select value={type} disabled={locked} onChange={(event) => { setType(event.target.value); setAvailability(null); }}>
                      <option value="">Select event type</option>
                      {supported.map((value) => <option key={value} value={value}>{availableEventTypes[value]}</option>)}
                    </select>
                  </label>
                  {activePackage.currency !== 'EGP' && <p>Independent booking currently supports EGP event currency.</p>}
                  <p>This creates an event and requests the selected service only, without booking a Gather venue.</p>
                  <button type="button" className="provider-package-button" disabled={!currentAvailability?.available || !supported.includes(type) ||
                    activePackage.currency !== 'EGP' || Boolean(busy || booking || selection || uncertain || (savedEvent && savedEvent.key !== key))}
                    onClick={bookIndependentService}>{savedEvent ? 'Retry service booking' : 'Request service booking'}</button>
                </>
              )}
            </>
          )}
          {savedEvent && !booking && <p role="status">Event saved. Reference: {savedEvent.event.id}. A service booking has not been confirmed.</p>}
          {error && <p role="alert">{error}</p>}
          {uncertain && <p role="alert">The server result could not be verified. Check your saved events and bookings before submitting again.</p>}
          {selection && <p role="status">Package added to server event or draft. Reference: {selection.id}. No booking has been submitted.</p>}
          {booking && <p role="status">Booking request submitted. Reference: {booking.id}. Status: {booking.status || 'Pending provider response'}.</p>}
        </div>
      )}
    </section>
  );
}
