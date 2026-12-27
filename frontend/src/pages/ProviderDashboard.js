import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import { BOOKING_STATUSES, getProviderDashboard, updateProviderProfile } from '../services/providerDashboardApi';
import { validateProviderApplication } from '../services/providerApplicationApi';
import ProviderListings from '../components/ProviderListings';
import { ProviderBookings, WorkspaceNotifications } from '../components/ProviderOperations';
import './ProviderDashboard.css';

const labels = { PENDING: 'Pending', CONFIRMED: 'Confirmed', REJECTED: 'Rejected', CANCELLATION_REQUESTED: 'Cancellation requested', CANCELLED: 'Cancelled', COMPLETED: 'Completed' };
const fields = [
  ['businessName', 'Business name', 150],
  ['description', 'Business description', 2000],
  ['phone', 'Business phone', 30],
  ['address', 'Business address', 500]
];

function Overview({ summary }) {
  return <>
    <div className="provider-workspace-metrics">
      {['venues', 'services'].map((kind) => <section className="provider-workspace-card" key={kind}>
        <h2>{kind === 'venues' ? 'Venues' : 'Services'}</h2>
        <strong className="provider-workspace-number">{summary[kind].total}</strong>
        <p>{summary[kind].active} active · {summary[kind].inactive} inactive</p>
      </section>)}
      <section className="provider-workspace-card">
        <h2>Bookings</h2><strong className="provider-workspace-number">{summary.bookings.total}</strong>
        <p>{summary.bookings.PENDING} pending requests</p>
      </section>
    </div>
    <section className="provider-workspace-card">
      <h2>Booking overview</h2>
      <dl className="provider-workspace-status-list">{BOOKING_STATUSES.map((status) => <div key={status}><dt>{labels[status]}</dt><dd>{summary.bookings[status]}</dd></div>)}</dl>
    </section>
  </>;
}

function Profile({ provider, userId, runProtectedRequest, onUpdated }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(([key]) => [key, provider[key] || ''])));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  async function save(event) {
    event.preventDefault();
    if (lock.current) return;
    setMessage('');
    setError('');
    const validation = validateProviderApplication(values);
    setErrors(validation.errors);
    if (!validation.isValid) return;
    lock.current = true;
    setBusy(true);
    try {
      const record = await runProtectedRequest(() => updateProviderProfile(values, userId));
      if (active.current) {
        onUpdated(record);
        setMessage('Business profile saved.');
      }
    } catch (failure) {
      if (active.current) setError(failure?.message || 'Unable to save your profile.');
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  return <section className="provider-workspace-card">
    <h2>Business profile</h2>
    <form className="provider-workspace-form" onSubmit={save} noValidate>
      {fields.map(([key, label, maxLength]) => {
        const props = { id: `provider-profile-${key}`, value: values[key], maxLength, disabled: busy, required: key === 'businessName', 'aria-invalid': Boolean(errors[key]), 'aria-describedby': errors[key] ? `profile-error-${key}` : undefined, onChange: (event) => { setValues((old) => ({ ...old, [key]: event.target.value })); setErrors((old) => ({ ...old, [key]: '' })); setMessage(''); } };
        return <div key={key}><label htmlFor={props.id}>{label}</label>{key === 'description' || key === 'address' ? <textarea {...props} rows={3} /> : <input {...props} type={key === 'phone' ? 'tel' : 'text'} />}{errors[key] && <small id={`profile-error-${key}`} role="alert">{errors[key]}</small>}</div>;
      })}
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      <button className="provider-workspace-primary" disabled={busy} type="submit">{busy ? 'Saving...' : 'Save business profile'}</button>
    </form>
  </section>;
}

function Workspace({ userId, runProtectedRequest }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [section, setSection] = useState('overview');
  const listingChanged = useRef(false);
  function openSection(id) {
    setSection(id);
    if (id === 'overview' && listingChanged.current) {
      listingChanged.current = false;
      setAttempt((old) => old + 1);
    }
  }
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setData(null);
    setError('');
    runProtectedRequest(() => getProviderDashboard(userId, controller.signal))
      .then((record) => { if (active) setData(record); })
      .catch((failure) => { if (active) setError(failure?.message || 'Unable to load your dashboard.'); });
    return () => { active = false; controller.abort(); };
  }, [userId, attempt, runProtectedRequest]);
  const approved = data?.provider.status === 'APPROVED';
  return <main className="provider-workspace-main">
    <header className="provider-workspace-heading">
      <div><Link to="/provider">Business profile</Link><h1>Provider Dashboard</h1>{approved && <p>{data.provider.businessName}</p>}</div>
      <button type="button" onClick={() => setAttempt((old) => old + 1)}>Refresh dashboard</button>
    </header>
    {!data && !error && <p role="status">Loading provider dashboard...</p>}
    {error && <p role="alert">{error}</p>}
    {data && !approved && <section className="provider-workspace-card"><h2>Dashboard unavailable</h2><p>Your provider status is {data.provider.status.toLowerCase()}. Administrator approval is required before managing listings.</p>{data.provider.rejectionReason && <p>Reason: {data.provider.rejectionReason}</p>}<Link to="/provider">Check business status</Link> <button type="button" onClick={() => openSection(section === "notifications" ? "overview" : "notifications")}>{section === "notifications" ? "Hide notifications" : "View notifications"}</button></section>}
    {data && !approved && section === "notifications" && <WorkspaceNotifications userId={userId} runProtectedRequest={runProtectedRequest} />}
    {approved && <>
      <nav className="provider-workspace-nav" aria-label="Provider workspace">
        {[['overview', 'Overview'], ['listings', 'My Listings'], ['bookings', 'Bookings'], ['notifications', 'Notifications'], ['profile', 'Business profile']].map(([id, label]) => <button key={id} type="button" aria-pressed={section === id} onClick={() => openSection(id)}>{label}</button>)}
      </nav>
      {section === 'overview' && <Overview summary={data.summary} />}
      {section === 'listings' && <ProviderListings providerId={data.provider.id} runProtectedRequest={runProtectedRequest} onChanged={() => { listingChanged.current = true; }} />}
      {section === 'bookings' && <ProviderBookings providerId={data.provider.id} runProtectedRequest={runProtectedRequest} onChanged={() => { listingChanged.current = true; }} />}
      {section === 'notifications' && <WorkspaceNotifications userId={userId} runProtectedRequest={runProtectedRequest} />}
      {section === 'profile' && <Profile provider={data.provider} userId={userId} runProtectedRequest={runProtectedRequest} onUpdated={(provider) => setData((old) => ({ ...old, provider }))} />}
    </>}
  </main>;
}

export default function ProviderDashboard() {
  const { user, runProtectedRequest } = useAuth();
  return <div className="provider-workspace-page"><Navbar />{user?.role === 'PROVIDER' ? <Workspace key={user.id} userId={user.id} runProtectedRequest={runProtectedRequest} /> : <main className="provider-workspace-main"><h1>Access denied</h1><p>A provider account is required.</p><Link to="/">Return home</Link></main>}<Footer /></div>;
}
