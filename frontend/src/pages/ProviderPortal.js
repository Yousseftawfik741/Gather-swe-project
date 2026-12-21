import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import { getMyProviderProfile, submitProviderApplication, validateProviderApplication } from '../services/providerApplicationApi';
import './ProviderPortal.css';

const fields = [
  { key: 'businessName', label: 'Business name', maxLength: 150, required: true },
  { key: 'description', label: 'Business description', maxLength: 2000, multiline: true },
  { key: 'phone', label: 'Business phone', maxLength: 30, type: 'tel' },
  { key: 'address', label: 'Business address', maxLength: 500, multiline: true }
];

const emptyForm = { businessName: '', description: '', phone: '', address: '' };

const statusContent = {
  PENDING: { label: 'Pending approval', detail: 'Your application is under review. Listing creation and publication require administrator approval.' },
  APPROVED: { label: 'Approved', detail: 'Your provider account is approved. Open your dashboard to manage your business and listings.' },
  REJECTED: { label: 'Rejected', detail: 'Your application was not approved. Contact the Gather team about next steps. Only an administrator can reopen a rejected application.' },
  SUSPENDED: { label: 'Suspended', detail: 'Your provider account is suspended. Contact the Gather team. Listing management remains restricted.' }
};

function ApplicationForm({ userId }) {
  const { restoreSession, runProtectedRequest } = useAuth();
  const [values, setValues] = useState(emptyForm);
  const [confirmed, setConfirmed] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const lock = useRef(false);
  const active = useRef(true);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  function update(field, value) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({ ...previous, [field]: '' }));
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    if (lock.current || uncertain) return;
    const validation = validateProviderApplication(values);
    setFieldErrors(validation.errors);
    if (!validation.isValid || !confirmed) {
      setError(confirmed ? 'Correct the highlighted fields before submitting.' : 'Confirm that you understand the account role change.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const provider = await runProtectedRequest(() => submitProviderApplication(values, userId));
      if (!active.current) return;
      setUncertain(true);
      setError('Application submitted. Verifying your provider account...');
      await restoreSession();
      if (active.current && provider.status === 'PENDING') {
        setError('Application submitted. Verify your account to see its current approval status.');
      }
    } catch (failure) {
      if (!active.current) return;
      if (!failure?.status || failure.status >= 500 || failure.status === 409 || failure.status === 403) {
        setUncertain(true);
        setError('The application result could not be confirmed. Verify your account before submitting again.');
      } else {
        setError(failure?.message || 'Unable to submit your application.');
        if (failure?.data?.errors) {
          const nextErrors = {};
          for (const field of fields) {
            const value = failure.data.errors[field.key];
            if (Array.isArray(value) && typeof value[0] === 'string') nextErrors[field.key] = value[0];
            else if (typeof value === 'string') nextErrors[field.key] = value;
          }
          setFieldErrors(nextErrors);
        }
      }
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }

  return (
    <section className="provider-portal-card" aria-labelledby="provider-application-title">
      <h1 id="provider-application-title">Become a Gather provider</h1>
      <p>Apply to offer your venue or services on Gather. Your application will be reviewed before you can publish listings.</p>
      <form className="provider-portal-form" onSubmit={submit} noValidate>
        {fields.map((field) => {
          const props = {
            id: `provider-${field.key}`,
            name: field.key,
            value: values[field.key],
            maxLength: field.maxLength,
            required: field.required || false,
            disabled: busy || uncertain,
            'aria-invalid': Boolean(fieldErrors[field.key]),
            'aria-describedby': fieldErrors[field.key] ? `provider-error-${field.key}` : undefined,
            onChange: (event) => update(field.key, event.target.value)
          };
          return (
            <div className="provider-portal-field" key={field.key}>
              <label htmlFor={props.id}>{field.label}{field.required ? ' *' : ' (optional)'}</label>
              {field.multiline ? <textarea {...props} rows={field.key === 'description' ? 4 : 2} /> : <input {...props} type={field.type || 'text'} />}
              {fieldErrors[field.key] && <small id={`provider-error-${field.key}`} className="provider-portal-error">{fieldErrors[field.key]}</small>}
            </div>
          );
        })}
        <label className="provider-portal-confirm">
          <input type="checkbox" checked={confirmed} disabled={busy || uncertain} onChange={(event) => setConfirmed(event.target.checked)} />
          <span>I understand that submitting converts my customer account into a provider account. Approval is separate, and I cannot create another provider application from this account.</span>
        </label>
        {error && <p role="alert" className="provider-portal-error">{error}</p>}
        <button className="provider-portal-action" type="submit" disabled={busy || uncertain}>{busy ? 'Submitting application...' : 'Submit provider application'}</button>
        {uncertain && <button type="button" className="provider-portal-secondary" onClick={() => restoreSession()}>Verify account status</button>}
      </form>
    </section>
  );
}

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
      <h1 id="provider-status-title">Provider application status</h1>
      {status === 'loading' && <p role="status">Loading your provider profile...</p>}
      {error && <p role="alert" className="provider-portal-error">{error}</p>}
      {provider && (
        <>
          <div className="provider-portal-status" data-status={provider.status}>
            <strong>{statusContent[provider.status].label}</strong>
            <p>{statusContent[provider.status].detail}</p>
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
      <button className="provider-portal-secondary" type="button" disabled={status === 'loading'} onClick={() => setAttempt((previous) => previous + 1)}>Refresh application status</button>
    </section>
  );
}

export default function ProviderPortal() {
  const { user } = useAuth();

  return (
    <div className="provider-portal-page">
      <Navbar />
      <main className="provider-portal-main">
        {user?.role === 'CUSTOMER' && <ApplicationForm key={user.id} userId={user.id} />}
        {user?.role === 'PROVIDER' && <ApplicationStatus key={user.id} userId={user.id} />}
        {!['CUSTOMER', 'PROVIDER'].includes(user?.role) && <section className="provider-portal-card"><h1>Access denied</h1><p>A customer or provider account is required.</p><Link to="/">Return home</Link></section>}
      </main>
      <Footer />
    </div>
  );
}
