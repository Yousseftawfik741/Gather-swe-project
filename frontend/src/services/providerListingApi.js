import apiRequest, { ApiError } from './api';

export const VENUE_TYPES = ['HOTEL', 'WEDDING_HALL', 'GARDEN', 'CONFERENCE_HALL', 'RESTAURANT', 'OTHER', 'BEACH_RESORT', 'OUTDOOR'];
export const SERVICE_CATEGORIES = ['CATERING', 'PHOTOGRAPHY', 'DECORATION', 'ENTERTAINMENT', 'EVENT_PLANNING', 'SOUND_LIGHTING', 'OTHER'];
export const EVENT_TYPES = ['WEDDING', 'BIRTHDAY', 'ENGAGEMENT', 'BUSINESS', 'CONFERENCE', 'GRADUATION', 'OTHER'];
export const displayEnum = (value) => String(value || '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (character) => character.toUpperCase());

function invalid(message) { throw new ApiError(message, 400); }
function resultData(response) {
  if (response?.success !== true || response.data == null) throw new ApiError('The server response could not be verified.', 0);
  return response.data;
}

function cleanText(value, min, max, label) {
  const result = String(value ?? '').trim();
  if (result.length < min || result.length > max) invalid(`${label} must contain ${min}–${max} characters.`);
  return result;
}

function money(value, asString = false) {
  const text = String(value ?? '').trim();
  if (!/^(?:0|[1-9][0-9]{0,9})(?:\.[0-9]{1,2})?$/.test(text)) invalid('Enter a nonnegative price with up to two decimal places.');
  return asString ? text : Number(text);
}

function integer(value, min, label) {
  const text = String(value ?? '').trim();
  const result = Number(text);
  if (!/^\d+$/.test(text) || !Number.isInteger(result) || result < min || result > 2147483647) invalid(`Enter a valid ${label}.`);
  return result;
}

function currency(value) {
  const result = String(value || '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(result)) invalid('Enter a three-letter currency.');
  return result;
}

function kindCheck(kind) {
  if (!['venues', 'services'].includes(kind)) invalid('Invalid listing type.');
}

function pathFor(kind, id) {
  kindCheck(kind);
  if (id !== undefined && (typeof id !== 'string' || !id.trim())) invalid('Missing listing identifier.');
  return `/${kind}${id === undefined ? '' : '/' + encodeURIComponent(id)}`;
}

export function listingPayload(kind, values) {
  kindCheck(kind);
  const venue = kind === 'venues';
  const categoryKey = venue ? 'type' : 'category';
  const types = venue ? VENUE_TYPES : SERVICE_CATEGORIES;
  if (!types.includes(values[categoryKey])) invalid('Select a valid listing category.');
  const supportedEventTypes = values.supportedEventTypes;
  if (!Array.isArray(supportedEventTypes) || supportedEventTypes.some((type) => !EVENT_TYPES.includes(type)) ||
      new Set(supportedEventTypes).size !== supportedEventTypes.length) invalid('Invalid supported event types.');
  return {
    name: cleanText(values.name, 2, 150, 'Name'),
    description: cleanText(values.description, 1, 3000, 'Description'),
    [categoryKey]: values[categoryKey], supportedEventTypes,
    ...(venue ? { address: cleanText(values.address, 3, 500, 'Address'), city: cleanText(values.city, 2, 100, 'City'), capacity: integer(values.capacity, 1, 'capacity') } : {}),
    price: money(values.price), currency: currency(values.currency)
  };
}

function ownedRecord(response, kind, providerId, id) {
  const record = resultData(response)[kind === 'venues' ? 'venue' : 'service'];
  if (!record || typeof record.id !== 'string' || record.providerId !== providerId || (id && record.id !== id) || typeof record.isActive !== 'boolean') {
    throw new ApiError('Listing identity could not be verified.', 0);
  }
  return record;
}

export async function saveListing(kind, providerId, values, id) {
  const body = listingPayload(kind, values);
  const response = await apiRequest(pathFor(kind, id), { method: id ? 'PATCH' : 'POST', body });
  return ownedRecord(response, kind, providerId, id);
}

export async function setListingActive(kind, providerId, id, isActive) {
  const base = pathFor(kind, id);
  if (typeof isActive !== 'boolean') invalid('Invalid listing status.');
  const request = kind === 'venues'
    ? { path: isActive ? base + '/reactivate' : base, options: { method: isActive ? 'PATCH' : 'DELETE' } }
    : { path: base + '/status', options: { method: 'PATCH', body: { isActive } } };
  const record = ownedRecord(await apiRequest(request.path, request.options), kind, providerId, id);
  if (record.isActive !== isActive) throw new ApiError('Listing status could not be confirmed.', 0);
  return record;
}

export function imagePayload(values) {
  let url;
  try { url = new URL(String(values.url || '').trim()); } catch { invalid('Enter a valid image URL.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.href.length > 2048) invalid('Use an HTTP or HTTPS image URL without credentials.');
  return { url: url.href, altText: cleanText(values.altText, 0, 300, 'Alternative text'), isPrimary: Boolean(values.isPrimary), sortOrder: integer(values.sortOrder, 0, 'sort order') };
}

export async function saveVenueImage(venueId, values, imageId) {
  const path = pathFor('venues', venueId) + '/images' + (imageId ? '/' + encodeURIComponent(imageId) : '');
  const image = resultData(await apiRequest(path, { method: imageId ? 'PATCH' : 'POST', body: imagePayload(values) })).image;
  if (!image || image.venueId !== venueId || typeof image.id !== 'string' || (imageId && image.id !== imageId)) throw new ApiError('Image identity could not be verified.', 0);
  return image;
}

export async function removeVenueImage(venueId, imageId) {
  const response = await apiRequest(pathFor('venues', venueId) + '/images/' + encodeURIComponent(imageId), { method: 'DELETE' });
  if (response?.success !== true) throw new ApiError('Image removal could not be confirmed.', 0);
}

export function packagePayload(kind, values) {
  kindCheck(kind);
  const venue = kind === 'venues';
  const body = { name: cleanText(values.name, venue ? 1 : 2, venue ? 200 : 150, 'Package name'), description: cleanText(values.description, 0, venue ? 2000 : 3000, 'Description') || null, price: money(values.price, venue) };
  if (venue) {
    const ids = values.servicePackageIds;
    if (!Array.isArray(ids) || ids.length > 50 || ids.some((id) => typeof id !== 'string' || !id) || new Set(ids).size !== ids.length) invalid('Select up to 50 distinct service packages.');
    return { ...body, servicePackageIds: ids };
  }
  return { ...body, currency: currency(values.currency), durationMinutes: String(values.durationMinutes ?? '').trim() ? integer(values.durationMinutes, 1, 'duration') : null };
}

function verifyPackage(pkg, kind, id, packageId) {
  if (!pkg || typeof pkg.id !== 'string' || pkg[kind === 'venues' ? 'venueId' : 'serviceId'] !== id || (packageId && pkg.id !== packageId)) throw new ApiError('Package identity could not be verified.', 0);
  return pkg;
}

export async function getListingPackages(kind, id, signal) {
  const data = resultData(await apiRequest(pathFor(kind, id) + '/packages' + (kind === 'venues' ? '/manage' : ''), { signal }));
  const packages = kind === 'venues' ? data : data.packages;
  if (!Array.isArray(packages)) throw new ApiError('Invalid packages response.', 0);
  return packages.map((pkg) => verifyPackage(pkg, kind, id));
}

export async function saveListingPackage(kind, id, values, packageId) {
  const path = pathFor(kind, id) + '/packages' + (packageId ? '/' + encodeURIComponent(packageId) : '');
  const data = resultData(await apiRequest(path, { method: packageId ? 'PATCH' : 'POST', body: packagePayload(kind, values) }));
  return verifyPackage(kind === 'venues' ? data : data.package, kind, id, packageId);
}

export async function setPackageActive(kind, id, packageId, isActive) {
  const path = pathFor(kind, id) + '/packages/' + encodeURIComponent(packageId) + (kind === 'services' ? '/status' : '');
  const data = resultData(await apiRequest(path, { method: 'PATCH', body: { isActive } }));
  const pkg = verifyPackage(kind === 'venues' ? data : data.package, kind, id, packageId);
  if (pkg.isActive !== isActive) throw new ApiError('Package status could not be confirmed.', 0);
  return pkg;
}
