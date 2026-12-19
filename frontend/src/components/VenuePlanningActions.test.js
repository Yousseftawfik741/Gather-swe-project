import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import VenuePlanningActions from './VenuePlanningActions';
import {
  createVenueEvent, getVenueAvailability, requestVenueBooking
} from '../services/venuePlanningService';

jest.mock('../services/venuePlanningService', () => ({
  ...jest.requireActual('../services/venuePlanningService'),
  createVenueEvent: jest.fn(),
  getVenueAvailability: jest.fn(),
  requestVenueBooking: jest.fn()
}));

const venue = {
  id: 'venue-id', name: 'Garden', source: 'backend', capacity: 200,
  occasions: ['wedding']
};

const period = {
  startAt: new Date(Date.now() + 86400000).toISOString(),
  endAt: new Date(Date.now() + 90000000).toISOString(),
  timeZone: 'UTC'
};

const renderPanel = (property = venue, entry = '/venues/test', props = {}) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <VenuePlanningActions venue={property} period={period}
        eventType="WEDDING" guests={100} {...props} />
    </MemoryRouter>
  );

beforeEach(() => {
  jest.resetAllMocks();
  getVenueAvailability.mockResolvedValue({ intervals: [period] });
  createVenueEvent.mockResolvedValue({ id: 'event-id' });
  requestVenueBooking.mockResolvedValue({ id: 'booking-id', status: 'PENDING' });
});

test('demo venues cannot submit live requests', () => {
  renderPanel({ ...venue, source: 'demo' });
  expect(screen.getByText(/demonstration venue/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Check live availability/ })).not.toBeInTheDocument();
  expect(getVenueAvailability).not.toHaveBeenCalled();
});

test('blocks unsupported event types', () => {
  renderPanel(venue, '/venues/test', { eventType: 'BIRTHDAY' });
  expect(screen.getByRole('button', { name: /Check live availability/ })).toBeDisabled();
});

test('blocks guest counts above venue capacity', () => {
  renderPanel(venue, '/venues/test', { guests: 201 });
  expect(screen.getByRole('button', { name: /Check live availability/ })).toBeDisabled();
});

test('unavailable periods do not offer a booking request', async () => {
  getVenueAvailability.mockResolvedValue({ intervals: [] });
  renderPanel();
  fireEvent.click(screen.getByRole('button', { name: /Check live availability/ }));
  expect(await screen.findByText(/not fully available/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Create event and request/ })).not.toBeInTheDocument();
});

test('checks availability before creating an event and requesting a venue', async () => {
  renderPanel();
  fireEvent.click(screen.getByRole('button', { name: /Check live availability/ }));
  const button = await screen.findByRole('button', { name: /Create event and request/ });
  expect(createVenueEvent).not.toHaveBeenCalled();
  fireEvent.click(button);
  expect(await screen.findByText(/Booking request submitted/)).toHaveTextContent('booking-id');
  expect(createVenueEvent).toHaveBeenCalledTimes(1);
  expect(requestVenueBooking).toHaveBeenCalledWith('event-id', venue.id, period.startAt);
  expect(getVenueAvailability).toHaveBeenCalledTimes(2);
});

test('keeps Event Builder visits separate from direct booking', async () => {
  renderPanel(venue, '/venues/test?eventId=local-draft');
  fireEvent.click(screen.getByRole('button', { name: /Check live availability/ }));
  expect(await screen.findByText(/requested period is available/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Create event and request/ })).not.toBeInTheDocument();
});

test('reuses the event reference when a verified booking rejection occurs', async () => {
  requestVenueBooking.mockRejectedValueOnce(Object.assign(new Error('Rejected'), { status: 400 }));
  renderPanel();
  fireEvent.click(screen.getByRole('button', { name: /Check live availability/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Create event and request/ }));
  const retry = await screen.findByRole('button', { name: /Retry venue booking/ });
  await waitFor(() => expect(retry).not.toBeDisabled());
  fireEvent.click(retry);
  expect(await screen.findByText(/Booking request submitted/)).toBeInTheDocument();
  expect(createVenueEvent).toHaveBeenCalledTimes(1);
  expect(requestVenueBooking).toHaveBeenCalledTimes(2);
});

test('does not enable a second request after an uncertain server result', async () => {
  requestVenueBooking.mockRejectedValueOnce(Object.assign(new Error('Network error'), { status: 0 }));
  renderPanel();
  fireEvent.click(screen.getByRole('button', { name: /Check live availability/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Create event and request/ }));
  expect(await screen.findByText(/server result could not be verified/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Retry venue booking/ })).not.toBeInTheDocument();
});
