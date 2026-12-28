import { useEffect, useRef, useState } from 'react';
import { BOOKING_STATUSES } from '../services/providerDashboardApi';
import { displayEnum } from '../services/providerListingApi';
import { getProviderBookings, decideBooking, completeBooking, decideCancellation, getProviderListingReviews, getNotifications, getUnreadNotificationCount, markNotificationRead, markAllNotificationsRead } from '../services/providerOperationsApi';

function dateLabel(value) {
  return value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString('en-GB', { timeZone: 'Africa/Cairo' }) + ' (Cairo)' : 'Not specified';
}

const DECISION_LABELS = {
  CONFIRMED: 'booking acceptance',
  REJECTED: 'booking rejection',
  COMPLETED: 'that this booking has taken place'
};

function hasStarted(booking) {
  return Date.parse(booking.scheduledAt) <= Date.now();
}

function decisionLabel({ status, cancellation }) {
  if (!cancellation) return DECISION_LABELS[status];
  return status === 'COMPLETED' ? 'cancellation approval' : 'cancellation rejection';
}

function useAction(runProtectedRequest) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const lock = useRef(false);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  async function perform(action, success, message) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(''); setMessage('');
    try {
      const result = await runProtectedRequest(action);
      if (active.current) { success(result); setMessage(message); }
    } catch (failure) {
      if (active.current) setError(failure?.message || 'Update could not be confirmed. Refresh before retrying.');
    } finally { lock.current = false; if (active.current) setBusy(false); }
  }
  return { busy, error, message, perform };
}

export function ProviderBookings({ providerId, runProtectedRequest, onChanged }) {
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [response, setResponse] = useState('');
  const { busy, error: actionError, message, perform } = useAction(runProtectedRequest);
  const [records, setRecords] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setRecords(null); setError('');
    runProtectedRequest(() => getProviderBookings(providerId, controller.signal))
      .then((items) => { if (active) setRecords(items); })
      .catch((failure) => { if (active) setError(failure?.message || 'Unable to load bookings.'); });
    return () => { active = false; controller.abort(); };
  }, [providerId, runProtectedRequest, attempt]);
  function refresh() { setSelected(null); setResponse(''); setAttempt((old) => old + 1); }
  function confirm() {
    if (!selected) return;
    let action = () => decideBooking(selected.booking.id, selected.status);
    if (selected.cancellation) action = () => decideCancellation(selected.cancellation.id, selected.booking.id, selected.status, response);
    else if (selected.status === 'COMPLETED') action = () => completeBooking(selected.booking.id);
    perform(action, () => { refresh(); onChanged?.(); }, 'Decision saved.');
  }
  function choose(booking, status, cancellation) { setSelected({ booking, status, cancellation }); setResponse(''); }
  return <section className="provider-workspace-card">
    <h2>Booking requests</h2>
    <div className="provider-workspace-filters"><label>Booking status<select value={filter} disabled={busy} onChange={(event) => { setFilter(event.target.value); setSelected(null); }}><option value="">All bookings</option>{BOOKING_STATUSES.map((status) => <option key={status} value={status}>{displayEnum(status)}</option>)}</select></label><button type="button" disabled={busy} onClick={refresh}>Refresh bookings</button></div>
    {(error || actionError) && <p role="alert">{error || actionError}</p>}{message && <p role="status">{message}</p>}
    {!records && !error && <p role="status">Loading bookings...</p>}
    {records && records.filter((booking) => !filter || booking.status === filter).length === 0 && <p>No bookings found.</p>}
    {records && <ul className="provider-workspace-list">{records.filter((booking) => !filter || booking.status === filter).map((booking) => {
      const cancellation = booking.cancellations?.find((item) => item.status === 'REQUESTED');
      const pending = booking.status === 'PENDING';
      return <li key={booking.id}>
        <div><h3>{booking.venue?.name || booking.servicePackage?.service?.name || 'Booking'}</h3><p>{booking.event?.title || 'Event'}{booking.servicePackage?.name ? ' · ' + booking.servicePackage.name : ''}</p><p>{dateLabel(booking.scheduledAt)}</p><p>{booking.totalPrice} {booking.currency}</p><span className="provider-workspace-pill">{displayEnum(booking.status)}</span>{booking.venuePackageId && <p>Venue package booking</p>}{cancellation && <p>Cancellation reason: {cancellation.reason || 'Not provided'}</p>}</div>
        <div className="provider-workspace-actions">{pending && <><button type="button" disabled={busy} onClick={() => choose(booking, 'CONFIRMED')}>Accept booking</button><button type="button" disabled={busy} onClick={() => choose(booking, 'REJECTED')}>Reject booking</button></>}{booking.status === 'CONFIRMED' && hasStarted(booking) && <button type="button" disabled={busy} onClick={() => choose(booking, 'COMPLETED')}>Mark as completed</button>}{cancellation && booking.status === 'CANCELLATION_REQUESTED' && <><button type="button" disabled={busy} onClick={() => choose(booking, 'COMPLETED', cancellation)}>Approve cancellation</button><button type="button" disabled={busy} onClick={() => choose(booking, 'PROVIDER_REJECTED', cancellation)}>Reject cancellation</button></>}</div>
        {selected?.booking.id === booking.id && <div className="provider-workspace-confirm"><p>Confirm {decisionLabel(selected)}?</p>{!selected.cancellation && selected.status === 'COMPLETED' && <p>The customer can then leave a review, but can no longer pay online for this booking.</p>}{selected.cancellation && <label>Response (optional)<textarea maxLength={1000} value={response} disabled={busy} onChange={(event) => setResponse(event.target.value)} /></label>}<button type="button" disabled={busy} onClick={confirm}>Confirm decision</button> <button type="button" disabled={busy} onClick={() => setSelected(null)}>Cancel</button></div>}
      </li>;
    })}</ul>}
  </section>;
}

