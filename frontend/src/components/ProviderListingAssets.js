import { useEffect, useRef, useState } from 'react';
import { getOwnedListings } from '../services/providerDashboardApi';
import { getListingPackages, saveListingPackage, setPackageActive, saveVenueImage, removeVenueImage } from '../services/providerListingApi';

function useMutation(runProtectedRequest) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const lock = useRef(false);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  async function execute(action, success, text) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(''); setMessage('');
    try {
      const value = await runProtectedRequest(action);
      if (active.current) { success(value); setMessage(text); }
    } catch (failure) {
      if (active.current) setError(failure?.message || 'The update could not be confirmed. Refresh before retrying.');
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  return { busy, error, message, execute };
}

const emptyImage = { url: '', altText: '', sortOrder: '0', isPrimary: false };

export function VenueImageManager({ listing, runProtectedRequest }) {
  const [images, setImages] = useState(listing.images || []);
  const [image, setImage] = useState(null);
  const [values, setValues] = useState(emptyImage);
  const [removeId, setRemoveId] = useState(null);
  const { busy, error, message, execute } = useMutation(runProtectedRequest);
  function edit(record) {
    setImage(record); setRemoveId(null);
    setValues(record ? { url: record.url, altText: record.altText || '', sortOrder: String(record.sortOrder ?? 0), isPrimary: Boolean(record.isPrimary) } : emptyImage);
  }
  function update(key, value) { setValues((old) => ({ ...old, [key]: value })); }
  function save(event) {
    event.preventDefault();
    execute(() => saveVenueImage(listing.id, values, image?.id), (record) => {
      setImages((old) => [...old.filter((item) => item.id !== record.id).map((item) => record.isPrimary ? { ...item, isPrimary: false } : item), record]);
      edit(null);
    }, 'Venue image saved. The venue was submitted for reapproval.');
  }
  return <section className="provider-workspace-editor">
    <h3>Venue gallery</h3>
    <p>Provide public HTTP or HTTPS image URLs. File and video uploads are not supported by the current API.</p>
    {images.length === 0 && <p>No images added.</p>}
    <ul className="provider-workspace-list">{[...images].sort((a, b) => a.sortOrder - b.sortOrder).map((item) => <li key={item.id}>
      <div><img className="provider-workspace-thumbnail" src={item.url} alt={item.altText || 'Venue gallery image'} loading="lazy" /><p>{item.isPrimary ? 'Primary image' : 'Gallery image'} · Order {item.sortOrder}</p></div>
      <div className="provider-workspace-actions"><button type="button" disabled={busy} onClick={() => edit(item)}>Edit image</button><button type="button" disabled={busy} onClick={() => setRemoveId(item.id)}>Remove image</button></div>
      {removeId === item.id && <div><p>Remove this image from the venue gallery?</p><button disabled={busy} type="button" onClick={() => execute(() => removeVenueImage(listing.id, item.id), () => { setImages((old) => old.filter((value) => value.id !== item.id)); setRemoveId(null); if (image?.id === item.id) edit(null); }, 'Image removed. The venue was submitted for reapproval.')}>Confirm removal</button> <button disabled={busy} type="button" onClick={() => setRemoveId(null)}>Cancel removal</button></div>}
    </li>)}</ul>
    <form className="provider-workspace-form" onSubmit={save} noValidate>
      <h4>{image ? 'Edit gallery image' : 'Add gallery image'}</h4>
      <label>Image URL<input type="url" required maxLength={2048} value={values.url} disabled={busy} onChange={(event) => update('url', event.target.value)} /></label>
      <label>Alternative text<input maxLength={300} value={values.altText} disabled={busy} onChange={(event) => update('altText', event.target.value)} /></label>
      <label>Sort order<input type="number" min="0" value={values.sortOrder} disabled={busy} onChange={(event) => update('sortOrder', event.target.value)} /></label>
      <label className="provider-workspace-inline-check"><input type="checkbox" checked={values.isPrimary} disabled={busy} onChange={(event) => update('isPrimary', event.target.checked)} />Primary image</label>
      <div className="provider-workspace-actions"><button className="provider-workspace-primary" type="submit" disabled={busy}>{image ? 'Save image' : 'Add image'}</button>{image && <button type="button" disabled={busy} onClick={() => edit(null)}>Cancel image edit</button>}</div>
    </form>
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
  </section>;
}

function initialPackage(listing, pkg) {
  return {
    name: pkg?.name || '', description: pkg?.description || '', price: pkg?.price ?? '', currency: pkg?.currency || listing.currency || 'EGP',
    durationMinutes: pkg?.durationMinutes ?? '', servicePackageIds: pkg?.services?.map((item) => item.servicePackageId) || []
  };
}

async function eligiblePackages(providerId, signal) {
  const eligible = [];
  let page = 1;
  let totalPages = 1;
  do {
    const data = await getOwnedListings('services', providerId, page, 'true', signal);
    totalPages = data.pagination.totalPages;
    for (const service of data.records) {
      if (service.isModerationActive === false && service.approvalStatus !== "PENDING") continue;
      for (const pkg of service.packages || []) if (pkg.isActive && (pkg.isModerationActive !== false || pkg.approvalStatus === "PENDING")) eligible.push({ ...pkg, serviceName: service.name });
    }
    page += 1;
  } while (page <= totalPages && !signal.aborted);
  return eligible;
}

