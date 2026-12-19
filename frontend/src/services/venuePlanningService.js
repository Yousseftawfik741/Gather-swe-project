import apiRequest from './api';

export const venueEventTypes = {
  Wedding: 'WEDDING',
  Birthday: 'BIRTHDAY',
  Engagement: 'ENGAGEMENT',
  'Corporate Event': 'BUSINESS',
  'Private Party': 'OTHER',
  Other: 'OTHER'
};

export function buildVenuePeriod(startDate, endDate, startTime, endTime) {
  if (!startDate || !endDate || !startTime || !endTime) return null;
  const start = new Date(`${startDate}T${startTime}`);
  const end = new Date(`${endDate}T${endTime}`);
  if (!Number.isFinite(+start) || !Number.isFinite(+end) ||
      end <= start || end - start > 31 * 86400000) return null;
  return {
    startAt: start.toISOString(),
    endAt: end.toISOString(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  };
}

export function coversVenuePeriod(intervals, period) {
  let covered = Date.parse(period.startAt);
  const end = Date.parse(period.endAt);
  for (const interval of [...intervals].sort(
    (a, b) => Date.parse(a.startAt) - Date.parse(b.startAt)
  )) {
    const start = Date.parse(interval.startAt);
    const finish = Date.parse(interval.endAt);
    if (finish <= covered) continue;
    if (start > covered) return false;
    covered = finish;
    if (covered >= end) return true;
  }
  return false;
}

function requireData(response) {
  if (response?.success !== true || !response.data) {
    throw new Error('Unexpected server response.');
  }
  return response.data;
}

export async function getVenueAvailability(venueId, period) {
  const params = new URLSearchParams({
    startAt: period.startAt,
    endAt: period.endAt
  });
  const data = requireData(await apiRequest(
    `/venues/${encodeURIComponent(venueId)}/availability?${params}`
  ));
  if (!Array.isArray(data.intervals) ||
    data.intervals.some((interval) => !interval ||
      !Number.isFinite(Date.parse(interval.startAt)) ||
      !Number.isFinite(Date.parse(interval.endAt)) ||
      Date.parse(interval.endAt) <= Date.parse(interval.startAt))) {
    throw new Error('Invalid availability response.');
  }
  return data;
}

export async function getRecommendedVenueServices(eventType) {
  const params = new URLSearchParams({ eventType });
  const data = requireData(await apiRequest(`/services?${params}`));
  if (!Array.isArray(data.services)) {
    throw new Error('Invalid service response.');
  }
  return data.services;
}

export async function createVenueEvent({ title, type, period }) {
  return requireData(await apiRequest('/events', {
    method: 'POST',
    body: {
      title,
      type,
      startDate: period.startAt,
      endDate: period.endAt,
      timeZone: period.timeZone
    }
  }));
}

export async function requestVenueBooking(eventId, venueId, scheduledAt) {
  const data = requireData(await apiRequest('/bookings', {
    method: 'POST',
    body: { eventId, venueId, scheduledAt }
  }));
  if (!data.booking?.id) throw new Error('Invalid booking response.');
  return data.booking;
}
