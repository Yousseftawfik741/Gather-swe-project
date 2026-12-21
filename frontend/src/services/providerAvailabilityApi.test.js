import apiRequest from './api';
import { clockToMinute, minuteToClock, weeklyPayload, exceptionPayload, getProviderCalendar, saveProviderCalendar, saveCalendarException, removeCalendarException } from './providerAvailabilityApi';

jest.mock('./api', () => ({ ...jest.requireActual('./api'), __esModule: true, default: jest.fn() }));

const row = { dayOfWeek: 0, start: '09:00', end: '18:00' };
const calendar = { timeZone: 'Africa/Cairo', weeklyWindows: [{ dayOfWeek: 0, startMinute: 540, endMinute: 1080 }], exceptions: [] };
const exception = { startAt: '2027-01-01T10:00', endAt: '2027-01-01T12:00', isAvailable: false };
beforeEach(() => jest.resetAllMocks());

test('maps Sunday and allows an end time of 24:00', () => {
  expect(clockToMinute('24:00', true)).toBe(1440);
  expect(minuteToClock(1440)).toBe('24:00');
  expect(weeklyPayload('Africa/Cairo', [row])).toEqual({ timeZone: 'Africa/Cairo', windows: calendar.weeklyWindows });
});
test('preserves unrestricted empty weekly schedules', () => {
  expect(weeklyPayload('Africa/Cairo', [])).toEqual({ timeZone: 'Africa/Cairo', windows: [] });
});
test('rejects overlapping weekly windows', () => {
  expect(() => weeklyPayload('Africa/Cairo', [row, { ...row, start: '17:00', end: '19:00' }])).toThrow('overlap');
});
test('rejects overnight reversed windows', () => {
  expect(() => weeklyPayload('Africa/Cairo', [{ ...row, start: '23:00', end: '01:00' }])).toThrow('after');
});
test('allows adjacent windows', () => {
  expect(weeklyPayload('Africa/Cairo', [row, { ...row, start: '18:00', end: '19:00' }]).windows).toHaveLength(2);
});
test('rejects invalid timezone', () => {
  expect(() => weeklyPayload('Invalid/Zone', [row])).toThrow('time zone');
});
test('UTC date exceptions preserve the selected instant', () => {
  expect(exceptionPayload(exception)).toEqual({ startAt: '2027-01-01T10:00:00.000Z', endAt: '2027-01-01T12:00:00.000Z', isAvailable: false });
});
test('rejects reversed and overlapping exceptions', () => {
  expect(() => exceptionPayload({ ...exception, endAt: '2027-01-01T09:00' })).toThrow('follow');
  expect(() => exceptionPayload(exception, [{ id: 'e1', startAt: '2027-01-01T11:00:00Z', endAt: '2027-01-01T13:00:00Z' }])).toThrow('overlap');
});
test('loads provider schedule and saves weekly changes', async () => {
  apiRequest.mockResolvedValue({ success: true, data: calendar });
  await expect(getProviderCalendar('venues', 'v1')).resolves.toEqual(calendar);
  await expect(saveProviderCalendar('services', 's1', 'Africa/Cairo', [row])).resolves.toEqual(calendar);
  expect(apiRequest).toHaveBeenCalledWith('/venues/v1/availability/schedule', expect.any(Object));
  expect(apiRequest).toHaveBeenCalledWith('/services/s1/availability/schedule', { method: 'PUT', body: weeklyPayload('Africa/Cairo', [row]) });
});
test('creates a venue exception and confirms its listing identity', async () => {
  const item = { id: 'e1', venueId: 'v1', ...exceptionPayload(exception) };
  apiRequest.mockResolvedValue({ success: true, data: item });
  await expect(saveCalendarException('venues', 'v1', exception, [])).resolves.toEqual(item);
  expect(apiRequest).toHaveBeenCalledWith('/venues/v1/availability/exceptions', { method: 'POST', body: exceptionPayload(exception) });
});
test('removes an exception through the actual endpoint', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { id: 'e1', removed: true } });
  await removeCalendarException('services', 's1', 'e1');
  expect(apiRequest).toHaveBeenCalledWith('/services/s1/availability/exceptions/e1', { method: 'DELETE' });
});
