import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ProviderAvailability from './ProviderAvailability';
import { getProviderCalendar, saveProviderCalendar, saveCalendarException } from '../services/providerAvailabilityApi';

jest.mock('../services/providerAvailabilityApi', () => ({ ...jest.requireActual('../services/providerAvailabilityApi'), getProviderCalendar: jest.fn(), saveProviderCalendar: jest.fn(), saveCalendarException: jest.fn(), removeCalendarException: jest.fn() }));

const runProtectedRequest = (request) => request();
const calendar = { timeZone: 'Africa/Cairo', weeklyWindows: [], exceptions: [] };
beforeEach(() => { jest.resetAllMocks(); getProviderCalendar.mockResolvedValue(calendar); saveProviderCalendar.mockResolvedValue(calendar); });

function setup() { render(<ProviderAvailability kind="venues" listing={{ id: 'v1' }} runProtectedRequest={runProtectedRequest} />); }

test('adds and saves weekly windows', async () => {
  setup();
  fireEvent.click(await screen.findByRole('button', { name: 'Add weekly window' }));
  fireEvent.change(screen.getByLabelText('Day'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save weekly schedule' }));
  expect(await screen.findByText('Weekly availability saved.')).toBeInTheDocument();
  expect(saveProviderCalendar).toHaveBeenCalledWith('venues', 'v1', 'Africa/Cairo', [expect.objectContaining({ dayOfWeek: 2, start: '09:00', end: '18:00' })]);
});
test('reports conflicts without claiming success', async () => {
  saveProviderCalendar.mockRejectedValue(new Error('Availability conflicts with an existing booking'));
  setup();
  fireEvent.click(await screen.findByRole('button', { name: 'Save weekly schedule' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('conflicts with an existing booking');
});
test('creates a blocked date exception', async () => {
  saveCalendarException.mockResolvedValue({ id: 'e1', startAt: '2027-01-01T10:00:00Z', endAt: '2027-01-01T12:00:00Z', isAvailable: false });
  setup();
  fireEvent.change(await screen.findByLabelText('Start (UTC)'), { target: { value: '2027-01-01T10:00' } });
  fireEvent.change(screen.getByLabelText('End (UTC)'), { target: { value: '2027-01-01T12:00' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add exception' }));
  await waitFor(() => expect(screen.getByText('Availability exception saved.')).toBeInTheDocument());
  expect(saveCalendarException).toHaveBeenCalledWith('venues', 'v1', { startAt: '2027-01-01T10:00', endAt: '2027-01-01T12:00', isAvailable: false }, [], null);
});
