import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Venues from './Venues';
import { getVenues } from '../services/venueService';
import { getVenueRating } from '../services/venueReviewService';

jest.mock('../services/venueService', () => ({ getVenues: jest.fn() }));
jest.mock('../services/venueReviewService', () => ({ getVenueRating: jest.fn() }));

const firstId = '11111111-1111-4111-8111-111111111111';
const secondId = '22222222-2222-4222-8222-222222222222';
const thirdId = '33333333-3333-4333-8333-333333333333';
const first = {
  id: firstId, name: 'Verified Garden', description: 'A live garden', type: 'GARDEN',
  city: 'Cairo', capacity: 200, price: '10000', currency: 'EGP',
  images: [], supportedEventTypes: ['WEDDING']
};
const second = { ...first, id: secondId, name: 'Unrated Hall' };
const third = { ...first, id: thirdId, name: 'Lower Rated Venue' };

beforeEach(() => {
  jest.resetAllMocks();
  getVenues.mockResolvedValue({ venues: [first, second, third], pagination: { totalPages: 1 } });
  getVenueRating.mockImplementation(async (id) => ({
    venueId: id,
    averageRating: id === firstId ? 4.8 : id === secondId ? 0 : 3.5,
    reviewCount: id === secondId ? 0 : 2
  }));
});

function renderPage(entry = '/venues') {
  return render(<MemoryRouter initialEntries={[entry]}><Venues /></MemoryRouter>);
}

test('filters by verified live customer rating only when requested', async () => {
  renderPage();
  await screen.findByRole('heading', { name: 'Verified Garden' });
  expect(getVenueRating).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Customer rating'), { target: { value: '4.5' } });
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Unrated Hall' })).not.toBeInTheDocument());
  expect(screen.getByRole('heading', { name: 'Verified Garden' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Lower Rated Venue' })).not.toBeInTheDocument();
  expect(screen.getByText('4.80/5 (2 reviews)')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Customer rating'), { target: { value: 'any' } });
  expect(screen.getByRole('heading', { name: 'Unrated Hall' })).toBeInTheDocument();
});

test('shows failed rating checks instead of treating them as verified', async () => {
  getVenueRating.mockRejectedValue(new Error('Unavailable'));
  renderPage();
  await screen.findByRole('heading', { name: 'Verified Garden' });
  fireEvent.change(screen.getByLabelText('Customer rating'), { target: { value: '4' } });
  expect(await screen.findByRole('alert')).toHaveTextContent('Ratings for 3 venues could not be verified');
  expect(screen.getByText('0 venues found')).toBeInTheDocument();
});

test('venue card links preserve the Event Builder ID and discovery query', async () => {
  renderPage('/venues?eventId=draft-123&occasion=wedding&location=Cairo');
  const link = await screen.findByRole('link', { name: /Verified Garden/ });
  expect(link).toHaveAttribute('href', `/venues/${firstId}?eventId=draft-123&occasion=wedding&location=Cairo`);
});
