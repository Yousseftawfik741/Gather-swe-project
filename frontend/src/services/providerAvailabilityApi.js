import apiRequest, { ApiError } from './api';

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function invalid(message) { throw new ApiError(message, 400); }
function data(response) {
  if (response?.success !== true || response.data == null) throw new ApiError('Availability response could not be verified.', 0);
  return response.data;
}
function pathFor(kind, id) {
  if (!['venues', 'services'].includes(kind) || typeof id !== 'string' || !id) invalid('Invalid listing.');
  return `/${kind}/${encodeURIComponent(id)}/availability`;
}
function exceptionPath(kind, id, exceptionId) {
  return pathFor(kind, id) + '/exceptions' + (exceptionId ? '/' + encodeURIComponent(exceptionId) : '');
}
export function clockToMinute(clock, allowMidnight = false) {
  if (allowMidnight && clock === '24:00') return 1440;
  if (!/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(clock)) invalid('Use a valid 24-hour time (HH:mm).');
  const [hour, minute] = clock.split(':').map(Number);
  return hour * 60 + minute;
}
export function minuteToClock(minutes) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
export function weeklyPayload(timeZone, rows) {
  const zone = String(timeZone || '').trim();
  if (!zone || zone.length > 100) invalid('Enter a valid time zone.');
  try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); } catch { invalid('Enter a valid IANA time zone, such as Africa/Cairo.'); }
  if (!Array.isArray(rows) || rows.length > 100) invalid('Use at most 100 weekly windows.');
  const windows = rows.map((row) => {
    const dayOfWeek = Number(row.dayOfWeek);
    const startMinute = clockToMinute(row.start);
    const endMinute = clockToMinute(row.end, true);
    if (String(row.dayOfWeek).trim() === '' || !Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6 || startMinute >= endMinute) invalid('Each weekly window must have a valid day and an end time after its start.');
    return { dayOfWeek, startMinute, endMinute };
  });
  for (let i = 0; i < windows.length; i += 1) {
    for (let j = i + 1; j < windows.length; j += 1) {
      const a = windows[i]; const b = windows[j];
      if (a.dayOfWeek === b.dayOfWeek && a.startMinute < b.endMinute && b.startMinute < a.endMinute) invalid('Weekly windows must not overlap.');
    }
  }
  return { timeZone: zone, windows };
}
function utcDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) invalid('Enter a valid UTC date and time.');
  const date = new Date(value + ':00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 16) !== value) invalid('Enter a valid UTC date and time.');
  return date.toISOString();
}
export function exceptionPayload(values, existing = [], editingId) {
  const startAt = utcDate(values.startAt);
  const endAt = utcDate(values.endAt);
  if (startAt >= endAt) invalid('Exception end must follow its start.');
  if (typeof values.isAvailable !== 'boolean') invalid('Choose an availability status.');
  if (existing.some((item) => item.id !== editingId && new Date(item.startAt).getTime() < Date.parse(endAt) && Date.parse(startAt) < new Date(item.endAt).getTime())) invalid('Date exceptions must not overlap.');
  return { startAt, endAt, isAvailable: values.isAvailable };
}
function calendar(response) {
  const result = data(response);
  if (typeof result.timeZone !== 'string' || !Array.isArray(result.weeklyWindows) || !Array.isArray(result.exceptions) ||
      result.weeklyWindows.some((row) => !Number.isInteger(row.dayOfWeek) || row.dayOfWeek < 0 || row.dayOfWeek > 6 || !Number.isInteger(row.startMinute) || !Number.isInteger(row.endMinute) || row.startMinute < 0 || row.endMinute > 1440 || row.startMinute >= row.endMinute) ||
      result.exceptions.some((item) => typeof item.id !== 'string' || !Number.isFinite(Date.parse(item.startAt)) || !Number.isFinite(Date.parse(item.endAt)) || typeof item.isAvailable !== 'boolean')) {
    throw new ApiError('Invalid provider calendar response.', 0);
  }
  return result;
}
export async function getProviderCalendar(kind, id, signal) {
  return calendar(await apiRequest(pathFor(kind, id) + '/schedule', { signal }));
}
export async function saveProviderCalendar(kind, id, timeZone, rows) {
  return calendar(await apiRequest(pathFor(kind, id) + '/schedule', { method: 'PUT', body: weeklyPayload(timeZone, rows) }));
}
export async function saveCalendarException(kind, id, values, existing, editingId) {
  const item = data(await apiRequest(exceptionPath(kind, id, editingId), { method: editingId ? 'PATCH' : 'POST', body: exceptionPayload(values, existing, editingId) }));
  if (typeof item.id !== 'string' || (editingId && item.id !== editingId) || item[kind === 'venues' ? 'venueId' : 'serviceId'] !== id) throw new ApiError('Exception identity could not be verified.', 0);
  return item;
}
export async function removeCalendarException(kind, id, exceptionId) {
  const result = data(await apiRequest(exceptionPath(kind, id, exceptionId), { method: 'DELETE' }));
  if (result.id !== exceptionId || result.removed !== true) throw new ApiError('Exception removal could not be confirmed.', 0);
  return result;
}
