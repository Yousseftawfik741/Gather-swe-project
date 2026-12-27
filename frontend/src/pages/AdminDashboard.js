import AdminOversight from '../components/AdminOversight';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import AdminRecords from '../components/AdminRecords';
import { WorkspaceNotifications } from '../components/ProviderOperations';
import { getAdminOverview } from '../services/adminApi';
import { VENUE_TYPES, SERVICE_CATEGORIES, displayEnum } from '../services/providerListingApi';
import './ProviderDashboard.css';
import './AdminDashboard.css';

const SECTIONS = [['overview', 'Overview'], ['providers', 'Provider applications'], ['users', 'Users'], ['venues', 'Venues'], ['services', 'Services'], ['venue-packages', 'Venue packages'], ['service-packages', 'Service packages'], ['categories', 'Categories'], ['bookings', 'Bookings'], ['reviews', 'Reviews'], ['reports', 'Reports'], ['notifications', 'Notifications']];
const metricLabels = { providers: 'Pending applications', users: 'User accounts', venues: 'Venue listings', services: 'Service listings' };

function AdminOverview({ runProtectedRequest, openSection }) {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setSummary(null); setError('');
    runProtectedRequest(() => getAdminOverview(controller.signal)).then((data) => { if (active) setSummary(data); }).catch((failure) => { if (active) setError(failure?.message || 'Unable to load dashboard totals.'); });
    return () => { active = false; controller.abort(); };
  }, [runProtectedRequest, attempt]);
  return <>
    <div className="provider-workspace-heading"><h2>Administration overview</h2><button type="button" onClick={() => setAttempt((old) => old + 1)}>Refresh dashboard</button></div>
    {error && <p role="alert">{error}</p>}{!summary && !error && <p role="status">Loading administrative totals...</p>}
    {summary && <div className="provider-workspace-metrics">{Object.keys(metricLabels).map((kind) => <section className="provider-workspace-card" key={kind}><h3>{metricLabels[kind]}</h3><strong className="provider-workspace-number">{summary[kind]}</strong><p><button type="button" onClick={() => openSection(kind)}>Manage {metricLabels[kind].toLowerCase()}</button></p></section>)}</div>}
  </>;
}

function Categories() {
  return <section className="provider-workspace-card"><h2>Marketplace categories</h2><p>These categories are defined by the current server schema. Category creation, editing and removal require administrative API support.</p><div className="admin-category-grid"><section><h3>Venue types</h3><ul>{VENUE_TYPES.map((value) => <li key={value}>{displayEnum(value)}</li>)}</ul></section><section><h3>Service categories</h3><ul>{SERVICE_CATEGORIES.map((value) => <li key={value}>{value === 'PHOTOGRAPHY' ? 'Photography and videography' : value === 'SOUND_LIGHTING' ? 'Sound and lighting' : displayEnum(value)}</li>)}</ul></section></div></section>;
}

function AdminWorkspace({ user, runProtectedRequest }) {
  const [section, setSection] = useState('overview');
  return <main className="provider-workspace-main admin-workspace-main">
    <header className="provider-workspace-heading"><div><h1>Admin Dashboard</h1><p>Manage Gather accounts, applications and marketplace listings.</p></div><Link to="/">Return to homepage</Link></header>
    <nav className="provider-workspace-nav" aria-label="Administration workspace">{SECTIONS.map(([id, label]) => <button key={id} aria-pressed={section === id} type="button" onClick={() => setSection(id)}>{label}</button>)}</nav>
    {section === 'overview' && <AdminOverview runProtectedRequest={runProtectedRequest} openSection={setSection} />}
    {['providers', 'users', 'venues', 'services', 'venue-packages', 'service-packages'].includes(section) && <AdminRecords key={section} kind={section} runProtectedRequest={runProtectedRequest} />}
    {section === 'categories' && <Categories />}
    {['bookings', 'reviews', 'reports'].includes(section) && <AdminOversight key={section} kind={section} runProtectedRequest={runProtectedRequest} />}
    {section === 'notifications' && <WorkspaceNotifications userId={user.id} runProtectedRequest={runProtectedRequest} />}
  </main>;
}
export default function AdminDashboard() {
  const { user, runProtectedRequest } = useAuth();
  return <div className="provider-workspace-page"><Navbar />{user?.role === 'ADMIN' ? <AdminWorkspace key={user.id} user={user} runProtectedRequest={runProtectedRequest} /> : <main className="provider-workspace-main"><h1>Access denied</h1><p>An administrator account is required.</p><Link to="/">Return home</Link></main>}<Footer /></div>;
}
