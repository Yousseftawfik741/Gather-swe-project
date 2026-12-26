import { useState } from 'react';
import { Link } from 'react-router-dom';
import apiRequest from '../services/api';

export default function ReviewReportButton({ reviewId }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [login, setLogin] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setMessage(''); setLogin(false);
    try {
      const response = await apiRequest(`/reviews/${encodeURIComponent(reviewId)}/report`, { method: 'POST', body: { reason } });
      if (response?.success !== true) throw new Error('Report could not be verified.');
      setMessage('Report submitted for administrator review.'); setOpen(false); setReason('');
    } catch (error) {
      setLogin(error.status === 401);
      setMessage(error.status === 401 ? 'Sign in to report a review.' : error.message);
    } finally { setBusy(false); }
  }

  return <div><button type="button" className="venue-review-action" onClick={() => setOpen(value => !value)}>Report review</button>
    {open && <form onSubmit={submit}><label>Reason for report<textarea required minLength={5} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label><button type="submit" disabled={busy}>Submit report</button></form>}
    {message && <p role="status">{message} {login && <Link to="/login">Sign in</Link>}</p>}
  </div>;
}