export default function ProviderPackageManager({ kind, listing, providerId, runProtectedRequest }) {
  const venue = kind === 'venues';
  const [packages, setPackages] = useState(null);
  const [available, setAvailable] = useState([]);
  const [inclusionError, setInclusionError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState(null);
  const [values, setValues] = useState(() => initialPackage(listing));
  const { busy, error, message, execute } = useMutation(runProtectedRequest);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setPackages(null); setLoadError(''); setInclusionError('');
    runProtectedRequest(() => getListingPackages(kind, listing.id, controller.signal))
      .then((items) => { if (active) setPackages(items); })
      .catch((failure) => { if (active) setLoadError(failure?.message || 'Could not load packages.'); });
    if (venue) runProtectedRequest(() => eligiblePackages(providerId, controller.signal))
      .then((items) => { if (active) setAvailable(items.filter((item) => item.currency === listing.currency)); })
      .catch((failure) => { if (active) setInclusionError(failure?.message || 'Could not load eligible service packages.'); });
    return () => { active = false; controller.abort(); };
  }, [kind, listing.id, listing.currency, providerId, runProtectedRequest, venue, attempt]);
  function edit(pkg) { setEditing(pkg); setValues(initialPackage(listing, pkg)); }
  function update(key, value) { setValues((old) => ({ ...old, [key]: value })); }
  function keep(pkg) { setPackages((old) => [...(old || []).filter((item) => item.id !== pkg.id), pkg]); }
  function submit(event) {
    event.preventDefault();
    execute(() => saveListingPackage(kind, listing.id, values, editing?.id), (pkg) => { keep(pkg); edit(null); }, 'Package saved and submitted for approval.');
  }
  const unavailableIds = values.servicePackageIds.filter((id) => !available.some((pkg) => pkg.id === id));
  return <section className="provider-workspace-editor">
    <h3>Packages and pricing</h3>
    {venue && <p>Venue packages use the venue currency. All your packages are listed here. Customers can only see approved, active packages.</p>}
    <button type="button" disabled={busy} onClick={() => { edit(null); setAttempt((old) => old + 1); }}>Refresh packages</button>
    {!packages && !loadError && <p role="status">Loading packages...</p>}
    {loadError && <p role="alert">{loadError}</p>}
    {packages && <>
      {!packages.length && <p>No packages found.</p>}
      <ul className="provider-workspace-list">{packages.map((pkg) => <li key={pkg.id}><div><h4>{pkg.name}</h4><p>{pkg.price} {pkg.currency}</p><p>{pkg.isActive ? 'Active' : 'Inactive'}</p><p>Review status: {pkg.approvalStatus || (pkg.isModerationActive === false ? 'REJECTED' : 'APPROVED')}</p>{pkg.rejectionReason && <p>Reason: {pkg.rejectionReason}</p>}</div><div className="provider-workspace-actions"><button type="button" disabled={busy} onClick={() => edit(pkg)}>Edit package</button><button type="button" disabled={busy} onClick={() => execute(() => setPackageActive(kind, listing.id, pkg.id, !pkg.isActive), keep, 'Package status updated.')}>{pkg.isActive ? 'Deactivate package' : 'Activate package'}</button></div></li>)}</ul>
      <form className="provider-workspace-form" onSubmit={submit} noValidate>
        <h4>{editing ? 'Edit package' : 'Create package'}</h4>
        <label>Package name<input required value={values.name} disabled={busy} maxLength={venue ? 200 : 150} onChange={(event) => update('name', event.target.value)} /></label>
        <label>Package description<textarea rows={3} value={values.description} disabled={busy} maxLength={venue ? 2000 : 3000} onChange={(event) => update('description', event.target.value)} /></label>
        <label>Package price<input required value={values.price} disabled={busy} onChange={(event) => update('price', event.target.value)} /></label>
        {venue ? <><fieldset disabled={busy}><legend>Include active packages from your own services (all must be approved before publication)</legend>{inclusionError && <p role="alert">{inclusionError}</p>}{!available.length && !inclusionError && <p>No eligible service packages found.</p>}{available.map((pkg) => <label className="provider-workspace-inline-check" key={pkg.id}><input type="checkbox" checked={values.servicePackageIds.includes(pkg.id)} onChange={(event) => update('servicePackageIds', event.target.checked ? [...values.servicePackageIds.filter((id) => !available.some((item) => item.id === id && item.serviceId === pkg.serviceId)), pkg.id] : values.servicePackageIds.filter((id) => id !== pkg.id))} />{pkg.serviceName} – {pkg.name} ({pkg.price} {pkg.currency})</label>)}{unavailableIds.map((id) => <label key={id} className="provider-workspace-inline-check"><input type="checkbox" checked onChange={() => update('servicePackageIds', values.servicePackageIds.filter((value) => value !== id))} />Previously included package unavailable ({id})</label>)}</fieldset></> : <><label>Package currency<input maxLength={3} value={values.currency} disabled={busy} onChange={(event) => update('currency', event.target.value)} /></label><label>Duration in minutes (optional)<input type="number" min="1" value={values.durationMinutes} disabled={busy} onChange={(event) => update('durationMinutes', event.target.value)} /></label></>}
        <div className="provider-workspace-actions"><button type="submit" className="provider-workspace-primary" disabled={busy}>{editing ? 'Save package changes' : 'Create package'}</button>{editing && <button type="button" disabled={busy} onClick={() => edit(null)}>Cancel package edit</button>}</div>
      </form>
    </>}
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
  </section>;
}
