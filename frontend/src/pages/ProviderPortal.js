import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import { getMyProviderProfile } from '../services/providerApplicationApi';
import './ProviderPortal.css';

const statusContent = {
  PENDING: { label: 'Pending approval', detail: 'Your business application is awaiting administrator approval. Refresh this page to check its status.' },
  APPROVED: { label: 'Active', detail: 'Your business account is active. Open your dashboard to manage your business and listings.' },
  REJECTED: { label: 'Rejected', detail: 'Your application was not approved. Contact the Gather team about next steps. Only an administrator can reopen a rejected application.' },
  SUSPENDED: { label: 'Suspended', detail: 'Your provider account is suspended. Contact the Gather team. Listing management remains restricted.' }
};

function ApplicationStatus({ userId }) {
  const { runProtectedRequest } = useAuth();
  const [provider, setProvider] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setStatus('loading');
    setProvider(null);
    setError('');
    runProtectedRequest(() => getMyProviderProfile(userId, controller.signal)).then((record) => {
      if (active) {
        setProvider(record);
        setStatus('ready');
      }
    }).catch((failure) => {
      if (active) {
        setError(failure?.status === 404 ? 'Your provider profile could not be found. Contact the Gather team.' : failure?.message || 'Unable to load your provider application.');
        setStatus('error');
      }
    });
    return () => { active = false; controller.abort(); };
  }, [userId, runProtectedRequest, attempt]);

  return (
    <section className="provider-portal-card" aria-labelledby="provider-status-title">
      <h1 id="provider-status-title">Business account status</h1>
      {status === 'loading' && <p role="status">Loading your provider profile...</p>}
      {error && <p role="alert" className="provider-portal-error">{error}</p>}
      {provider && (
        <>
          <div className="provider-portal-status" data-status={provider.status}>
            <strong>{statusContent[provider.status].label}</strong>
            <p>{statusContent[provider.status].detail}</p>{provider.rejectionReason && <p>Reason: {provider.rejectionReason}</p>}
          </div>
          {provider.status === 'APPROVED' && <Link className="provider-portal-action" to="/provider/dashboard">Open Provider Dashboard</Link>}
          <dl className="provider-portal-profile">
            <dt>Business name</dt><dd>{provider.businessName}</dd>
            <dt>Description</dt><dd>{provider.description || 'Not provided'}</dd>
            <dt>Phone</dt><dd>{provider.phone || 'Not provided'}</dd>
            <dt>Address</dt><dd>{provider.address || 'Not provided'}</dd>
          </dl>
        </>
      )}
      <button className="provider-portal-secondary" type="button" disabled={status === 'loading'} onClick={() => setAttempt((previous) => previous + 1)}>Refresh business status</button>
    </section>
  );
}

export default function ProviderPortal() {
  const { user } = useAuth();

  return (
    <div className="provider-portal-page">
      <Navbar />
      <main className="provider-portal-main">
        {user?.role === 'PROVIDER' && <ApplicationStatus key={user.id} userId={user.id} />}
        {user?.role !== 'PROVIDER' && <section className="provider-portal-card"><h1>Access denied</h1><p>A provider account is required.</p><Link to="/">Return home</Link></section>}
      </main>
      <Footer />
    </div>
  );
}
