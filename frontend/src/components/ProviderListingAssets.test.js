import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ProviderPackageManager, { VenueImageManager } from './ProviderListingAssets';
import { getOwnedListings } from '../services/providerDashboardApi';
import { getListingPackages, saveListingPackage, saveVenueImage } from '../services/providerListingApi';

jest.mock('../services/providerDashboardApi', () => ({ getOwnedListings: jest.fn() }));
jest.mock('../services/providerListingApi', () => ({ getListingPackages: jest.fn(), saveListingPackage: jest.fn(), setPackageActive: jest.fn(), saveVenueImage: jest.fn(), removeVenueImage: jest.fn() }));

const runProtectedRequest = (request) => request();
const listing = { id: 'listing-1', currency: 'EGP', images: [] };
beforeEach(() => {
  jest.resetAllMocks();
  getListingPackages.mockResolvedValue([]);
  getOwnedListings.mockResolvedValue({ records: [], pagination: { totalPages: 0 } });
});

test('creates a service package', async () => {
  saveListingPackage.mockResolvedValue({ id: 'package-1', name: 'Gold', price: 500, currency: 'EGP', isActive: true });
  render(<ProviderPackageManager kind="services" listing={listing} providerId="provider-1" runProtectedRequest={runProtectedRequest} />);
  fireEvent.change(await screen.findByLabelText('Package name'), { target: { value: 'Gold' } });
  fireEvent.change(screen.getByLabelText('Package price'), { target: { value: '500' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create package' }));
  expect(await screen.findByText('Package saved and submitted for approval.')).toBeInTheDocument();
  expect(saveListingPackage).toHaveBeenCalledWith('services', 'listing-1', expect.objectContaining({ name: 'Gold', price: '500' }), undefined);
});

test('adds a venue image with its alternative text', async () => {
  saveVenueImage.mockResolvedValue({ id: 'image-1', venueId: 'listing-1', url: 'https://example.com/image.jpg', altText: 'Garden', sortOrder: 0, isPrimary: false });
  render(<VenueImageManager listing={listing} runProtectedRequest={runProtectedRequest} />);
  fireEvent.change(screen.getByLabelText('Image URL'), { target: { value: 'https://example.com/image.jpg' } });
  fireEvent.change(screen.getByLabelText('Alternative text'), { target: { value: 'Garden' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add image' }));
  await waitFor(() => expect(screen.getByRole('img', { name: 'Garden' })).toBeInTheDocument());
  expect(saveVenueImage).toHaveBeenCalledWith('listing-1', expect.objectContaining({ altText: 'Garden' }), undefined);
});
