import { useEffect, useRef, useState } from 'react';
import { ADMIN_ROLES, PROVIDER_TRANSITIONS, getAdminRecords, getAdminUser, setAdminAccountStatus, setAdminProviderStatus, setAdminListingStatus } from '../services/adminApi';
import { displayEnum } from '../services/providerListingApi';
import { ProviderReviews } from './ProviderOperations';

const sectionNames = { providers: 'Provider applications', users: 'User management', venues: 'Venue moderation', services: 'Service moderation', 'venue-packages': 'Venue package moderation', 'service-packages': 'Service package moderation' };
const statusActions = { APPROVED: 'Approve provider', REJECTED: 'Reject provider', SUSPENDED: 'Suspend provider', PENDING: 'Reopen application' };
function fullName(user) { return [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'User'; }

function UserDetails({ id, runProtectedRequest, busy, chooseProvider, close }) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setRecord(null); setError('');
    runProtectedRequest(() => getAdminUser(id, controller.signal)).then((data) => { if (active) setRecord(data); }).catch((failure) => { if (active) setError(failure?.message || 'Unable to load account details.'); });
    return () => { active = false; controller.abort(); };
  }, [id, runProtectedRequest]);
  return <section className="provider-workspace-editor"><div className="provider-workspace-heading"><h3>User details</h3><button type="button" disabled={busy} onClick={close}>Close user details</button></div>
    {error && <p role="alert">{error}</p>}{!record && !error && <p role="status">Loading user details...</p>}
    {record && <><h4>{fullName(record)}</h4><p>{record.email} · {displayEnum(record.role)} · {record.isActive ? 'Active' : 'Inactive'}</p>
      {record.provider && <><h4>{record.provider.businessName}</h4><p>Provider status: {displayEnum(record.provider.status)}</p><p>{record.provider.description || 'No business description.'}</p><p>{record.provider.phone || 'No business phone.'}</p><p>{record.provider.address || 'No business address.'}</p><div className="provider-workspace-actions">{(PROVIDER_TRANSITIONS[record.provider.status] || []).map((status) => <button key={status} type="button" disabled={busy || (status === 'APPROVED' && (!record.isActive || record.role !== 'PROVIDER'))} onClick={() => chooseProvider(record.provider, status)}>{statusActions[status]}</button>)}</div></>}
    </>}
  </section>;
}

