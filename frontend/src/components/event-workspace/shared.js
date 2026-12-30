import { useEffect, useRef, useState } from 'react';

export const money = (value, currency = 'EGP') => value == null ? 'Not set' : `${currency} ${Number(value).toLocaleString('en-EG', { maximumFractionDigits: 2 })}`;
export const dateLabel = (value, timeZone) => value ? new Date(value).toLocaleString('en-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: timeZone || undefined }) : 'Date not set';

export function scheduleIso(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isFinite(+date) ? date.toISOString() : '';
}

export function useLoad(loader, key) {
  const [state, setState] = useState({ loading: true, data: null, error: '', loader: null, key: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setState({ loading: true, data: null, error: '', loader, key });
    loader().then(data => { if (active) setState({ loading: false, data, error: '', loader, key }); })
      .catch(error => { if (active) setState({ loading: false, data: null, error: error.message || 'Unable to load information.', loader, key }); });
    return () => { active = false; };
  }, [loader, key, attempt]);
  return { ...(state.loader === loader && state.key === key ? state : { loading: true, data: null, error: '' }), refresh: () => setAttempt(value => value + 1) };
}

export function Loading({ state }) {
  if (state.loading) return <p role="status">Loading from Gather…</p>;
  if (state.error) return <div role="alert"><p>{state.error}</p><button type="button" onClick={state.refresh}>Retry</button></div>;
  return null;
}

export function useMutation() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function run(operation, message) {
    if (lock.current) return undefined;
    lock.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const result = await operation();
      if (message) setNotice(message);
      return result;
    } catch (failure) {
      setError(failure.status === 0 ? 'The connection was interrupted. Refresh to check whether the change was saved before retrying.' : failure.message || 'The change could not be saved.');
      return undefined;
    } finally { lock.current = false; setBusy(false); }
  }
  return { busy, error, notice, run };
}

export function Feedback({ action }) {
  return <>{action.error && <p role="alert">{action.error}</p>}{action.notice && <p role="status">{action.notice}</p>}{action.busy && <p role="status">Saving to Gather…</p>}</>;
}

export function downloadFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportJson(data, name) {
  downloadFile(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), name);
}
