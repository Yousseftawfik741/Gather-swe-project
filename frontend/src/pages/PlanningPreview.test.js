import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { IntegratedEventBuilder } from './IntegratedEvents';
import { getVenues } from '../services/venueService';
import { getMarketplaceServices } from '../services/serviceMarketplaceApi';
import { addSelection, findWorkspaceEvent, saveWorkspaceEvent, completeWorkspaceDraft, requestData } from '../services/eventWorkspaceApi';

jest.mock('../components/Navbar', () => () => null);
jest.mock('../components/Footer', () => () => null);
jest.mock('../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../services/venueService', () => ({ getVenues: jest.fn() }));
jest.mock('../services/serviceMarketplaceApi', () => ({ getMarketplaceServices: jest.fn() }));
jest.mock('../services/eventWorkspaceApi', () => ({
  ...jest.requireActual('../services/eventWorkspaceApi'),
  addSelection: jest.fn(),
  findWorkspaceEvent: jest.fn(),
  saveWorkspaceEvent: jest.fn(),
  completeWorkspaceDraft: jest.fn(),
  requestData: jest.fn()
}));

function open(role, path = '/event-builder?type=WEDDING') {
  useAuth.mockReturnValue({ user: { id: 'test-user', role } });
  return render(<MemoryRouter initialEntries={[path]}><IntegratedEventBuilder /></MemoryRouter>);
}

beforeEach(() => {
  jest.clearAllMocks();
  getVenues.mockResolvedValue({ venues: [{ id: 'venue-one', name: 'Preview Garden', city: 'Cairo', price: 1000, currency: 'EGP' }], pagination: { totalPages: 1 } });
  getMarketplaceServices.mockResolvedValue([{ name: 'Photography', supportedEventTypes: ['WEDDING'], packages: [{ id: 'service-one', name: 'Basic', price: 500, currency: 'EGP' }] }]);
  requestData.mockResolvedValue([]);
});

test.each(['ADMIN', 'PROVIDER'])('%s can explore all six steps without writing customer data', async role => {
  open(role);
  expect(screen.getByRole('heading', { name: 'Planning preview' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Sample wedding' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('option', { name: /Preview Garden/ });
  fireEvent.change(screen.getByLabelText('Available venues'), { target: { value: 'venue-one' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add to preview' }));
  expect(screen.getByText(/Selected: Preview Garden/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('option', { name: /Photography/ });
  fireEvent.change(screen.getByLabelText('Available service packages'), { target: { value: 'service-one' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add to preview' }));
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByText(/Preview total:/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.change(screen.getByLabelText('Sample guest name'), { target: { value: 'Sample guest' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add sample guest' }));
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByRole('heading', { name: 'Sample wedding' })).toBeInTheDocument();
  expect(screen.getByText('Service packages: 1')).toBeInTheDocument();
  expect(screen.getByText('Sample guests: 1')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Finish preview' })).toBeInTheDocument();
  expect(addSelection).not.toHaveBeenCalled();
  expect(saveWorkspaceEvent).not.toHaveBeenCalled();
  expect(findWorkspaceEvent).not.toHaveBeenCalled();
  expect(completeWorkspaceDraft).not.toHaveBeenCalled();
  expect(requestData.mock.calls.every(([path, options]) => path === '/venues/venue-one/packages' && !options?.method)).toBe(true);
});

test.each(['ADMIN', 'PROVIDER'])('%s cannot open an existing customer event in preview', role => {
  open(role, '/event-builder?eventId=00000000-0000-4000-8000-000000000001');
  expect(screen.getByRole('alert')).toHaveTextContent('Existing customer events cannot be opened');
  expect(findWorkspaceEvent).not.toHaveBeenCalled();
  expect(requestData).not.toHaveBeenCalled();
});

test('customers still receive the standard event builder', async () => {
  open('CUSTOMER');
  expect(await screen.findByRole('heading', { name: 'Plan your event' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save draft' })).toBeInTheDocument();
});
