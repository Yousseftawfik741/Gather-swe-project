import apiRequest from './api';
import { coversVenuePeriod } from './venuePlanningService';

export const availableEventTypes = {
  WEDDING: 'Wedding',
  BIRTHDAY: 'Birthday',
  ENGAGEMENT: 'Engagement',
  BUSINESS: 'Corporate event',
  CONFERENCE: 'Conference',
  GRADUATION: 'Graduation',
  OTHER: 'Other'
};

function requireData(response) {
  if (response?.success !== true || !response.data) throw new Error('Unexpected server response.');
  return response.data;
}

export function buildServicePeriod(value, durationMinutes) {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const duration = durationMinutes ?? 120;
  const start = new Date(value);
  if (!Number.isFinite(+start) || +start <= Date.now() || !Number.isInteger(duration) ||
      duration < 1 || duration > 31 * 1440) return null;
  return {
    startAt: start.toISOString(),
    endAt: new Date(+start + duration * 60000).toISOString(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  };
}

export async function getServiceAvailability(serviceId, packageId, period) {
  const params = new URLSearchParams({
    startAt: period.startAt, endAt: period.endAt, servicePackageId: packageId
  });
  const result = requireData(await apiRequest(`/services/${encodeURIComponent(serviceId)}/availability?${params}`));
  if (!Array.isArray(result.intervals) || result.intervals.some((item) =>
    !Number.isFinite(Date.parse(item?.startAt)) || !Number.isFinite(Date.parse(item?.endAt)) ||
    Date.parse(item.endAt) <= Date.parse(item.startAt))) {
    throw new Error('Invalid service availability response.');
  }
  return { ...result, available: coversVenuePeriod(result.intervals, period) };
}

export async function listServicePlanningTargets() {
  const [events, drafts] = await Promise.all([
    apiRequest('/events').then(requireData),
    apiRequest('/event-drafts').then(requireData)
  ]);
  if (!Array.isArray(events) || !Array.isArray(drafts)) throw new Error('Invalid event response.');
  return [
    ...events.filter((item) => item.id && !['COMPLETED', 'CANCELLED'].includes(item.status))
      .map((item) => ({ ...item, kind: 'event' })),
    ...drafts.filter((item) => item.id && !item.completedAt)
      .map((item) => ({ ...item, kind: 'draft' }))
  ];
}

export async function addServicePackageToEvent(target, packageId, scheduledAt) {
  if (!['event', 'draft'].includes(target.kind)) throw new Error('Invalid event type.');
  const path = target.kind === 'event' ? '/events' : '/event-drafts';
  const data = requireData(await apiRequest(`${path}/${encodeURIComponent(target.id)}/selections`, {
    method: 'POST',
    body: { servicePackageId: packageId, ...(scheduledAt ? { scheduledAt } : {}) }
  }));
  if (!data.id) throw new Error('Selection response could not be verified.');
  return data;
}

export async function createServiceOnlyEvent(serviceName, type, period) {
  const data = requireData(await apiRequest('/events', {
    method: 'POST',
    body: { title: `${serviceName} service booking`, type, startDate: period.startAt, endDate: period.endAt, timeZone: period.timeZone }
  }));
  if (!data.id) throw new Error('Event response could not be verified.');
  return data;
}

export async function requestServiceBooking(eventId, packageId, scheduledAt) {
  const data = requireData(await apiRequest('/bookings', {
    method: 'POST',
    body: { eventId, servicePackageId: packageId, scheduledAt }
  }));
  if (!data.booking?.id) throw new Error('Booking response could not be verified.');
  return data.booking;
}
