import { useEffect, useRef, useState } from 'react';
import { getOwnedListings } from '../services/providerDashboardApi';
import { displayEnum, setListingActive } from '../services/providerListingApi';
import ProviderListingEditor from './ProviderListingEditor';
import ProviderPackageManager, { VenueImageManager } from './ProviderListingAssets';
import ProviderAvailability from './ProviderAvailability';
import { ProviderReviews } from './ProviderOperations';

export default function ProviderListings({ providerId, runProtectedRequest, onChanged }) {
  const [kind, setKind] = useState('venues');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [panel, setPanel] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const active = useRef(true);
  const venue = kind === 'venues';
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  useEffect(() => {
    let current = true;
    const controller = new AbortController();
    setResult(null); setError('');
    runProtectedRequest(() => getOwnedListings(kind, providerId, page, status, controller.signal))
      .then((data) => { if (current) setResult(data); })
      .catch((failure) => { if (current) setError(failure?.message || 'Unable to load your listings.'); });
    return () => { current = false; controller.abort(); };
  }, [kind, providerId, page, status, attempt, runProtectedRequest]);
  function refresh() { setResult(null); setAttempt((old) => old + 1); }
  function closePanel() { setPanel(null); refresh(); }
  function saved(record) {
    setPanel(null); setMessage(`${record.name} saved and submitted for approval.`); setPage(1); setStatus(''); refresh(); onChanged?.();
  }
  async function changeActive(item) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(''); setMessage('');
    try {
      const record = await runProtectedRequest(() => setListingActive(kind, providerId, item.id, !item.isActive));
      if (active.current) { setConfirm(null); setMessage(`${record.name} ${record.isActive ? 'activated' : 'deactivated'}.`); refresh(); onChanged?.(); }
    } catch (failure) {
      if (active.current) setError(failure?.message || 'Unable to update listing status.');
    } finally { lock.current = false; if (active.current) setBusy(false); }
  }
  return <section className="provider-workspace-card">
    <h2>My Listings</h2>
    {message && <p role="status">{message}</p>}
    {panel ? <>
      {panel.mode === 'edit' ? <ProviderListingEditor key={panel.listing?.id || 'new'} kind={kind} listing={panel.listing} providerId={providerId} runProtectedRequest={runProtectedRequest} onSaved={saved} onCancel={closePanel} /> :
      <><div className="provider-workspace-heading"><h3>{panel.listing.name}</h3><button type="button" onClick={closePanel}>Back to listings</button></div>
        {panel.mode === 'packages' && <ProviderPackageManager key={panel.listing.id} kind={kind} listing={panel.listing} providerId={providerId} runProtectedRequest={runProtectedRequest} />}
        {panel.mode === 'reviews' && <ProviderReviews key={panel.listing.id} kind={kind} listing={panel.listing} runProtectedRequest={runProtectedRequest} />}
        {panel.mode === 'availability' && <ProviderAvailability key={panel.listing.id} kind={kind} listing={panel.listing} runProtectedRequest={runProtectedRequest} />}
        {panel.mode === 'images' && <VenueImageManager key={panel.listing.id} listing={panel.listing} runProtectedRequest={runProtectedRequest} />}
      </>}
    </> : <>
      <div className="provider-workspace-filters">
        <label>Listing type<select value={kind} disabled={busy} onChange={(event) => { setKind(event.target.value); setPage(1); setConfirm(null); setResult(null); setMessage(''); }}><option value="venues">Venues</option><option value="services">Services</option></select></label>
        <label>Listing status<select value={status} disabled={busy} onChange={(event) => { setStatus(event.target.value); setPage(1); setConfirm(null); setResult(null); }}><option value="">All statuses</option><option value="true">Active</option><option value="false">Inactive</option></select></label>
        <button type="button" disabled={busy} onClick={refresh}>Refresh listings</button>
        <button type="button" className="provider-workspace-primary" disabled={busy} onClick={() => { setMessage(''); setPanel({ mode: 'edit', listing: null }); }}>Add {venue ? 'venue' : 'service'}</button>
      </div>
      {!result && !error && <p role="status">Loading your listings...</p>}
      {error && <p role="alert">{error}</p>}
      {result && <>
        {result.records.length === 0 ? <p>No {kind} found for this filter.</p> : <ul className="provider-workspace-list">
          {result.records.map((item) => <li key={item.id}>
            <div><h3>{item.name}</h3><p>{venue ? [displayEnum(item.type), item.city].filter(Boolean).join(' · ') : displayEnum(item.category)}</p><p>{item.price != null ? `${Number(item.price).toLocaleString()} ${item.currency || ''}` : 'Price not provided'}</p><span className="provider-workspace-pill">{item.isActive ? 'Active' : 'Inactive'}</span><p>Review status: {displayEnum(item.approvalStatus || (item.isModerationActive === false ? 'REJECTED' : 'APPROVED'))}</p>{item.rejectionReason && <p>Reason: {item.rejectionReason}</p>}</div>
            <div className="provider-workspace-actions">
              <button type="button" disabled={busy} onClick={() => setPanel({ mode: 'edit', listing: item })}>Edit listing</button>
              <button type="button" disabled={busy} onClick={() => setPanel({ mode: 'packages', listing: item })}>Manage packages</button>
              {venue && <button type="button" disabled={busy} onClick={() => setPanel({ mode: 'images', listing: item })}>Manage images</button>}
              <button type="button" disabled={busy || !item.isActive} onClick={() => setPanel({ mode: 'availability', listing: item })}>Manage availability</button>
              <button type="button" disabled={busy} onClick={() => setPanel({ mode: 'reviews', listing: item })}>Customer reviews</button>
              <button type="button" disabled={busy || (!item.isActive && item.isModerationActive === false)} onClick={() => setConfirm(item.id)}>{item.isActive ? 'Deactivate listing' : 'Activate listing'}</button>
            </div>
            {confirm === item.id && <div className="provider-workspace-confirm"><p>{item.isActive ? 'Deactivate this listing? It will no longer be available for new public bookings.' : 'Activate this listing? Public visibility remains subject to administrator moderation.'}</p><button type="button" disabled={busy} onClick={() => changeActive(item)}>Confirm {item.isActive ? 'deactivation' : 'activation'}</button> <button type="button" disabled={busy} onClick={() => setConfirm(null)}>Cancel</button></div>}
          </li>)}
        </ul>}
        <div className="provider-workspace-pagination"><button type="button" disabled={busy || page <= 1} onClick={() => { setResult(null); setPage((old) => old - 1); setConfirm(null); }}>Previous</button><span>Page {result.pagination.page} of {Math.max(1, result.pagination.totalPages)} · {result.pagination.total} listings</span><button type="button" disabled={busy || page >= result.pagination.totalPages} onClick={() => { setResult(null); setPage((old) => old + 1); setConfirm(null); }}>Next</button></div>
      </>}
    </>}
  </section>;
}
