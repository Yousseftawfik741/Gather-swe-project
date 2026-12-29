import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams, useLocation } from 'react-router-dom';
import QRCode from 'qrcode';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { availableEventTypes } from '../services/servicePlanningApi';
import { getVenues } from '../services/venueService';
import { getMarketplaceServices } from '../services/serviceMarketplaceApi';
import {
  requestData, eventPath, listWorkspaceEvents, findWorkspaceEvent, toEventFields,
  saveWorkspaceEvent, completeWorkspaceDraft, listGuests, addSelection, fetchReview, submitSelections
} from '../services/eventWorkspaceApi';
import './IntegratedEvents.css';

const steps = ['Event details', 'Venue', 'Services', 'Budget', 'Guests', 'Review'];
const money = (value, currency = 'EGP') => value == null ? 'Not set' : `${currency} ${Number(value).toLocaleString('en-EG', { maximumFractionDigits: 2 })}`;
const dateLabel = (value, timeZone) => value ? new Date(value).toLocaleString('en-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: timeZone || undefined }) : 'Date not set';

function Layout({ title, subtitle, action, children }) {
  return <><Navbar /><main className="gather-integrated"><div className="gather-integrated-inner">
    <header className="gather-integrated-header"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action}</header>
    {children}
  </div></main><Footer /></>;
}

