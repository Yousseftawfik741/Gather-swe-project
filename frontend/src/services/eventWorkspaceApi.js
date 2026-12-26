import apiRequest from './api';

export async function requestData(path, options) {
  const response = await apiRequest(path, options);
  if (response?.success !== true || response.data === undefined) {
    throw new Error('The server returned an invalid response.');
  }
  return response.data;
}

export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function eventPath(kind, id) {
  if (!['event', 'draft'].includes(kind) || !uuidPattern.test(id || '')) {
    throw new Error('Invalid event link.');
  }
  return `/${kind === 'draft' ? 'event-drafts' : 'events'}/${id}`;
}

export async function listWorkspaceEvents() {
  const [events, drafts] = await Promise.all([
    requestData('/events'), requestData('/event-drafts')
  ]);
  if (!Array.isArray(events) || !Array.isArray(drafts)) throw new Error('Invalid event list.');
  return [...events.map(record => ({ ...record, kind: 'event' })),
    ...drafts.map(record => ({ ...record, kind: 'draft' }))]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export async function findWorkspaceEvent(id) {
  if (!uuidPattern.test(id || '')) throw new Error('Invalid event link.');
  try {
    const record = await requestData(eventPath('event', id));
    return { ...record, kind: 'event' };
  } catch (error) {
    if (error.status !== 404) throw error;
  }
  const record = await requestData(eventPath('draft', id));
  if (record.completedEventId) {
    const next = await requestData(eventPath('event', record.completedEventId));
    return { ...next, kind: 'event' };
  }
  return { ...record, kind: 'draft' };
}

const eventTypes = ['WEDDING', 'BIRTHDAY', 'ENGAGEMENT', 'BUSINESS', 'CONFERENCE', 'GRADUATION', 'OTHER'];

export function toLocalDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(+date)) return '';
  return new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function toEventFields(record = {}) {
  return {
    title: record.title || '', type: record.type || '', description: record.description || '',
    timeZone: record.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    startDate: toLocalDateTime(record.startDate), endDate: toLocalDateTime(record.endDate),
    city: record.city || '', address: record.address || '',
    guestCount: record.guestCount == null ? '' : String(record.guestCount),
    externalVenueName: record.externalVenueName || '',
    externalVenueAddress: record.externalVenueAddress || '',
    externalVenueCity: record.externalVenueCity || '',
    plannedBudget: record.plannedBudget == null ? '' : String(record.plannedBudget)
  };
}

export function eventPayload(fields, kind = 'draft', complete = false) {
  const data = {};
  const title = fields.title.trim();
  if (title) data.title = title;
  if (eventTypes.includes(fields.type)) data.type = fields.type;
  if (fields.startDate) {
    const start = new Date(fields.startDate);
    if (!Number.isFinite(+start)) throw new Error('Enter a valid start date.');
    data.startDate = start.toISOString();
  }
  if (fields.endDate) {
    const end = new Date(fields.endDate);
    if (!Number.isFinite(+end) || (data.startDate && end <= new Date(data.startDate))) {
      throw new Error('End time must be after the start time.');
    }
    data.endDate = end.toISOString();
  } else data.endDate = null;
  if ((complete || kind === 'event') && (!data.title || !data.type || !data.startDate)) {
    throw new Error('Event name, event type and start date are required.');
  }
  data.timeZone = fields.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  for (const key of ['description', 'city', 'address', 'externalVenueName', 'externalVenueAddress', 'externalVenueCity']) {
    data[key] = fields[key].trim() || null;
  }
  if (fields.guestCount !== '' && (!/^\d+$/.test(fields.guestCount) || Number(fields.guestCount) > 2147483647)) {
    throw new Error('Enter a valid nonnegative guest count.');
  }
  data.guestCount = fields.guestCount === '' ? null : Number(fields.guestCount);
  if (kind === 'draft') {
    if (fields.plannedBudget !== '' && !/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(fields.plannedBudget)) {
      throw new Error('Enter a valid budget with at most two decimal places.');
    }
    data.plannedBudget = fields.plannedBudget === '' ? null : Number(fields.plannedBudget);
  }
  return data;
}

export async function saveWorkspaceEvent(record, fields, complete = false) {
  const kind = record?.kind || 'draft';
  const body = eventPayload(fields, kind, complete);
  const saved = await requestData(record?.id ? eventPath(kind, record.id) : '/event-drafts', {
    method: record?.id ? (kind === 'event' ? 'PUT' : 'PATCH') : 'POST', body
  });
  if (!uuidPattern.test(saved?.id || '')) throw new Error('The saved event identifier is invalid.');
  return { ...saved, kind };
}

export async function completeWorkspaceDraft(record) {
  if (record.kind !== 'draft') return record;
  const event = await requestData(`${eventPath('draft', record.id)}/complete`, { method: 'POST', body: {} });
  if (!uuidPattern.test(event?.id || '')) throw new Error('The completed event identifier is invalid.');
  return { ...event, kind: 'event' };
}

export async function listGuests(path) {
  let page = 1;
  const guests = [];
  while (true) {
    const data = await requestData(`${path}/guests?page=${page}&limit=100`);
    if (!Array.isArray(data.guests) || !Number.isInteger(data.total)) throw new Error('Invalid guest list.');
    guests.push(...data.guests);
    if (guests.length >= data.total) return guests;
    if (!data.guests.length || page >= 1000) throw new Error('Guest list changed. Refresh and try again.');
    page++;
  }
}

export const addSelection = (path, body) => requestData(`${path}/selections`, { method: 'POST', body });
export const fetchReview = path => requestData(`${path}/review`);
export const submitSelections = (path, review) => requestData(`${path}/selections/submit`, {
  method: 'POST', body: { selectionIds: review.selectionIds, reviewFingerprint: review.reviewFingerprint }
});