export default function AdminRecords({ kind, runProtectedRequest }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [role, setRole] = useState('');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [mutationError, setMutationError] = useState('');
  const [message, setMessage] = useState('');
  const [decision, setDecision] = useState(null);
  const [reason, setReason] = useState('');
  const [detail, setDetail] = useState(null);
  const [reviews, setReviews] = useState(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const active = useRef(true);
  const isUsers = kind === 'users';
  const isProviders = kind === 'providers';
  const isListings = !isUsers && !isProviders;
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  useEffect(() => {
    let current = true;
    const controller = new AbortController();
    setResult(null); setError('');
    runProtectedRequest(() => getAdminRecords(kind, { page, isActive: isUsers ? status : "", approvalStatus: isListings ? status : "", role, search }, controller.signal)).then((data) => { if (current) setResult(data); }).catch((failure) => { if (current) setError(failure?.message || 'Unable to load administrative records.'); });
    return () => { current = false; controller.abort(); };
  }, [kind, page, status, role, search, attempt, runProtectedRequest, isUsers, isListings]);
  function clearDetails() { setDecision(null); setDetail(null); setReviews(null); }
  function refresh() { clearDetails(); setMutationError(''); setAttempt((old) => old + 1); }
  function filtersChanged(setter, value) { setter(value); setPage(1); setResult(null); setAttempt((old) => old + 1); clearDetails(); setMessage(''); }
  function changeProvider(provider, next) { setReason(''); setMutationError(''); setDecision({ type: 'provider', item: provider, next, label: statusActions[next] }); }
  function changeAccount(user) { setMutationError(''); setDecision({ type: 'user', item: user, next: !user.isActive, label: user.isActive ? 'Deactivate account' : 'Activate account' }); }
  function changeListing(item, next) { setReason(''); setMutationError(''); setDecision({ type: 'listing', item, next, label: next === 'APPROVED' ? 'Approve listing' : 'Reject listing' }); }
  async function confirm() {
    if (!decision || lock.current || (decision.next === "REJECTED" && !reason.trim())) return;
    lock.current = true; setBusy(true); setMutationError(''); setMessage('');
    try {
      const { type, item, next } = decision;
      await runProtectedRequest(() => type === 'provider' ? setAdminProviderStatus(item, next, reason.trim()) : type === 'user' ? setAdminAccountStatus(item, next) : setAdminListingStatus(kind, item, next, reason.trim()));
      if (active.current) { setMessage('Administrative decision saved.'); setPage(1); refresh(); }
    } catch (failure) { if (active.current) setMutationError(failure?.message || 'Decision could not be confirmed. Refresh before retrying.'); }
    finally { lock.current = false; if (active.current) setBusy(false); }
  }
  return <section className="provider-workspace-card">
    <h2>{sectionNames[kind]}</h2>
    {isProviders && <p>Review pending applications. To suspend, restore or reopen an existing provider, use that provider's account under User management.</p>}
    {isListings && <p>Administrative restrictions affect public visibility independently of the provider's own active/inactive status.</p>}
    <div className="provider-workspace-filters">
      {!isProviders && <label>{isUsers ? 'Account status' : 'Moderation status'}<select value={status} disabled={busy} onChange={(event) => filtersChanged(setStatus, event.target.value)}><option value="">All statuses</option>{isUsers ? <><option value="true">Active</option><option value="false">Inactive</option></> : <><option value="PENDING">Pending approval</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option></>}</select></label>}
      {isUsers && <><label>Role<select value={role} disabled={busy} onChange={(event) => filtersChanged(setRole, event.target.value)}><option value="">All roles</option>{ADMIN_ROLES.map((value) => <option key={value} value={value}>{displayEnum(value)}</option>)}</select></label><form className="admin-search-form" onSubmit={(event) => { event.preventDefault(); filtersChanged(setSearch, query.trim()); }}><label>Search users<input value={query} maxLength={150} disabled={busy} onChange={(event) => setQuery(event.target.value)} /></label><button type="submit" disabled={busy}>Search</button></form></>}
      <button type="button" disabled={busy} onClick={refresh}>Refresh records</button>
    </div>
    {(error || mutationError) && <p role="alert">{error || mutationError}</p>}{message && <p role="status">{message}</p>}
    {decision && <section className="provider-workspace-confirm"><h3>Confirm administrative decision</h3><p>{decision.label}: {decision.item.businessName || decision.item.name || fullName(decision.item)}?</p>{decision.next === "REJECTED" && <label>Rejection reason<textarea value={reason} maxLength={500} required onChange={event => setReason(event.target.value)} /></label>}<button className="provider-workspace-primary" type="button" disabled={busy || (decision.next === "REJECTED" && !reason.trim())} onClick={confirm}>Confirm decision</button> <button type="button" disabled={busy} onClick={() => setDecision(null)}>Cancel decision</button></section>}
    {!result && !error && <p role="status">Loading records...</p>}
    {result && <>
      {!result.records.length && <p>No records found.</p>}
      <ul className="provider-workspace-list">{result.records.map((item) => <li key={item.id}>
        <div className="admin-record-info">
          {isProviders && <><h3>{item.businessName}</h3><p>{fullName(item.user)} · {item.user?.email}</p><p>{item.description || 'No business description.'}</p><p>{item.phone || 'No business phone.'} · {item.address || 'No business address.'}</p><span className="provider-workspace-pill">Pending approval</span></>}
          {isUsers && <><h3>{fullName(item)}</h3><p>{item.email} · {displayEnum(item.role)}</p><span className="provider-workspace-pill">{item.isActive ? 'Active' : 'Inactive'}</span>{item.provider && <p>{item.provider.businessName} · {displayEnum(item.provider.status)}</p>}</>}
          {isListings && <><h3>{item.name}</h3><p>{item.provider?.businessName || 'Provider'} · {displayEnum(item.provider?.status)}</p><p>{displayEnum(item.type || item.category)}{item.city ? ' · ' + item.city : ''}</p><p>{item.price} {item.currency}</p><p>{item.description}</p>{item.address && <p>{item.address} · Capacity: {item.capacity}</p>}{item.images?.map(image => <img key={image.id} src={image.url} alt={image.altText || item.name} width={120} loading="lazy" />)}{item.services?.map(inclusion => <p key={inclusion.servicePackageId}>{inclusion.servicePackage?.name}</p>)}<span className="provider-workspace-pill">{displayEnum(item.approvalStatus || (item.isModerationActive ? 'APPROVED' : 'REJECTED'))}</span>{item.rejectionReason && <p>Reason: {item.rejectionReason}</p>}<p>Provider status: {item.isActive ? 'Active' : 'Inactive'}</p></>}
        </div>
        <div className="provider-workspace-actions">
          {isProviders && <><button type="button" disabled={busy} onClick={() => changeProvider(item, 'APPROVED')}>Approve application</button><button type="button" disabled={busy} onClick={() => changeProvider(item, 'REJECTED')}>Reject application</button></>}
          {isUsers && <><button type="button" disabled={busy} onClick={() => { setDecision(null); setDetail(item.id); }}>View user details</button>{item.role === 'ADMIN' ? <span>Protected administrator</span> : <button type="button" disabled={busy} onClick={() => changeAccount(item)}>{item.isActive ? 'Deactivate account' : 'Activate account'}</button>}</>}
          {isListings && <>{!item.isModerationActive && <button type="button" disabled={busy} onClick={() => changeListing(item, 'APPROVED')}>Approve listing</button>}{item.approvalStatus !== 'REJECTED' && <button type="button" disabled={busy} onClick={() => changeListing(item, 'REJECTED')}>Reject listing</button>}{['venues', 'services'].includes(kind) && <button type="button" disabled={busy} onClick={() => { setDecision(null); setReviews(item); }}>View reviews</button>}</>}
        </div>
      </li>)}</ul>
      <div className="provider-workspace-pagination"><button type="button" disabled={busy || page <= 1} onClick={() => { clearDetails(); setResult(null); setPage((old) => old - 1); }}>Previous</button><span>Page {result.pagination.page} of {Math.max(1, result.pagination.totalPages)} · {result.pagination.total} records</span><button type="button" disabled={busy || page >= result.pagination.totalPages} onClick={() => { clearDetails(); setResult(null); setPage((old) => old + 1); }}>Next</button></div>
    </>}
    {detail && <UserDetails key={detail} id={detail} runProtectedRequest={runProtectedRequest} busy={busy} chooseProvider={changeProvider} close={() => { setDetail(null); setDecision(null); }} />}
    {reviews && <section className="provider-workspace-editor"><div className="provider-workspace-heading"><h3>{reviews.name}</h3><button type="button" disabled={busy} onClick={() => setReviews(null)}>Close reviews</button></div><ProviderReviews key={reviews.id} kind={kind} listing={reviews} runProtectedRequest={runProtectedRequest} /></section>}
  </section>;
}
