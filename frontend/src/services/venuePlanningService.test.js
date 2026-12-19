import apiRequest from './api';
import {
  buildVenuePeriod,
  coversVenuePeriod,
  getVenueAvailability,
  getRecommendedVenueServices,
  createVenueEvent,
  requestVenueBooking
} from './venuePlanningService';

jest.mock('./api', () => jest.fn());

const period = {
  startAt: '2031-01-05T10:00:00.000Z',
  endAt: '2031-01-05T16:00:00.000Z',
  timeZone: 'UTC'
};

beforeEach(() => jest.resetAllMocks());

test('converts selected local dates and times into an ISO period', () => {
  const result = buildVenuePeriod('2031-01-05', '2031-01-05', '10:00', '16:00');
  expect(result.startAt).toBe(new Date('2031-01-05T10:00').toISOString());
  expect(result.endAt).toBe(new Date('2031-01-05T16:00').toISOString());
});

test('rejects missing, reversed and excessive periods', () => {
  expect(buildVenuePeriod('', '2031-01-05', '10:00', '16:00')).toBeNull();
  expect(buildVenuePeriod('2031-01-05', '2031-01-05', '16:00', '10:00')).toBeNull();
  expect(buildVenuePeriod('2031-01-05', '2031-03-05', '10:00', '10:00')).toBeNull();
});

test('checks complete coverage without treating partial windows as available', () => {
  const midpoint = '2031-01-05T13:00:00.000Z';
  expect(coversVenuePeriod([{ startAt: period.startAt, endAt: midpoint }], period)).toBe(false);
  expect(coversVenuePeriod([], period)).toBe(false);
  expect(coversVenuePeriod([
    { startAt: midpoint, endAt: period.endAt },
    { startAt: period.startAt, endAt: midpoint }
  ], period)).toBe(true);
  expect(coversVenuePeriod([
    { startAt: period.startAt, endAt: midpoint },
    { startAt: '2031-01-05T14:00:00.000Z', endAt: period.endAt }
  ], period)).toBe(false);
});

test('requests availability with the exact API parameter names', async () => {
  const data = { intervals: [], timeZone: 'Africa/Cairo', bookingConflictsIncluded: true };
  apiRequest.mockResolvedValue({ success: true, data });
  await expect(getVenueAvailability('venue-id', period)).resolves.toEqual(data);
  const path = apiRequest.mock.calls[0][0];
  expect(path.split('?')[0]).toBe('/venues/venue-id/availability');
  const query = new URLSearchParams(path.split('?')[1]);
  expect(query.get('startAt')).toBe(period.startAt);
  expect(query.get('endAt')).toBe(period.endAt);
});

test('rejects invalid availability responses', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { intervals: [{}] } });
  await expect(getVenueAvailability('venue-id', period)).rejects.toThrow('Invalid availability response');
});

test('loads live services by supported event type', async () => {
  const services = [{ id: 'service-id', name: 'Photography' }];
  apiRequest.mockResolvedValue({ success: true, data: { services } });
  await expect(getRecommendedVenueServices('WEDDING')).resolves.toEqual(services);
  expect(apiRequest).toHaveBeenCalledWith('/services?eventType=WEDDING');
});

test('creates an event with the verified backend contract', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { id: 'event-id' } });
  await expect(createVenueEvent({ title: 'Wedding', type: 'WEDDING', period }))
    .resolves.toEqual({ id: 'event-id' });
  expect(apiRequest).toHaveBeenCalledWith('/events', {
    method: 'POST',
    body: {
      title: 'Wedding', type: 'WEDDING', startDate: period.startAt,
      endDate: period.endAt, timeZone: period.timeZone
    }
  });
});

test('submits a venue-only booking without a service package', async () => {
  const booking = { id: 'booking-id', status: 'PENDING' };
  apiRequest.mockResolvedValue({ success: true, data: { booking } });
  await expect(requestVenueBooking('event-id', 'venue-id', period.startAt)).resolves.toEqual(booking);
  expect(apiRequest).toHaveBeenCalledWith('/bookings', {
    method: 'POST',
    body: { eventId: 'event-id', venueId: 'venue-id', scheduledAt: period.startAt }
  });
});
