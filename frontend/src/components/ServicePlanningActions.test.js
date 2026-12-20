import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ServicePlanningActions from './ServicePlanningActions';
import { useAuth } from '../context/AuthContext';
import { getServiceAvailability, listServicePlanningTargets, addServicePackageToEvent, createServiceOnlyEvent, requestServiceBooking } from '../services/servicePlanningApi';

jest.mock('../context/AuthContext');
jest.mock('../services/servicePlanningApi', () => ({
  ...jest.requireActual('../services/servicePlanningApi'),
  getServiceAvailability: jest.fn(),
  listServicePlanningTargets: jest.fn(),
  addServicePackageToEvent: jest.fn(),
  createServiceOnlyEvent: jest.fn(),
  requestServiceBooking: jest.fn()
}));

const service = {
  id: 's', name: 'Photography', supportedEventTypes: ['WEDDING'],
  packages: [{ id: 'p', name: 'Premium', price: 1200, currency: 'EGP', durationMinutes: 120 }]
};

function page(url = '/services/photography/providers/s') {
  render(<MemoryRouter initialEntries={[url]}><ServicePlanningActions service={service} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Select Premium' }));
}

beforeEach(() => {
  jest.resetAllMocks();
  useAuth.mockReturnValue({ user: { id: 'u', role: 'CUSTOMER' }, status: 'authenticated' });
  listServicePlanningTargets.mockResolvedValue([{ id: 'e', kind: 'event', title: 'My wedding', currency: 'EGP', type: 'WEDDING' }]);
  getServiceAvailability.mockResolvedValue({ available: true });
  addServicePackageToEvent.mockResolvedValue({ id: 'selection' });
  createServiceOnlyEvent.mockResolvedValue({ id: 'new-event' });
  requestServiceBooking.mockResolvedValue({ id: 'booking', status: 'PENDING' });
});

test('displays package selection and blocks guest booking', () => {
  useAuth.mockReturnValue({ user: null, status: 'unauthenticated' });
  page();
  expect(screen.getByText(/Sign in with a customer account/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Request service booking' })).not.toBeInTheDocument();
});

test('adds the selected package to an existing event', async () => {
  page('/services/photography/providers/s?eventId=e');
  await waitFor(() => expect(screen.getByLabelText('Saved event or draft')).toHaveValue('event:e'));
  fireEvent.click(screen.getByRole('button', { name: 'Add to Event' }));
  expect(await screen.findByText(/Package added to server event or draft/)).toBeInTheDocument();
  expect(addServicePackageToEvent).toHaveBeenCalledWith(expect.objectContaining({ id: 'e' }), 'p', undefined);
  expect(requestServiceBooking).not.toHaveBeenCalled();
});

test('submits an independent booking after availability verification', async () => {
  page();
  fireEvent.change(screen.getByLabelText('Scheduled date and time'), { target: { value: '2099-01-01T10:00' } });
  fireEvent.change(screen.getByLabelText('Event type'), { target: { value: 'WEDDING' } });
  fireEvent.click(screen.getByRole('button', { name: 'Check service availability' }));
  await screen.findByText(/Service is available for the selected period/);
  fireEvent.click(screen.getByRole('button', { name: 'Request service booking' }));
  expect(await screen.findByText(/Booking request submitted/)).toBeInTheDocument();
  expect(requestServiceBooking).toHaveBeenCalledWith('new-event', 'p', expect.any(String));
});
