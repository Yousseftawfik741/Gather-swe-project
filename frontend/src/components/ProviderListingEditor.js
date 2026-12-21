import { useRef, useState } from 'react';
import { displayEnum, EVENT_TYPES, SERVICE_CATEGORIES, VENUE_TYPES, saveListing } from '../services/providerListingApi';

export default function ProviderListingEditor({ kind, listing, providerId, runProtectedRequest, onSaved, onCancel }) {
  const venue = kind === 'venues';
  const categoryKey = venue ? 'type' : 'category';
  const types = venue ? VENUE_TYPES : SERVICE_CATEGORIES;
  const [values, setValues] = useState(() => ({
    name: listing?.name || '', description: listing?.description || '', [categoryKey]: listing?.[categoryKey] || types[0],
    supportedEventTypes: listing?.supportedEventTypes || [], price: listing?.price ?? '', currency: listing?.currency || 'EGP',
    address: listing?.address || '', city: listing?.city || '', capacity: listing?.capacity ?? ''
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const lock = useRef(false);
  function update(key, value) { setValues((old) => ({ ...old, [key]: value })); setError(''); }
  async function submit(event) {
    event.preventDefault();
    if (lock.current || uncertain) return;
    lock.current = true; setBusy(true); setError('');
    try {
      const saved = await runProtectedRequest(() => saveListing(kind, providerId, values, listing?.id));
      onSaved(saved);
    } catch (failure) {
      const unknown = !listing && (!failure?.status || failure.status >= 500);
      setUncertain(unknown);
      setError(unknown ? 'Creation could not be confirmed. Close the editor and refresh listings before submitting again.' : failure?.message || 'Unable to save listing.');
    } finally { lock.current = false; setBusy(false); }
  }
  const textField = (key, label, maxLength, inputType = 'text') => <label key={key}>{label}<input type={inputType} maxLength={maxLength} value={values[key]} required disabled={busy} onChange={(event) => update(key, event.target.value)} /></label>;
  return <section className="provider-workspace-editor">
    <h3>{listing ? 'Edit' : 'Add'} {venue ? 'venue' : 'service'}</h3>
    {!listing && <p>New listings are active by default under the current backend policy. Save only when ready to list.</p>}
    <form className="provider-workspace-form" onSubmit={submit} noValidate>
      {textField('name', 'Listing name', 150)}
      <label>Description<textarea value={values.description} maxLength={3000} rows={4} required disabled={busy} onChange={(event) => update('description', event.target.value)} /></label>
      <label>{venue ? 'Venue type' : 'Service category'}<select value={values[categoryKey]} disabled={busy} onChange={(event) => update(categoryKey, event.target.value)}>{types.map((type) => <option value={type} key={type}>{!venue && type === 'PHOTOGRAPHY' ? 'Photography and videography' : !venue && type === 'OTHER' ? 'Other (including sound and lighting)' : displayEnum(type)}</option>)}</select></label>
      {!venue && values.category === 'OTHER' && <p>Describe your specialty in the listing name and description. The backend currently uses the Other category for sound and lighting.</p>}
      {venue && <>{textField('address', 'Street address', 500)}{textField('city', 'City', 100)}{textField('capacity', 'Guest capacity', 10, 'number')}</>}
      {textField('price', 'Starting price', 13)}{textField('currency', 'Currency', 3)}
      <fieldset disabled={busy}><legend>Supported event types</legend><div className="provider-workspace-checkboxes">{EVENT_TYPES.map((type) => <label key={type}><input type="checkbox" checked={values.supportedEventTypes.includes(type)} onChange={(event) => update('supportedEventTypes', event.target.checked ? [...values.supportedEventTypes, type] : values.supportedEventTypes.filter((value) => value !== type))} />{displayEnum(type)}</label>)}</div></fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="provider-workspace-actions"><button type="submit" disabled={busy || uncertain} className="provider-workspace-primary">{busy ? 'Saving...' : listing ? 'Save changes' : 'Create listing'}</button><button type="button" disabled={busy} onClick={onCancel}>Cancel</button></div>
    </form>
  </section>;
}
