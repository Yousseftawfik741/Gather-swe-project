import apiRequest from './api';
import { listWorkspaceEvents, findWorkspaceEvent, saveWorkspaceEvent, completeWorkspaceDraft, eventPayload, toEventFields } from './eventWorkspaceApi';

jest.mock('./api');
const id = '4f55c859-2938-47f9-838b-96c84842cb09';
const eventId = '81a2ba7d-edc8-4396-aa3e-ffcd0bf484f1';
const reply = data => ({ success: true, data });

beforeEach(() => jest.resetAllMocks());

test('loads events and drafts only from authenticated backend resources', async () => {
  apiRequest.mockResolvedValueOnce(reply([{ id: eventId, title: 'Live event', updatedAt: '2026-12-25' }]))
    .mockResolvedValueOnce(reply([{ id, title: 'Saved draft', updatedAt: '2026-12-26' }]));
  await expect(listWorkspaceEvents()).resolves.toEqual([
    expect.objectContaining({ id, kind: 'draft' }), expect.objectContaining({ id: eventId, kind: 'event' })
  ]);
  expect(apiRequest.mock.calls.map(call => call[0])).toEqual(['/events', '/event-drafts']);
});

test('does not turn an API failure into a successful empty event list', async () => {
  apiRequest.mockRejectedValueOnce(new Error('Server unavailable')).mockResolvedValueOnce(reply([]));
  await expect(listWorkspaceEvents()).rejects.toThrow('Server unavailable');
});

test('uses the server-generated draft identifier and completes via authenticated API', async () => {
  const fields = { ...toEventFields(), title: 'New event', type: 'WEDDING', startDate: '2027-01-01T10:00' };
  apiRequest.mockResolvedValueOnce(reply({ id })).mockResolvedValueOnce(reply({ id: eventId }));
  const draft = await saveWorkspaceEvent(null, fields, true);
  expect(draft).toEqual({ id, kind: 'draft' });
  expect(apiRequest).toHaveBeenNthCalledWith(1, '/event-drafts', expect.objectContaining({ method: 'POST', body: expect.objectContaining({ title: 'New event', type: 'WEDDING' }) }));
  await expect(completeWorkspaceDraft(draft)).resolves.toEqual({ id: eventId, kind: 'event' });
  expect(apiRequest).toHaveBeenNthCalledWith(2, '/event-drafts/' + id + '/complete', { method: 'POST', body: {} });
});

test('does not fall back to the draft endpoint for forbidden events', async () => {
  apiRequest.mockRejectedValueOnce(Object.assign(new Error('Forbidden'), { status: 403 }));
  await expect(findWorkspaceEvent(id)).rejects.toThrow('Forbidden');
  expect(apiRequest).toHaveBeenCalledTimes(1);
});

test('invalid end date and guest counts are rejected', () => {
  const fields = { ...toEventFields(), title: 'Event', type: 'WEDDING', startDate: '2027-01-01T10:00', endDate: '2027-01-01T09:00' };
  expect(() => eventPayload(fields)).toThrow('End time');
  expect(() => eventPayload({ ...fields, endDate: '', guestCount: '-1' })).toThrow('guest count');
});
