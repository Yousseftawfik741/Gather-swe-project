import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RegisteredServiceMarketplace from './RegisteredServiceMarketplace';
import { getMarketplaceServices } from '../services/serviceMarketplaceApi';
import { enrichRegisteredServices } from '../services/serviceCustomerApi';
import useServiceFavorites from '../utils/useServiceFavorites';

jest.mock('../services/serviceCustomerApi', () => ({ enrichRegisteredServices: jest.fn() }));
jest.mock('../utils/useServiceFavorites');

jest.mock('../services/serviceMarketplaceApi', () => ({
  getMarketplaceServices: jest.fn()
}));

const record = {
  id: '12345678-1234-1234-1234-123456789abc',
  name: 'Studio Photography',
  providerName: 'Registered Studio',
  description: 'Wedding photography',
  startingPrice: 1000,
  currency: 'EGP'
};

function renderPage(filters = {}) {
  return render(
    <MemoryRouter initialEntries={['/services/photography?occasion=wedding&eventId=example']}>
      <RegisteredServiceMarketplace categoryId="photography" occasion="wedding" filters={filters} />
    </MemoryRouter>
  );
}

beforeEach(() => {
  jest.resetAllMocks();
  getMarketplaceServices.mockResolvedValue([record]);
  enrichRegisteredServices.mockImplementation(async (records) => records.map((item) => ({ ...item, location: 'Giza', rating: 4.8, reviewCount: 5 })));
  useServiceFavorites.mockReturnValue({ allowed: false, ids: [], pending: [], status: 'idle' });
});

test('renders registered services and real prices', async () => {
  renderPage();
  expect(await screen.findByText(record.name)).toBeInTheDocument();
  expect(screen.getByText(record.providerName)).toBeInTheDocument();
  expect(screen.getByText('EGP 1,000')).toBeInTheDocument();
});

test('preserves occasion and event ID in service links', async () => {
  renderPage();
  expect(await screen.findByRole('link', { name: 'View service Studio Photography' }))
    .toHaveAttribute('href', `/services/photography/providers/${record.id}?occasion=wedding&eventId=example`);
});

test('applies maximum price', async () => {
  renderPage({ maxPrice: '500' });
  expect(await screen.findByText(/No registered services match/)).toBeInTheDocument();
});

test('does not claim unknown location matches', async () => {
  renderPage({ location: 'Cairo' });
  expect(await screen.findByText(/No registered services match/)).toBeInTheDocument();
  expect(screen.queryByText(record.name)).not.toBeInTheDocument();
});

test('retries after API failure', async () => {
  getMarketplaceServices.mockRejectedValueOnce(new Error('Unavailable'));
  renderPage();
  expect(await screen.findByRole('alert')).toHaveTextContent('Registered services could not be loaded');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText(record.name)).toBeInTheDocument();
});

test('shows loading while awaiting results', () => {
  getMarketplaceServices.mockReturnValue(new Promise(() => {}));
  renderPage();
  expect(screen.getByRole('status')).toHaveTextContent('Loading registered services');
});

test('filters by actual provider address', async () => {
  renderPage({ location: 'Giza' });
  expect(await screen.findByText(record.name)).toBeInTheDocument();
  expect(screen.getByText('Giza')).toBeInTheDocument();
});

test('shows real ratings and review count', async () => {
  renderPage();
  expect(await screen.findByText('4.8 / 5 (5 reviews)')).toBeInTheDocument();
});

test('shows favorites and triggers customer mutation', async () => {
  const toggle = jest.fn();
  useServiceFavorites.mockReturnValue({ allowed: true, ids: [], pending: [], status: 'ready', toggle });
  renderPage();
  fireEvent.click(await screen.findByRole('button', { name: 'Save Studio Photography to favorites' }));
  expect(toggle).toHaveBeenCalledWith(record.id);
});