export function ProviderReviews({ kind, listing, runProtectedRequest }) {
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setResult(null); setError('');
    runProtectedRequest(() => getProviderListingReviews(kind, listing.id, page, controller.signal)).then((data) => { if (active) setResult(data); }).catch((failure) => { if (active) setError(failure?.message || 'Unable to load reviews.'); });
    return () => { active = false; controller.abort(); };
  }, [kind, listing.id, page, attempt, runProtectedRequest]);
  return <section className="provider-workspace-editor"><h3>Customer reviews</h3><button type="button" onClick={() => setAttempt((old) => old + 1)}>Refresh reviews</button>
    {error && <p role="alert">{error}</p>}{!result && !error && <p role="status">Loading reviews...</p>}
    {result && <><p>{result.rating.reviewCount ? `${result.rating.averageRating} / 5 · ${result.rating.reviewCount} reviews` : 'No ratings yet.'}</p><ul className="provider-workspace-list">{result.reviews.map((review) => <li key={review.id}><div><strong>{[review.user?.firstName, review.user?.lastName].filter(Boolean).join(' ') || 'Customer'}</strong><p>{review.rating} / 5 · {dateLabel(review.createdAt)}</p><p>{review.comment || 'No written comment.'}</p></div></li>)}</ul><div className="provider-workspace-pagination"><button type="button" disabled={page <= 1} onClick={() => setPage((old) => old - 1)}>Previous</button><span>Page {result.pagination.page} of {Math.max(1, result.pagination.totalPages)}</span><button type="button" disabled={page >= result.pagination.totalPages} onClick={() => setPage((old) => old + 1)}>Next</button></div></>}
  </section>;
}

export function WorkspaceNotifications({ userId, runProtectedRequest }) {
  const [page, setPage] = useState(1);
  const [unread, setUnread] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const { busy, error: actionError, message, perform } = useAction(runProtectedRequest);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setResult(null); setError('');
    runProtectedRequest(async () => {
      const [notifications, count] = await Promise.all([getNotifications(userId, page, unread, controller.signal), getUnreadNotificationCount(controller.signal)]);
      return { ...notifications, count };
    }).then((data) => { if (active) setResult(data); }).catch((failure) => { if (active) setError(failure?.message || 'Unable to load notifications.'); });
    return () => { active = false; controller.abort(); };
  }, [userId, page, unread, attempt, runProtectedRequest]);
  function refresh() { setAttempt((old) => old + 1); }
  return <section className="provider-workspace-card"><h2>Notifications</h2>
    <div className="provider-workspace-filters"><label className="provider-workspace-inline-check"><input type="checkbox" checked={unread} disabled={busy} onChange={(event) => { setUnread(event.target.checked); setPage(1); }} />Unread only</label><button type="button" disabled={busy} onClick={refresh}>Refresh notifications</button><button type="button" disabled={busy || !result?.count} onClick={() => perform(markAllNotificationsRead, () => { setPage(1); refresh(); }, 'All notifications marked as read.')}>Mark all as read</button></div>
    {(error || actionError) && <p role="alert">{error || actionError}</p>}{message && <p role="status">{message}</p>}{!result && !error && <p role="status">Loading notifications...</p>}
    {result && <><p>{result.count} unread notifications</p>{result.notifications.length === 0 && <p>No notifications found.</p>}<ul className="provider-workspace-list">{result.notifications.map((item) => <li key={item.id}><div><h3>{item.title}</h3><p>{item.message}</p><p>{dateLabel(item.createdAt)} · {item.isRead ? 'Read' : 'Unread'}</p></div>{!item.isRead && <button type="button" disabled={busy} onClick={() => perform(() => markNotificationRead(userId, item.id), () => { setPage(1); refresh(); }, 'Notification marked as read.')}>Mark as read</button>}</li>)}</ul><div className="provider-workspace-pagination"><button type="button" disabled={busy || page <= 1} onClick={() => setPage((old) => old - 1)}>Previous</button><span>Page {result.pagination.page} of {Math.max(1, result.pagination.totalPages)}</span><button type="button" disabled={busy || page >= result.pagination.totalPages} onClick={() => setPage((old) => old + 1)}>Next</button></div></>}
  </section>;
}
