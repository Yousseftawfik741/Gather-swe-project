import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import VenueRecommendations from './VenueRecommendations';
import { getRecommendedVenueServices } from '../services/venuePlanningService';

jest.mock('../services/venuePlanningService', () => ({
  getRecommendedVenueServices: jest.fn()
}));

const venue = { provider: { id: 'provider-1' } };

function renderRecommendations() {
  return render(
    <MemoryRouter>
      <VenueRecommendations venue={venue} eventType="WEDDING" />
    </MemoryRouter>
  );
}

beforeEach(() => jest.resetAllMocks());

test('offers optional category navigation without fetching automatically', () => {
  renderRecommendations();
  expect(screen.getByRole('link', { name: 'Catering' })).toHaveAttribute('href', '/services/catering?occasion=wedding');
  expect(getRecommendedVenueServices).not.toHaveBeenCalled();
});

test('shows live recommendations without claiming they are included', async () => {
  getRecommendedVenueServices.mockResolvedValue([
    { id: 'service-1', name: 'Garden Catering', provider: { id: 'provider-1', businessName: 'Garden' }, price: '5000', currency: 'EGP' },
    { id: 'service-2', name: 'Photographer', provider: { id: 'provider-2', businessName: 'Studio' }, price: '8000', currency: 'EGP' }
  ]);
  renderRecommendations();
  fireEvent.click(screen.getByRole('button', { name: /Find matching live services/ }));
  expect(await screen.findByText('Garden Catering')).toBeInTheDocument();
  expect(screen.getByText(/Same provider; separate listing/)).toBeInTheDocument();
  expect(screen.getByText(/venue partnership not verified/)).toBeInTheDocument();
  expect(getRecommendedVenueServices).toHaveBeenCalledWith('WEDDING');
  fireEvent.click(screen.getByRole('button', { name: 'Hide recommendations' }));
  expect(screen.queryByText('Garden Catering')).not.toBeInTheDocument();
});

test('presents an empty result when no services match', async () => {
  getRecommendedVenueServices.mockResolvedValue([]);
  renderRecommendations();
  fireEvent.click(screen.getByRole('button', { name: /Find matching live services/ }));
  expect(await screen.findByText(/No live services matched/)).toBeInTheDocument();
});