function useLoad(loader, key) {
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

function Loading({ state }) {
  if (state.loading) return <p role="status">Loading from Gather…</p>;
  if (state.error) return <div role="alert"><p>{state.error}</p><button type="button" onClick={state.refresh}>Retry</button></div>;
  return null;
}

function useMutation() {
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

function Feedback({ action }) {
  return <>{action.error && <p role="alert">{action.error}</p>}{action.notice && <p role="status">{action.notice}</p>}{action.busy && <p role="status">Saving to Gather…</p>}</>;
}

export function IntegratedMyEvents() {
  const state = useLoad(listWorkspaceEvents, 'collection');
  const [filter, setFilter] = useState('');
  return <Layout title="My Events" subtitle="Your drafts and events, saved to your Gather account." action={<Link className="gi-button gi-primary" to="/event-builder?mode=new">Create event</Link>}>
    <div className="gather-integrated-panel"><label>Search events<input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Search by name" /></label>
      <div className="gather-integrated-actions"><button type="button" onClick={state.refresh}>Refresh</button></div>
    </div>
    <Loading state={state} />
    {state.data && <div className="gather-integrated-grid">{state.data.filter(item => (item.title || 'Untitled Event').toLowerCase().includes(filter.toLowerCase())).map(item =>
      <article className="gather-integrated-panel" key={item.id}>
        <p className="gi-note">{item.kind === 'draft' ? 'Saved draft' : item.status}</p><h2>{item.title || 'Untitled Event'}</h2>
        <p>{availableEventTypes[item.type] || 'Event type not selected'} · {dateLabel(item.startDate, item.timeZone)}</p>
        <div className="gather-integrated-actions"><Link className="gi-button gi-primary" to={item.kind === 'draft' ? `/event-builder?eventId=${item.id}` : `/my-events/${item.id}/dashboard`}>{item.kind === 'draft' ? 'Continue planning' : 'Open event'}</Link></div>
      </article>)}
      {!state.data.length && <p>No events yet. Create an event to get started.</p>}
    </div>}
  </Layout>;
}

function Fields({ fields, setFields, venueOnly = false }) {
  const field = (name, label, type = 'text') => <label>{label}<input type={type} value={fields[name]} onChange={e => setFields(old => ({ ...old, [name]: e.target.value }))} /></label>;
  return <div className="gather-integrated-grid">
    {venueOnly ? <>{field('externalVenueName', 'External venue name')}{field('externalVenueAddress', 'External venue address')}{field('externalVenueCity', 'External venue city')}</> :
      <>{field('title', 'Event name')}<label>Event type<select value={fields.type} onChange={e => setFields(old => ({ ...old, type: e.target.value }))}><option value="">Select event type</option>{Object.entries(availableEventTypes).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
        {field('startDate', 'Start date and time', 'datetime-local')}{field('endDate', 'End date and time (optional)', 'datetime-local')}
        {field('city', 'City')}{field('address', 'Address')}{field('guestCount', 'Expected guest count', 'number')}
        <label>Description<textarea rows={3} value={fields.description} onChange={e => setFields(old => ({ ...old, description: e.target.value }))} /></label></>}
  </div>;
}

function selectionLabel(item) { return item.venuePackage?.name || item.venue?.name || item.servicePackage?.name || 'Marketplace selection'; }

function scheduleIso(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isFinite(+date) ? date.toISOString() : '';
}

function SelectionSchedule({ item, eventStartDate, disabled, onSave }) {
  const isVenue = Boolean(item.venueId || item.venuePackageId);
  const [serviceSchedule, setServiceSchedule] = useState(() =>
    toEventFields({ startDate: item.scheduledAt || eventStartDate }).startDate);
  const scheduledAt = isVenue ? scheduleIso(eventStartDate) : scheduleIso(serviceSchedule);
  const changed = Boolean(scheduledAt && scheduledAt !== scheduleIso(item.scheduledAt));
  return <div>
    <p>{item.scheduledAt ? 'Scheduled: ' + dateLabel(item.scheduledAt) : 'Schedule not set'}</p>
    {isVenue ? <>
      {changed && <button type="button" disabled={disabled} onClick={() => onSave(scheduledAt)}>Use event start time</button>}
      {!scheduledAt && <p>Set the event start date first.</p>}
    </> : <>
      <label>Service date and time<input type="datetime-local" value={serviceSchedule} onChange={e => setServiceSchedule(e.target.value)} /></label>
      <button type="button" disabled={disabled || !changed} onClick={() => onSave(scheduledAt)}>Save schedule</button>
    </>}
  </div>;
}

function SelectionList({ path, kind, reloadKey = 0, type, eventStartDate, onChange }) {
  const loader = useCallback(() => requestData(`${path}/selections`), [path]);
  const state = useLoad(loader, reloadKey);
  const action = useMutation();
  const items = state.data?.filter(item => !type || (type === 'venue' ? item.venueId || item.venuePackageId : item.servicePackageId)) || [];
  async function remove(item) {
    const result = await action.run(() => requestData(`${path}/selections/${item.id}`, { method: 'DELETE' }), 'Selection removed.');
    if (result) { state.refresh(); onChange?.(); }
  }
  async function saveSchedule(item, scheduledAt) {
    const result = await action.run(() => requestData(`${path}/selections/${item.id}`, {
      method: 'PATCH', body: { scheduledAt }
    }), 'Selection schedule saved.');
    if (result) { state.refresh(); onChange?.(); }
  }
  return <><Loading state={state} /><Feedback action={action} />
    {state.data && <ul className="gather-integrated-list">{items.map(item => <li key={item.id}><div><strong>{selectionLabel(item)}</strong><p>{money(item.estimatedPrice, item.currency)} · {item.status}</p>
      {!item.bookingId && item.status === 'SELECTED' && !item.supersededAt &&
        <SelectionSchedule item={item} eventStartDate={eventStartDate} disabled={action.busy} onSave={scheduledAt => saveSchedule(item, scheduledAt)} />}</div>
      {item.bookingId ? <Link to={`/bookings/${item.bookingId}`}>View booking</Link> :
        item.status === 'SELECTED' && !item.supersededAt && <button disabled={action.busy} onClick={() => remove(item)}>Remove</button>}</li>)}
      {items.length === 0 && <li>No {type === 'venue' ? 'venue' : type === 'service' ? 'service' : 'marketplace'} selections yet.</li>}</ul>}
  </>;
}

function MarketplacePicker({ path, kind, type, eventType, eventStartDate, onPreviewSelection }) {
  const [selected, setSelected] = useState('');
  const [selectedPackage, setSelectedPackage] = useState('');
  const [serviceSchedule, setServiceSchedule] = useState(() => toEventFields({ startDate: eventStartDate }).startDate);
  const scheduledAt = type === 'venue' ? scheduleIso(eventStartDate) : scheduleIso(serviceSchedule);
  const loadPackages = useCallback(() => type === 'venue' && selected ? requestData(`/venues/${selected}/packages`) : Promise.resolve([]), [type, selected]);
  const packageState = useLoad(loadPackages, selected);
  const [reload, setReload] = useState(0);
  const loader = useCallback(async () => {
    if (type === 'service') {
      const services = await getMarketplaceServices();
      return services.filter(service => !eventType || service.supportedEventTypes.includes(eventType)).flatMap(service => service.packages.map(pack =>
        ({ id: pack.id, resource: 'servicePackageId', name: `${service.name} — ${pack.name}`, price: pack.price, currency: pack.currency })));
    }
    const records = [];
    let page = 1;
    while (page <= 100) {
      const response = await getVenues({ page, limit: 50, ...(eventType ? { supportedEventType: eventType } : {}) });
      if (!Array.isArray(response?.venues)) throw new Error('Invalid venue data.');
      records.push(...response.venues);
      if (page >= (response.pagination?.totalPages || 1)) break;
      page++;
    }
    return records.map(venue => ({ id: venue.id, resource: 'venueId', name: `${venue.name} — ${venue.city}`, price: venue.price, currency: venue.currency }));
  }, [type, eventType]);
  const state = useLoad(loader, type);
  const action = useMutation();
  async function add() {
    const option = state.data?.find(item => item.id === selected);
    if (!option) return;
    if (onPreviewSelection) {
      const pack = type === 'venue' && selectedPackage ? packageState.data?.find(item => item.id === selectedPackage) : null;
      if (selectedPackage && !pack) return;
      onPreviewSelection(pack ? { ...option, id: pack.id, name: option.name + ' — ' + pack.name, price: pack.price, currency: pack.currency } : option);
      setSelected('');
      setSelectedPackage('');
      return;
    }
    if (!scheduledAt) return;
    const resource = selectedPackage && type === 'venue' ? { venuePackageId: selectedPackage } : { [option.resource]: option.id };
    const result = await action.run(() => addSelection(path, { ...resource, scheduledAt }), 'Selection saved.');
    if (result) { setSelected(''); setSelectedPackage(''); setReload(old => old + 1); }
  }
  return <><h2>{type === 'venue' ? 'Choose a marketplace venue' : 'Choose service packages'}</h2>
    <Loading state={state} />
    {state.data && <><label>{type === 'venue' ? 'Available venues' : 'Available service packages'}<select value={selected} onChange={e => { setSelected(e.target.value); setSelectedPackage(''); }}><option value="">Select a listing</option>{state.data.map(item => <option key={item.id} value={item.id}>{item.name} ({money(item.price, item.currency)})</option>)}</select></label>
      {type === 'venue' && selected && <><Loading state={packageState} />{Array.isArray(packageState.data) && <label>Venue package (optional)<select value={selectedPackage} onChange={e => setSelectedPackage(e.target.value)}><option value=''>Venue only</option>{packageState.data.map(pack => <option key={pack.id} value={pack.id}>{pack.name} ({money(pack.price, pack.currency)})</option>)}</select></label>}</>}
      {!onPreviewSelection && (type === 'venue' ? <p>{scheduledAt ? 'Venue scheduled for event start: ' + dateLabel(scheduledAt) : 'Set the event start date before adding a venue.'}</p> : <label>Service date and time<input type="datetime-local" value={serviceSchedule} onChange={e => setServiceSchedule(e.target.value)} /></label>)}
      {!state.data.length && <p>No matching live listings are available.</p>}<div className="gather-integrated-actions"><button className="gi-primary" disabled={!selected || action.busy || (!onPreviewSelection && !scheduledAt)} onClick={add}>{onPreviewSelection ? 'Add to preview' : 'Add selection'}</button></div></>}
    <Feedback action={action} />
    {!onPreviewSelection && <SelectionList path={path} kind={kind} type={type} reloadKey={reload} eventStartDate={eventStartDate} />}
  </>;
}

function BudgetPanel({ path, record }) {
  const loader = useCallback(async () => Promise.all([requestData(`${path}/budget`), requestData(`${path}/expenses`)]), [path]);
  const state = useLoad(loader, path);
  const action = useMutation();
  const [budget, setBudget] = useState('');
  const [expense, setExpense] = useState({ category: '', description: '', amount: '' });
  const [editing, setEditing] = useState('');
  const [voidId, setVoidId] = useState('');
  const [reason, setReason] = useState('');
  useEffect(() => { if (state.data) setBudget(state.data[0].plannedBudget ?? ''); }, [state.data]);
  async function saveBudget(e) {
    e.preventDefault();
    const saved = await action.run(() => requestData(`${path}/budget`, { method: 'PATCH', body: { plannedBudget: budget || null } }), 'Budget saved.');
    if (saved) state.refresh();
  }
  async function saveExpense(e) {
    e.preventDefault();
    const saved = await action.run(() => requestData(`${path}/expenses${editing ? `/${editing}` : ''}`, { method: editing ? 'PATCH' : 'POST', body: expense }), 'Expense saved.');
    if (saved) { setExpense({ category: '', description: '', amount: '' }); setEditing(''); state.refresh(); }
  }
  async function voidExpense(e) {
    e.preventDefault();
    const saved = await action.run(() => requestData(`${path}/expenses/${voidId}/void`, { method: 'POST', body: { reason } }), 'Expense voided.');
    if (saved) { setVoidId(''); setReason(''); state.refresh(); }
  }
  return <section className="gather-integrated-panel"><h2>Budget and expenses</h2><Loading state={state} /><Feedback action={action} />
    {state.data && <><div className="gather-integrated-grid"><p>Planned budget: <strong>{money(state.data[0].plannedBudget, record.currency)}</strong></p><p>Recorded costs: <strong>{money(state.data[0].actualRecordedCost, record.currency)}</strong></p><p>Committed booking costs: <strong>{money(state.data[0].committedBookingCost, record.currency)}</strong></p></div>
      <form onSubmit={saveBudget}><label>Planned budget ({record.currency})<input type="number" min="0" step="0.01" value={budget} onChange={e => setBudget(e.target.value)} /></label><div className="gather-integrated-actions"><button disabled={action.busy}>Save budget</button></div></form>
      <h2>Manual expenses</h2><form onSubmit={saveExpense}><div className="gather-integrated-grid">{Object.entries(expense).map(([key, value]) => <label key={key}>{key[0].toUpperCase() + key.slice(1)}<input required value={value} onChange={e => setExpense(old => ({ ...old, [key]: e.target.value }))} {...(key === 'amount' ? { type:'number', min:'0.01', step:'0.01' } : {})} /></label>)}</div><div className="gather-integrated-actions"><button className="gi-primary" disabled={action.busy}>{editing ? 'Update expense' : 'Add expense'}</button>{editing && <button type="button" onClick={() => { setEditing(''); setExpense({ category:'', description:'', amount:'' }); }}>Cancel edit</button>}</div></form>
      <ul className="gather-integrated-list">{state.data[1].map(item => <li key={item.id}><span>{item.description} · {item.category} · {money(item.amount, item.currency)} · {item.status}</span>{item.status === 'ACTIVE' && <div className="gather-integrated-actions"><button disabled={action.busy} onClick={() => { setEditing(item.id); setExpense({ category: item.category, description: item.description, amount: item.amount }); }}>Edit</button><button disabled={action.busy} onClick={() => setVoidId(item.id)}>Void</button></div>}</li>)}</ul>
      {voidId && <form onSubmit={voidExpense}><label>Reason for voiding expense<input required value={reason} onChange={e => setReason(e.target.value)} /></label><div className="gather-integrated-actions"><button disabled={action.busy}>Confirm void</button><button type="button" onClick={() => setVoidId('')}>Cancel</button></div></form>}
    </>}
  </section>;
}

function GuestPanel({ path, kind }) {
  const loader = useCallback(async () => Promise.all([listGuests(path), requestData(`${path}/guest-groups`)]), [path]);
  const state = useLoad(loader, path);
  const action = useMutation();
  const [form, setForm] = useState({ name: '', email: '', phone: '', groupId: '' });
  const [editing, setEditing] = useState('');
  const [group, setGroup] = useState('');
  const [credential, setCredential] = useState(null);
  const [token, setToken] = useState('');
  const [image, setImage] = useState('');
  useEffect(() => {
    let active = true;
    setImage('');
    if (credential) QRCode.toDataURL(credential.value, { width: 220, margin: 2 }).then(value => { if (active) setImage(value); }).catch(() => {});
    return () => { active = false; };
  }, [credential]);
  async function saveGuest(e) {
    e.preventDefault();
    const saved = await action.run(() => requestData(`${path}/guests${editing ? `/${editing}` : ''}`, { method: editing ? 'PATCH' : 'POST', body: { name: form.name, email: form.email || null, phone: form.phone || null, groupId: form.groupId || null } }), 'Guest saved.');
    if (saved) { setEditing(''); setForm({ name: '', email: '', phone: '', groupId: '' }); state.refresh(); }
  }
  async function createGroup(e) {
    e.preventDefault();
    const saved = await action.run(() => requestData(`${path}/guest-groups`, { method: 'POST', body: { name: group } }), 'Group created.');
    if (saved) { setGroup(''); state.refresh(); }
  }
  async function issue(guest, qr) {
    setCredential(null);
    const issued = await action.run(() => requestData(`${path}/guests/${guest.id}/${qr ? 'qr' : 'invitations'}`, { method: 'POST', body: {} }), qr ? 'Attendance pass issued.' : 'Invitation issued.');
    if (issued?.token) {
      setCredential({ guest: guest.name, value: qr ? issued.token : `${window.location.origin}/invitation#${issued.token}`, qr });
      state.refresh();
    }
  }
  async function checkIn(e) {
    e.preventDefault();
    const saved = await action.run(() => requestData(`${path}/check-ins`, { method: 'POST', body: { token: token.trim() } }), 'Guest checked in.');
    if (saved) { setToken(''); state.refresh(); }
  }
  return <section className="gather-integrated-panel"><h2>Guests</h2><Loading state={state} /><Feedback action={action} />
    {state.data && <>
      <form onSubmit={createGroup}><label>New guest group<input required maxLength={100} value={group} onChange={e => setGroup(e.target.value)} /></label><div className="gather-integrated-actions"><button disabled={action.busy}>Add group</button></div></form>
      <form onSubmit={saveGuest}><div className="gather-integrated-grid">
        <label>Guest name<input required maxLength={200} value={form.name} onChange={e => setForm(old => ({ ...old, name: e.target.value }))} /></label>
        <label>Email (optional)<input type="email" value={form.email} onChange={e => setForm(old => ({ ...old, email: e.target.value }))} /></label>
        <label>Phone (optional)<input type="tel" value={form.phone} onChange={e => setForm(old => ({ ...old, phone: e.target.value }))} /></label>
        <label>Group<select value={form.groupId} onChange={e => setForm(old => ({ ...old, groupId: e.target.value }))}><option value="">No group</option>{state.data[1].map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      </div><div className="gather-integrated-actions"><button className="gi-primary" disabled={action.busy}>{editing ? 'Update guest' : 'Add guest'}</button>{editing && <button type="button" onClick={() => { setEditing(''); setForm({ name:'', email:'', phone:'', groupId:'' }); }}>Cancel edit</button>}</div></form>
      <ul className="gather-integrated-list">{state.data[0].map(guest => <li key={guest.id}><div><strong>{guest.name}</strong><p>{guest.group?.name || 'No group'} · RSVP: {guest.rsvpStatus} {guest.checkIn && '· Checked in'}</p></div>
        <div className="gather-integrated-actions"><button disabled={action.busy} onClick={() => { setEditing(guest.id); setForm({ name:guest.name, email:guest.email || '', phone:guest.phone || '', groupId:guest.groupId || '' }); }}>Edit</button>
        <button disabled={action.busy} onClick={async () => { if (!window.confirm(`Archive ${guest.name}?`)) return; if (await action.run(() => requestData(`${path}/guests/${guest.id}`, { method: 'DELETE' }), 'Guest archived.')) state.refresh(); }}>Archive</button>
        {kind === 'event' && !guest.checkIn && <><button disabled={action.busy} onClick={() => issue(guest, false)}>Issue invitation</button>{guest.rsvpStatus === 'ACCEPTED' && <button disabled={action.busy} onClick={() => issue(guest, true)}>Issue QR pass</button>}</>}</div></li>)}</ul>
      {kind === 'draft' && <p className="gi-note">Invitations and attendance become available after completing the event.</p>}
      {credential && <div className="gather-integrated-panel"><h3>{credential.guest}: {credential.qr ? 'attendance pass' : 'RSVP invitation'}</h3><p>Share only with this guest. This credential will not be shown again after leaving this page.</p>{image && <img className="gi-qr" src={image} alt={credential.qr ? 'Guest attendance QR code' : 'Guest RSVP QR code'} />}<p className="gi-secret">{credential.value}</p><button onClick={() => setCredential(null)}>Hide credential</button></div>}
      {kind === 'event' && <form onSubmit={checkIn}><label>Attendance token (from guest QR pass)<input required value={token} onChange={e => setToken(e.target.value)} autoComplete="off" /></label><div className="gather-integrated-actions"><button disabled={action.busy}>Check in guest</button></div></form>}
    </>}
  </section>;
}

function ChecklistPanel({ path }) {
  const loader = useCallback(() => requestData(`${path}/checklist`), [path]);
  const state = useLoad(loader, path);
  const action = useMutation();
  const [title, setTitle] = useState('');
  async function add(e) {
    e.preventDefault();
    if (await action.run(() => requestData(`${path}/checklist`, { method: 'POST', body: { title } }), 'Task added.')) { setTitle(''); state.refresh(); }
  }
  return <section className="gather-integrated-panel"><h2>Planning checklist</h2><Loading state={state} /><Feedback action={action} />
    {state.data && <><form onSubmit={add}><label>New task<input required value={title} maxLength={200} onChange={e => setTitle(e.target.value)} /></label><div className="gather-integrated-actions"><button disabled={action.busy}>Add task</button>{!state.data.length && <button type="button" disabled={action.busy} onClick={async () => { if (await action.run(() => requestData(`${path}/checklist/initialize`, { method: 'POST', body: {} }), 'Checklist created.')) state.refresh(); }}>Create standard checklist</button>}</div></form>
      <ul className="gather-integrated-list">{state.data.map(task => <li key={task.id}><label><span><input type="checkbox" disabled={action.busy} checked={Boolean(task.completedAt)} onChange={async e => { if (await action.run(() => requestData(`${path}/checklist/${task.id}`, { method:'PATCH', body:{ completed:e.target.checked } }), 'Task updated.')) state.refresh(); }} /> {task.title}</span></label><button disabled={action.busy} onClick={async () => { if (await action.run(() => requestData(`${path}/checklist/${task.id}`, { method:'DELETE' }), 'Task archived.')) state.refresh(); }}>Archive</button></li>)}</ul>
    </>}
  </section>;
}

function ReviewPanel({ path, kind, eventStartDate }) {
  const loader = useCallback(() => fetchReview(path), [path]);
  const state = useLoad(loader, path);
  const action = useMutation();
  return <section className="gather-integrated-panel"><h2>Marketplace review</h2><Loading state={state} /><Feedback action={action} />
    {state.data && <><p>Current estimated total: <strong>{money(state.data.currentTotal, state.data.currency)}</strong></p>
      {state.data.hasPriceChanges && <p role="alert">Prices have changed since selection. Review current pricing before submitting.</p>}
      <ul>{state.data.warnings?.map((warning, i) => <li key={i}>{warning}</li>)}</ul>
      {kind === 'event' && <button className="gi-primary" disabled={action.busy || !state.data.canSubmit || !state.data.selectionIds?.length} onClick={async () => {
        if (!window.confirm('Send these booking requests to the selected providers?')) return;
        const result = await action.run(() => submitSelections(path, state.data), 'Booking requests submitted. View your bookings for status.');
        if (result) state.refresh();
      }}>Submit booking requests</button>}
      {kind === 'draft' && <p>Complete your event first. Booking requests are separate and require your confirmation.</p>}
      <div className="gather-integrated-actions"><button onClick={state.refresh}>Refresh quote</button>{kind === 'event' && <Link to="/bookings">My bookings</Link>}</div>
      <SelectionList path={path} kind={kind} eventStartDate={eventStartDate} onChange={state.refresh} />
    </>}
  </section>;
}

function BuilderWorkspace({ initial, initialType, initialStep = 0 }) {
  const navigate = useNavigate();
  const [record, setRecord] = useState(initial);
  const [fields, setFields] = useState(() => ({ ...toEventFields(initial || {}), ...(!initial && initialType ? { type: initialType } : {}) }));
  const [step, setStep] = useState(initialStep);
  const action = useMutation();
  const path = record?.id ? eventPath(record.kind, record.id) : null;
  async function save(next, complete = false) {
    const saved = await action.run(async () => {
      const updated = await saveWorkspaceEvent(record, fields, complete || next !== undefined);
      setRecord(updated);
      if (complete && updated.kind === 'draft') return completeWorkspaceDraft(updated);
      return updated;
    }, complete ? 'Event completed.' : 'Progress saved to your account.');
    if (!saved) return;
    setRecord(saved);
    if (complete) { navigate(`/my-events/${saved.id}/dashboard`); return; }
    if (!initial?.id && !record?.id) {
      navigate(`/event-builder?eventId=${saved.id}&step=${next ?? step}`, { replace: true });
      return;
    }
    if (next !== undefined) setStep(next);
  }
  return <Layout title={record?.kind === 'event' ? 'Edit event' : 'Plan your event'} subtitle="Save to your account and continue on any device." action={<Link className="gi-button" to="/my-events">My Events</Link>}>
    <nav className="gather-integrated-steps" aria-label="Event planning steps">{steps.map((label, i) => <button type="button" key={label} aria-current={step === i ? 'step' : undefined} disabled={action.busy || (i !== 0 && !path)} onClick={() => save(i)}>{i + 1}. {label}</button>)}</nav>
    <Feedback action={action} />
    {step === 0 && <section className="gather-integrated-panel"><h2>Event details</h2><Fields fields={fields} setFields={setFields} /><p className="gi-note">Dates are entered in your device time zone.</p></section>}
    {step === 1 && path && <section className="gather-integrated-panel"><MarketplacePicker path={path} kind={record.kind} type="venue" eventType={fields.type} eventStartDate={record.startDate} /><h2>External venue (optional)</h2><Fields fields={fields} setFields={setFields} venueOnly /></section>}
    {step === 2 && path && <section className="gather-integrated-panel"><MarketplacePicker path={path} kind={record.kind} type="service" eventType={fields.type} eventStartDate={record.startDate} /></section>}
    {step === 3 && (record?.kind === 'event' ? <BudgetPanel path={path} record={record} /> : <section className="gather-integrated-panel"><h2>Planning budget</h2><label>Planned budget (EGP)<input type="number" min="0" step="0.01" value={fields.plannedBudget} onChange={e => setFields(old => ({ ...old, plannedBudget:e.target.value }))} /></label><p>Record expenses after completing the draft.</p></section>)}
    {step === 4 && path && <GuestPanel path={path} kind={record.kind} />}
    {step === 5 && path && <><section className="gather-integrated-panel"><h2>{fields.title || 'Untitled event'}</h2><p>{availableEventTypes[fields.type]} · {fields.startDate.replace('T',' ')}</p><p>{fields.city}</p><p>Expected guests: {fields.guestCount || 'Not set'}</p></section><ReviewPanel path={path} kind={record.kind} eventStartDate={record.startDate} /></>}
    <div className="gather-integrated-actions">
      {step > 0 && <button disabled={action.busy} onClick={() => save(step - 1)}>Previous</button>}
      <button disabled={action.busy} onClick={() => save()}>Save {record?.kind === 'event' ? 'event' : 'draft'}</button>
      {step < 5 ? <button className="gi-primary" disabled={action.busy} onClick={() => save(step + 1)}>Continue</button> : <button className="gi-primary" disabled={action.busy} onClick={() => save(undefined, true)}>{record?.kind === 'event' ? 'Save and open event' : 'Complete event'}</button>}
    </div>
  </Layout>;
}

function PlanningPreview({ initialType }) {
  const [fields, setFields] = useState(() => ({ ...toEventFields(), type: initialType }));
  const [step, setStep] = useState(0);
  const [venue, setVenue] = useState(null);
  const [services, setServices] = useState([]);
  const [guests, setGuests] = useState([]);
  const [guestName, setGuestName] = useState('');

  function updateFields(update) {
    setFields(previous => update(previous));
  }

  function pickService(item) {
    setServices(previous => previous.some(row => row.id === item.id) ? previous : [...previous, item]);
  }

  return <Layout title="Planning preview" subtitle="Explore the customer planning experience. Selections are temporary and are never saved or booked.">
    <nav className="gather-integrated-steps" aria-label="Event planning steps">
      {steps.map((label, index) => <button type="button" key={label} aria-current={step === index ? 'step' : undefined} onClick={() => setStep(index)}>{index + 1}. {label}</button>)}
    </nav>
    {step === 0 && <section className="gather-integrated-panel"><h2>Event details</h2><Fields fields={fields} setFields={updateFields} /></section>}
    {step === 1 && <section className="gather-integrated-panel"><MarketplacePicker type="venue" eventType={fields.type} onPreviewSelection={setVenue} />{venue && <p>Selected: {venue.name}</p>}<h2>External venue (optional)</h2><Fields fields={fields} setFields={updateFields} venueOnly /></section>}
    {step === 2 && <section className="gather-integrated-panel"><MarketplacePicker type="service" eventType={fields.type} onPreviewSelection={pickService} />{services.map(item => <div key={item.id}><p>{item.name} — {money(item.price, item.currency)}</p><button type="button" onClick={() => setServices(previous => previous.filter(row => row.id !== item.id))}>Remove {item.name}</button></div>)}</section>}
    {step === 3 && <section className="gather-integrated-panel"><h2>Planning budget</h2><label>Planned budget (EGP)<input type="number" min="0" step="0.01" value={fields.plannedBudget} onChange={e => setFields(previous => ({ ...previous, plannedBudget: e.target.value }))} /></label><p>Preview total: {money([venue, ...services].filter(Boolean).reduce((total, item) => total + Number(item.price || 0), 0))}</p></section>}
    {step === 4 && <section className="gather-integrated-panel"><h2>Guest preview</h2><p>Use sample guest names only.</p><form onSubmit={e => { e.preventDefault(); if (guestName.trim()) { setGuests(previous => [...previous, guestName.trim()]); setGuestName(''); } }}><label>Sample guest name<input value={guestName} onChange={e => setGuestName(e.target.value)} /></label><button type="submit">Add sample guest</button></form><ul>{guests.map((name, index) => <li key={index}>{name}<button type="button" onClick={() => setGuests(previous => previous.filter((_, i) => i !== index))}>Remove guest {index + 1}</button></li>)}</ul></section>}
    {step === 5 && <section className="gather-integrated-panel"><h2>{fields.title || 'Untitled event'}</h2><p>{availableEventTypes[fields.type] || 'Event type not selected'}</p><p>{fields.city || 'City not specified'}</p><p>Venue: {venue?.name || fields.externalVenueName || 'Not selected'}</p><p>Service packages: {services.length}</p><p>Planned budget: {fields.plannedBudget ? money(fields.plannedBudget) : 'Not set'}</p><p>Sample guests: {guests.length}</p><p>Sign in as a customer to save an event or create a booking.</p></section>}
    <div className="gather-integrated-actions">
      {step > 0 && <button type="button" onClick={() => setStep(previous => previous - 1)}>Previous</button>}
      {step < steps.length - 1 ? <button type="button" className="gi-primary" onClick={() => setStep(previous => previous + 1)}>Continue</button> : <Link className="gi-button gi-primary" to="/">Finish preview</Link>}
    </div>
  </Layout>;
}

export function IntegratedEventBuilder() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const location = useLocation();
  const occasionMap = { wedding:'WEDDING', birthday:'BIRTHDAY', engagement:'ENGAGEMENT', corporate:'BUSINESS', conference:'CONFERENCE', graduation:'GRADUATION', anniversary:'OTHER', 'private-party':'OTHER', other:'OTHER' };
  const initialType = params.get('type') || occasionMap[location.state?.occasion] || '';
  if (user?.role === 'CUSTOMER') return <CustomerEventBuilder />;
  if (!['ADMIN', 'PROVIDER'].includes(user?.role)) return <Layout title="Access denied" />;
  if (params.has('eventId')) return <Layout title="Planning preview"><p role="alert">Existing customer events cannot be opened in preview mode.</p><Link className="gi-button" to="/event-builder">Start a new preview</Link></Layout>;
  return <PlanningPreview key={user.id + ':' + initialType} initialType={Object.hasOwn(availableEventTypes, initialType) ? initialType : ''} />;
}

function CustomerEventBuilder() {
  const [params] = useSearchParams();
  const id = params.get('eventId');
  const location = useLocation();
  const occasionMap = { wedding:'WEDDING', birthday:'BIRTHDAY', engagement:'ENGAGEMENT', corporate:'BUSINESS', conference:'CONFERENCE', graduation:'GRADUATION', anniversary:'OTHER', 'private-party':'OTHER', other:'OTHER' };
  const initialType = params.get('type') || occasionMap[location.state?.occasion] || '';
  const initialStep = Math.max(0, Math.min(5, Number(params.get('step')) || 0));
  const loader = useCallback(() => id ? findWorkspaceEvent(id) : Promise.resolve(null), [id]);
  const state = useLoad(loader, id);
  if (state.loading || state.error) return <Layout title="Event planner"><Loading state={state} /></Layout>;
  return <BuilderWorkspace key={id || 'new'} initial={state.data} initialType={initialType} initialStep={id ? initialStep : 0} />;
}

function exportJson(data, name) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function EventSummary({ record, section }) {
  const path = eventPath(record.kind, record.id);
  const base = `/my-events/${record.id}`;
  const action = useMutation();
  return <Layout title={record.title || 'Untitled event'} subtitle={`${record.kind === 'draft' ? 'Draft' : record.status} · ${dateLabel(record.startDate, record.timeZone)}`} action={<Link className="gi-button" to="/my-events">My Events</Link>}>
    <nav className="gather-integrated-steps" aria-label="Event management">
      <Link className="gi-button" to={`${base}/dashboard`}>Overview</Link><Link className="gi-button" to={`${base}/guests`}>Guests</Link>{record.kind === 'event' && <><Link className="gi-button" to={`${base}/budget`}>Budget</Link><Link className="gi-button" to={`${base}/seating`}>Seating</Link></>}
      <Link className="gi-button" to={`/event-builder?eventId=${record.id}`}>Edit event</Link>
    </nav>
    <Feedback action={action} />
    {section === 'dashboard' && <><section className="gather-integrated-panel"><h2>Event details</h2><p>{availableEventTypes[record.type]} · {record.city || 'City not specified'}</p><p>{record.description}</p><p>{record.externalVenueName && `External venue: ${record.externalVenueName}`}</p><p>Expected guests: {record.guestCount ?? 'Not set'}</p>{record.kind === 'event' && <button disabled={action.busy} onClick={async () => { const data = await action.run(() => requestData(`${path}/export`)); if (data) exportJson(data, `event-${record.id}.json`); }}>Export event summary</button>}</section><ChecklistPanel path={path} /><ReviewPanel path={path} kind={record.kind} eventStartDate={record.startDate} /></>}
    {section === 'guests' && <GuestPanel path={path} kind={record.kind} />}
    {section === 'budget' && (record.kind === 'event' ? <BudgetPanel path={path} record={record} /> : <p>Complete your draft before recording expenses.</p>)}
    {section === 'seating' && <SeatingPanel path={path} kind={record.kind} />}
  </Layout>;
}

export function IntegratedEventDashboard({ section = 'dashboard' }) {
  const { eventId } = useParams();
  const loader = useCallback(() => findWorkspaceEvent(eventId), [eventId]);
  const state = useLoad(loader, eventId);
  if (state.loading || state.error) return <Layout title="My event"><Loading state={state} /></Layout>;
  return <EventSummary key={state.data.id} record={state.data} section={section} />;
}

function SeatingPanel({ path, kind }) {
  const loader = useCallback(async () => Promise.all([listGuests(path), requestData(`${path}/seating`)]), [path]);
  const state = useLoad(loader, path);
  const action = useMutation();
  const [tables, setTables] = useState([]);
  const [name, setName] = useState('');
  useEffect(() => { if (state.data) setTables(state.data[1].tables); }, [state.data]);
  if (kind !== 'event') return <p>Complete the draft before arranging seating.</p>;
  function assign(guestId, index) {
    setTables(old => old.map((table, i) => ({ ...table, guestIds: [...table.guestIds.filter(id => id !== guestId), ...(i === index ? [guestId] : [])] })));
  }
  return <section className="gather-integrated-panel"><h2>Seating plan</h2><Loading state={state} /><Feedback action={action} />
    {state.data && <><form onSubmit={e => { e.preventDefault(); if (name.trim()) { setTables(old => [...old, { name:name.trim(), capacity:8, guestIds:[] }]); setName(''); } }}><label>Table name<input required value={name} onChange={e => setName(e.target.value)} /></label><div className="gather-integrated-actions"><button>Add table</button></div></form>
      {tables.map((table, i) => <div key={i} className="gather-integrated-panel"><h3>{table.name}</h3><label>Capacity<input type="number" min="1" max="100" value={table.capacity} onChange={e => setTables(old => old.map((row,j) => j === i ? { ...row, capacity:Number(e.target.value) } : row))} /></label><p>{table.guestIds.length} of {table.capacity} seats</p><button onClick={() => setTables(old => old.filter((_,j) => j !== i))}>Remove table</button></div>)}
      <div className="gather-integrated-grid">{state.data[0].map(guest => <label key={guest.id}>{guest.name}<select value={tables.findIndex(table => table.guestIds.includes(guest.id))} onChange={e => assign(guest.id, Number(e.target.value))}><option value="-1">Unassigned</option>{tables.map((table, i) => <option key={i} value={i}>{table.name}</option>)}</select></label>)}</div>
      <div className="gather-integrated-actions"><button className="gi-primary" disabled={action.busy} onClick={async () => { const saved = await action.run(() => requestData(`${path}/seating`, { method:'PUT', body:{ tables } }), 'Seating saved.'); if (saved) setTables(saved.tables); }}>Save seating</button><button onClick={() => exportJson({ tables: tables.map(table => ({ ...table, guests:table.guestIds.map(id => state.data[0].find(guest => guest.id === id)?.name || 'Unknown') })) }, 'seating-plan.json')}>Export seating</button></div>
    </>}
  </section>;
}

export function PublicInvitation() {
  const [token] = useState(() => window.location.hash.slice(1));
  const loader = useCallback(() => requestData('/guest-invitations/details', { method:'POST', body:{ token } }), [token]);
  const state = useLoad(loader, token);
  const action = useMutation();
  const [response, setResponse] = useState(null);
  const data = response || state.data;
  async function respond(value) {
    const saved = await action.run(() => requestData('/guest-invitations/respond', { method:'POST', body:{ token, response:value } }), 'Your response has been recorded.');
    if (saved) setResponse(saved);
  }
  return <Layout title="You are invited"><Loading state={state} /><Feedback action={action} />
    {data && <section className="gather-integrated-panel"><h2>{data.eventTitle}</h2><p>Hello {data.guestName}. {dateLabel(data.startDate, data.timeZone)}</p><p>RSVP: {data.rsvpStatus}</p>{data.rsvpStatus === 'PENDING' && <div className="gather-integrated-actions"><button className="gi-primary" disabled={action.busy} onClick={() => respond('ACCEPTED')}>Accept invitation</button><button disabled={action.busy} onClick={() => respond('DECLINED')}>Decline invitation</button></div>}</section>}
  </Layout>;
}
