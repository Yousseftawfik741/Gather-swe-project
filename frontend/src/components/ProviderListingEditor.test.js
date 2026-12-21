import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ProviderListingEditor from './ProviderListingEditor';
import { saveListing } from '../services/providerListingApi';

jest.mock('../services/providerListingApi', () => ({ ...jest.requireActual('../services/providerListingApi'), saveListing: jest.fn() }));

const runProtectedRequest = (request) => request();
const onSaved = jest.fn();
const onCancel = jest.fn();

beforeEach(() => { jest.resetAllMocks(); saveListing.mockResolvedValue({ id: 'service-1', name: 'Music Studio' }); });

function renderEditor(kind, listing) {
  render(<ProviderListingEditor kind={kind} listing={listing} providerId="provider-1" runProtectedRequest={runProtectedRequest} onSaved={onSaved} onCancel={onCancel} />);
}

function field(label, value) { fireEvent.change(screen.getByLabelText(label), { target: { value } }); }

test('creates a service with independent category and supported occasion', async () => {
  renderEditor('services');
  field('Listing name', 'Music Studio');
  field('Description', 'Live music');
  field('Starting price', '1500');
  field('Service category', 'ENTERTAINMENT');
  fireEvent.click(screen.getByLabelText('Wedding'));
  fireEvent.click(screen.getByRole('button', { name: 'Create listing' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ id: 'service-1', name: 'Music Studio' }));
  expect(saveListing).toHaveBeenCalledWith('services', 'provider-1', expect.objectContaining({ name: 'Music Studio', category: 'ENTERTAINMENT', supportedEventTypes: ['WEDDING'] }), undefined);
});

test('prefills venue data for editing', async () => {
  renderEditor('venues', { id: 'venue-1', name: 'Garden', description: 'Outdoor venue', type: 'GARDEN', city: 'Cairo', address: 'Garden Street', capacity: 200, price: '5000', currency: 'EGP', supportedEventTypes: ['WEDDING'] });
  expect(screen.getByLabelText('Listing name')).toHaveValue('Garden');
  expect(screen.getByLabelText('Guest capacity')).toHaveValue(200);
  field('Guest capacity', '300');
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(saveListing).toHaveBeenCalledWith('venues', 'provider-1', expect.objectContaining({ capacity: '300' }), 'venue-1'));
});

test('prevents repeated create when outcome is uncertain', async () => {
  saveListing.mockRejectedValue({ status: 0 });
  renderEditor('services');
  fireEvent.click(screen.getByRole('button', { name: 'Create listing' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Creation could not be confirmed');
  expect(screen.getByRole('button', { name: 'Create listing' })).toBeDisabled();
});
