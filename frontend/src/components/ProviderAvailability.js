import { useEffect, useRef, useState } from 'react';
import { WEEKDAYS, minuteToClock, getProviderCalendar, saveProviderCalendar, saveCalendarException, removeCalendarException } from '../services/providerAvailabilityApi';

const emptyException = { startAt: '', endAt: '', isAvailable: false };

function rowFromWindow(item, index) {
  return { key: index, dayOfWeek: item.dayOfWeek, start: minuteToClock(item.startMinute), end: minuteToClock(item.endMinute) };
}

export default function ProviderAvailability({ kind, listing, runProtectedRequest }) {
  const [schedule, setSchedule] = useState(null);
  const [rows, setRows] = useState([]);
  const [zone, setZone] = useState('Africa/Cairo');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(null);
  const [exception, setException] = useState(emptyException);
  const [removing, setRemoving] = useState(null);
  const [uncertain, setUncertain] = useState(false);
  const lock = useRef(false);
  const active = useRef(true);
  const nextRow = useRef(0);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  useEffect(() => {
    let current = true;
    const controller = new AbortController();
    setSchedule(null); setError(''); setEditing(null); setException(emptyException); setUncertain(false);
    runProtectedRequest(() => getProviderCalendar(kind, listing.id, controller.signal)).then((data) => {
      if (current) {
        setSchedule(data); setZone(data.timeZone); setRows(data.weeklyWindows.map(rowFromWindow)); nextRow.current = data.weeklyWindows.length;
      }
    }).catch((failure) => { if (current) setError(failure?.message || 'Unable to load availability.'); });
    return () => { current = false; controller.abort(); };
  }, [kind, listing.id, attempt, runProtectedRequest]);
  async function perform(action, onSuccess, success, create = false) {
    if (lock.current || uncertain) return;
    lock.current = true; setBusy(true); setError(''); setMessage('');
    try {
      const data = await runProtectedRequest(action);
      if (active.current) { onSuccess(data); setMessage(success); }
    } catch (failure) {
      if (active.current) {
        const unknown = create && (!failure?.status || failure.status >= 500);
        setUncertain(unknown);
        setError(unknown ? 'The exception could not be confirmed. Refresh before trying again.' : failure?.message || 'Unable to update availability.');
      }
    } finally { lock.current = false; if (active.current) setBusy(false); }
  }
  function saveWeekly(event) {
    event.preventDefault();
    perform(() => saveProviderCalendar(kind, listing.id, zone, rows), (data) => {
      setSchedule(data); setZone(data.timeZone); setRows(data.weeklyWindows.map(rowFromWindow)); nextRow.current = data.weeklyWindows.length;
    }, 'Weekly availability saved.');
  }
  function updateRow(key, field, value) { setRows((old) => old.map((row) => row.key === key ? { ...row, [field]: value } : row)); }
  function edit(item) {
    setEditing(item?.id || null); setRemoving(null);
    setException(item ? { startAt: new Date(item.startAt).toISOString().slice(0, 16), endAt: new Date(item.endAt).toISOString().slice(0, 16), isAvailable: item.isAvailable } : emptyException);
  }
  function saveException(event) {
    event.preventDefault();
    perform(() => saveCalendarException(kind, listing.id, exception, schedule.exceptions, editing), (item) => {
      setSchedule((old) => ({ ...old, exceptions: [...old.exceptions.filter((value) => value.id !== item.id), item] })); edit(null);
    }, 'Availability exception saved.', !editing);
  }
  function remove(item) {
    perform(() => removeCalendarException(kind, listing.id, item.id), () => {
      setSchedule((old) => ({ ...old, exceptions: old.exceptions.filter((value) => value.id !== item.id) })); setRemoving(null); if (editing === item.id) edit(null);
    }, 'Availability exception removed.');
  }
  return <section className="provider-workspace-editor">
    <h3>Manage availability</h3>
    <button type="button" disabled={busy} onClick={() => { setMessage(''); setAttempt((old) => old + 1); }}>Refresh availability</button>
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    {!schedule && !error && <p role="status">Loading availability...</p>}
    {schedule && <>
      <form className="provider-workspace-form" onSubmit={saveWeekly} noValidate>
        <h4>Weekly schedule</h4>
        <p>An empty weekly schedule means unrestricted weekly availability, not a closed listing. Date exceptions and existing bookings still apply.</p>
        <label>Schedule time zone<input value={zone} disabled={busy || uncertain} maxLength={100} onChange={(event) => setZone(event.target.value)} /></label>
        {rows.map((row, index) => <fieldset key={row.key} disabled={busy || uncertain}><legend>Window {index + 1}</legend>
          <label>Day<select value={row.dayOfWeek} onChange={(event) => updateRow(row.key, 'dayOfWeek', Number(event.target.value))}>{WEEKDAYS.map((day, dayIndex) => <option key={day} value={dayIndex}>{day}</option>)}</select></label>
          <label>Start time<input type="time" value={row.start} onChange={(event) => updateRow(row.key, 'start', event.target.value)} /></label>
          <label>End time (HH:mm or 24:00)<input value={row.end} maxLength={5} placeholder="18:00" onChange={(event) => updateRow(row.key, 'end', event.target.value)} /></label>
          <button type="button" onClick={() => setRows((old) => old.filter((item) => item.key !== row.key))}>Remove window {index + 1}</button>
        </fieldset>)}
        <div className="provider-workspace-actions"><button type="button" disabled={busy || uncertain || rows.length >= 100} onClick={() => { const key = nextRow.current++; setRows((old) => [...old, { key, dayOfWeek: 0, start: '09:00', end: '18:00' }]); }}>Add weekly window</button><button type="submit" disabled={busy || uncertain} className="provider-workspace-primary">Save weekly schedule</button></div>
      </form>
      <section className="provider-workspace-editor">
        <h4>Date exceptions</h4>
        <p>Open or block a specific date and time. Exception inputs are in UTC to avoid ambiguous daylight-saving times. The server rejects overlapping exceptions and changes that conflict with existing bookings.</p>
        {!schedule.exceptions.length && <p>No date exceptions.</p>}
        <ul className="provider-workspace-list">{[...schedule.exceptions].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt)).map((item) => <li key={item.id}>
          <div><strong>{item.isAvailable ? 'Available' : 'Blocked'}</strong><p>{new Date(item.startAt).toISOString().slice(0, 16).replace('T', ' ')} – {new Date(item.endAt).toISOString().slice(0, 16).replace('T', ' ')} UTC</p></div>
          <div className="provider-workspace-actions"><button type="button" disabled={busy || uncertain} onClick={() => edit(item)}>Edit exception</button><button type="button" disabled={busy || uncertain} onClick={() => setRemoving(item.id)}>Remove exception</button></div>
          {removing === item.id && <div className="provider-workspace-confirm"><p>Remove this date exception?</p><button type="button" disabled={busy || uncertain} onClick={() => remove(item)}>Confirm removal</button> <button type="button" disabled={busy} onClick={() => setRemoving(null)}>Cancel removal</button></div>}
        </li>)}</ul>
        <form className="provider-workspace-form" onSubmit={saveException} noValidate>
          <h4>{editing ? 'Edit date exception' : 'Add date exception'}</h4>
          <label>Start (UTC)<input type="datetime-local" value={exception.startAt} disabled={busy || uncertain} onChange={(event) => setException((old) => ({ ...old, startAt: event.target.value }))} /></label>
          <label>End (UTC)<input type="datetime-local" value={exception.endAt} disabled={busy || uncertain} onChange={(event) => setException((old) => ({ ...old, endAt: event.target.value }))} /></label>
          <label>Exception type<select value={String(exception.isAvailable)} disabled={busy || uncertain} onChange={(event) => setException((old) => ({ ...old, isAvailable: event.target.value === 'true' }))}><option value="false">Blocked</option><option value="true">Available</option></select></label>
          <div className="provider-workspace-actions"><button type="submit" className="provider-workspace-primary" disabled={busy || uncertain}>{editing ? 'Save exception' : 'Add exception'}</button>{editing && <button type="button" disabled={busy} onClick={() => edit(null)}>Cancel exception edit</button>}</div>
        </form>
      </section>
    </>}
  </section>;
}
