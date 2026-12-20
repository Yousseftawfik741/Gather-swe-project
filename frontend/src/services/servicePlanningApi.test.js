import apiRequest from './api';
import { buildServicePeriod, getServiceAvailability, listServicePlanningTargets, addServicePackageToEvent, createServiceOnlyEvent, requestServiceBooking } from './servicePlanningApi';

jest.mock('./api');

beforeEach(() => jest.resetAllMocks());

const period = { startAt: '2099-01-01T10:00:00.000Z', endAt: '2099-01-01T12:00:00.000Z', timeZone: 'UTC' };

test('uses the backend default package duration', () => {
  const result = buildServicePeriod('2099-01-01T10:00', null);
  expect(Date.parse(result.endAt) - Date.parse(result.startAt)).toBe(120 * 60000);
});

test('rejects past times and invalid duration', () => {
  expect(buildServicePeriod('2020-01-01T10:00', 120)).toBeNull();
  expect(buildServicePeriod('2099-01-01T10:00', -1)).toBeNull();
});

test('checks availability for the actual service package', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { intervals: [{ startAt: period.startAt, endAt: period.endAt }] } });
  expect((await getServiceAvailability('service', 'package', period)).available).toBe(true);
  expect(apiRequest.mock.calls[0][0]).toContain('servicePackageId=package');
});

test('identifies gaps in service availability', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { intervals: [] } });
  expect((await getServiceAvailability('service', 'package', period)).available).toBe(false);
});

test('loads editable events and drafts only', async () => {
  apiRequest.mockResolvedValueOnce({ success: true, data: [{ id: 'e', status: 'PLANNED' }, { id: 'closed', status: 'COMPLETED' }] })
    .mockResolvedValueOnce({ success: true, data: [{ id: 'd', completedAt: null }] });
  expect((await listServicePlanningTargets()).map((item) => item.kind)).toEqual(['event', 'draft']);
});

test('adds a package to a server event without creating a booking', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { id: 'selection' } });
  await addServicePackageToEvent({ kind: 'event', id: 'e' }, 'p', period.startAt);
  expect(apiRequest).toHaveBeenCalledWith('/events/e/selections', { method: 'POST', body: { servicePackageId: 'p', scheduledAt: period.startAt } });
});

test('adds a package to a server draft', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { id: 'selection' } });
  await addServicePackageToEvent({ kind: 'draft', id: 'd' }, 'p');
  expect(apiRequest).toHaveBeenCalledWith('/event-drafts/d/selections', { method: 'POST', body: { servicePackageId: 'p' } });
});

test('creates an independent event and service-only booking', async () => {
  apiRequest.mockResolvedValueOnce({ success: true, data: { id: 'e' } })
    .mockResolvedValueOnce({ success: true, data: { booking: { id: 'b' } } });
  const event = await createServiceOnlyEvent('Photography', 'WEDDING', period);
  await requestServiceBooking(event.id, 'p', period.startAt);
  expect(apiRequest).toHaveBeenLastCalledWith('/bookings', { method: 'POST', body: { eventId: 'e', servicePackageId: 'p', scheduledAt: period.startAt } });
  expect(apiRequest.mock.calls[0][1].body).not.toHaveProperty('venueId');
});
