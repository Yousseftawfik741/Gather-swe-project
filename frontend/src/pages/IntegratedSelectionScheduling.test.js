import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { IntegratedEventBuilder, IntegratedEventDashboard } from './IntegratedEvents';
import apiRequest from '../services/api';
import { getVenues } from '../services/venueService';
import { getMarketplaceServices } from '../services/serviceMarketplaceApi';

jest.mock('../services/api');
jest.mock('../services/venueService');
jest.mock('../services/serviceMarketplaceApi');
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'customer-one', role: 'CUSTOMER' } }) }));
jest.mock('../components/Navbar', () => () => null);
jest.mock('../components/Footer', () => () => null);

const eventId = '4f55c859-2938-47f9-838b-96c84842cb09';
const path = '/events/' + eventId;
const startDate = '2027-01-06T12:00:00.000Z';
const event = { id: eventId, title: 'Schedule test', type: 'WEDDING', startDate, timeZone: 'Africa/Cairo', status: 'PLANNED', city: 'Cairo' };
const venueId = 'venue-one';
const selectionId = 'selection-one';
let selections;
const ok = data => Promise.resolve({ success: true, data });

beforeEach(() => {
  jest.resetAllMocks();
  selections = [];
  getVenues.mockResolvedValue({ venues: [{ id: venueId, name: 'Test Ballroom', city: 'Cairo', price: 85000, currency: 'EGP' }], pagination: { totalPages: 1 } });
  getMarketplaceServices.mockResolvedValue([{ name: 'Photography', supportedEventTypes: ['WEDDING'], packages: [{ id: 'service-one', name: 'Basic', price: 500, currency: 'EGP' }] }]);
  apiRequest.mockImplementation((endpoint, options) => {
    if (endpoint === path) return ok(event);
    if (endpoint === '/venues/' + venueId + '/packages') return ok([{ id: 'bundle-one', name: 'Bundle', price: 90000, currency: 'EGP' }]);
    if (endpoint === path + '/checklist') return ok([]);
    if (endpoint === path + '/review') {
      const missing = selections.some(row => !row.scheduledAt || ((row.venueId || row.venuePackageId) && row.scheduledAt !== startDate));
      return ok({ currentTotal: 85000, currency: 'EGP', warnings: missing ? ['Selection requires a schedule'] : [], selectionIds: selections.map(row => row.id), canSubmit: !missing });
    }
    if (endpoint === path + '/selections' && options?.method === 'POST') {
      const row = { id: selectionId, status: 'SELECTED', ...options.body };
      selections = [...selections, row];
      return ok(row);
    }
    if (endpoint === path + '/selections') return ok(selections);
    if (endpoint === path + '/selections/' + selectionId && options?.method === 'PATCH') {
      selections = selections.map(row => ({ ...row, ...options.body }));
      return ok(selections[0]);
    }
    return Promise.reject(new Error('Unexpected API request: ' + endpoint));
  });
});

function openBuilder(step) {
  render(<MemoryRouter initialEntries={['/event-builder?eventId=' + eventId + '&step=' + step]}><IntegratedEventBuilder /></MemoryRouter>);
}

function openDashboard() {
  render(<MemoryRouter initialEntries={['/my-events/' + eventId + '/dashboard']}><Routes><Route path="/my-events/:eventId/dashboard" element={<IntegratedEventDashboard />} /></Routes></MemoryRouter>);
}

test.each([false, true])('venue selection sends the exact event start date (bundle: %s)', async bundle => {
  openBuilder(1);
  await screen.findByRole('option', { name: /Test Ballroom/ });
  fireEvent.change(screen.getByLabelText('Available venues'), { target: { value: venueId } });
  await screen.findByRole('option', { name: /Bundle/ });
  if (bundle) fireEvent.change(screen.getByLabelText('Venue package (optional)'), { target: { value: 'bundle-one' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add selection' }));
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(path + '/selections', {
    method: 'POST', body: { ...(bundle ? { venuePackageId: 'bundle-one' } : { venueId }), scheduledAt: startDate }
  }));
  await screen.findByText('Selection saved.');
});

test('service selection sends the chosen device-local time as an ISO timestamp', async () => {
  openBuilder(2);
  await screen.findByRole('option', { name: /Photography/ });
  fireEvent.change(screen.getByLabelText('Available service packages'), { target: { value: 'service-one' } });
  fireEvent.change(screen.getByLabelText('Service date and time'), { target: { value: '2027-01-06T15:30' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add selection' }));
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(path + '/selections', {
    method: 'POST', body: { servicePackageId: 'service-one', scheduledAt: new Date('2027-01-06T15:30').toISOString() }
  }));
});

test.each([null, '2027-01-06T11:00:00.000Z'])('review repairs an unset or stale venue schedule: %s', async scheduledAt => {
  selections = [{ id: selectionId, venueId, status: 'SELECTED', estimatedPrice: 85000, currency: 'EGP', scheduledAt }];
  openDashboard();
  expect(await screen.findByRole('button', { name: 'Submit booking requests' })).toBeDisabled();
  fireEvent.click(await screen.findByRole('button', { name: 'Use event start time' }));
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(path + '/selections/' + selectionId, {
    method: 'PATCH', body: { scheduledAt: startDate }
  }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit booking requests' })).toBeEnabled());
});

test('review provides scheduling for an existing service with no schedule', async () => {
  selections = [{ id: selectionId, servicePackageId: 'service-one', status: 'SELECTED', estimatedPrice: 500, currency: 'EGP', scheduledAt: null }];
  openDashboard();
  await screen.findByLabelText('Service date and time');
  fireEvent.click(screen.getByRole('button', { name: 'Save schedule' }));
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(path + '/selections/' + selectionId, {
    method: 'PATCH', body: { scheduledAt: startDate }
  }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit booking requests' })).toBeEnabled());
});
