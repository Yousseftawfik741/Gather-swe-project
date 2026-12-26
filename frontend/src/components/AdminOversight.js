import { useEffect, useState } from 'react';
import apiRequest from '../services/api';

export default function AdminOversight({ kind, runProtectedRequest }) {
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    setData(null); setError('');
    runProtectedRequest(() => apiRequest(`/admin/${kind}?page=${page}&limit=20`))
      .then(response => { if (active) { if (response?.success !== true || !Array.isArray(response.data?.records)) throw new Error('Invalid server response.'); setData(response.data); } })
      .catch(error => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [kind, page, version, runProtectedRequest]);
  async function update(path, body) {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await runProtectedRequest(() => apiRequest(path, { method: 'PATCH', body }));
      if (response?.success !== true) throw new Error('The change was not confirmed.');
      setVersion(value => value + 1);
    } catch (failure) { setError(failure.message); } finally { setBusy(false); }
  }
  return <section className="provider-workspace-card"><h2>{kind === 'bookings' ? 'Booking oversight' : kind === 'reviews' ? 'Review moderation' : 'Review reports'}</h2>
    {error && <p role="alert">{error}</p>}{!data && !error && <p role="status">Loading records…</p>}
    {error && <button onClick={() => setVersion(value => value + 1)}>Retry</button>}
    {data && <><div className="provider-workspace-records">
      {data.records.map(record => <article className="provider-workspace-card" key={record.id}>
        {kind === 'bookings' ? <><h3>{record.event?.title}</h3><p>{record.venue?.name || record.servicePackage?.name} · {record.status}</p><p>{record.currency} {record.totalPrice}</p><p>Reference: {record.id}</p></>
          : kind === 'reviews' ? <><h3>Rating: {record.rating}/5</h3><p>{record.comment || 'No comment'}</p><p>{record.isModerationActive ? 'Visible' : 'Hidden'} · {record._count?.reports || 0} reports</p><button disabled={busy} onClick={() => update(`/admin/reviews/${record.id}/status`, { isModerationActive: !record.isModerationActive })}>{record.isModerationActive ? 'Hide review' : 'Restore review'}</button></>
          : <><h3>{record.status}</h3><p>Reason: {record.reason}</p><p>Review: {record.review?.comment || 'No comment'}</p>{record.status === 'PENDING' && <div className="provider-workspace-actions"><button disabled={busy} onClick={() => update(`/admin/reports/${record.id}/status`, { status:'RESOLVED' })}>Resolve</button><button disabled={busy} onClick={() => update(`/admin/reports/${record.id}/status`, { status:'DISMISSED' })}>Dismiss</button></div>}</>}
      </article>)}
      {!data.records.length && <p>No records found.</p>}</div>
      <div className="provider-workspace-actions"><button disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Previous</button><span>Page {page} of {Math.max(1, data.pagination.totalPages)}</span><button disabled={page >= data.pagination.totalPages} onClick={() => setPage(value => value + 1)}>Next</button></div>
    </>}
  </section>;
}
