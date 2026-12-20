import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RegisteredServiceDetails from './RegisteredServiceDetails';
import { getMarketplaceService } from '../services/serviceMarketplaceApi';

jest.mock('./Navbar', () => () => null);
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: null, status: 'unauthenticated' }) }));
jest.mock('../utils/useServiceFavorites', () => () => ({ allowed: false, ids: [], pending: [], status: 'idle' }));
jest.mock('./RegisteredServiceReviews', () => () => null);
jest.mock('./Footer', () => () => null);
jest.mock('../services/serviceMarketplaceApi', () => ({
  getMarketplaceService: jest.fn()
}));

const id = '12345678-1234-1234-1234-123456789abc';
const service = {
  id,
  categoryId: 'photography',
  name: 'Live photography',
  providerName: 'Studio',
  description: 'Photography service',
  currency: 'EGP',
  startingPrice: 100,
  packages: [{ id: 'p1', name: 'Real package', description: 'Coverage', price: 250, currency: 'EGP', durationMinutes: 60 }]
};

function renderDetails() {
  return render(
    <MemoryRouter initialEntries={[`/services/photography/providers/${id}?eventId=event-1`]}>
      <Routes>
        <Route path="/services/:categoryId/providers/:providerId" element={<RegisteredServiceDetails />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  jest.resetAllMocks();
  getMarketplaceService.mockResolvedValue(service);
});

test('displays live details and active packages', async () => {
  renderDetails();
  expect(await screen.findByRole('heading', { name: service.name })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Real package' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back to marketplace' })).toHaveAttribute('href', '/services/photography?eventId=event-1');
});

test('rejects services in a different category', async () => {
  getMarketplaceService.mockResolvedValue({ ...service, categoryId: 'catering' });
  renderDetails();
  expect(await screen.findByText('This service is unavailable.')).toBeInTheDocument();
});

test('handles missing service', async () => {
  getMarketplaceService.mockResolvedValue(null);
  renderDetails();
  expect(await screen.findByText('This service is unavailable.')).toBeInTheDocument();
});
