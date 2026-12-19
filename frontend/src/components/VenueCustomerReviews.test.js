import { render, screen, fireEvent } from '@testing-library/react';
import VenueCustomerReviews from './VenueCustomerReviews';
import { getVenueReviews } from '../services/venueReviewService';

jest.mock('../services/venueReviewService', () => ({ getVenueReviews: jest.fn() }));

const venue = { id: '11111111-1111-4111-8111-111111111111' };
const rating = { venueId: venue.id, averageRating: 4.5, reviewCount: 2 };

beforeEach(() => jest.resetAllMocks());

test('does not request or fabricate demo venue reviews', () => {
  render(<VenueCustomerReviews venue={{ id: 'venue-001' }} />);
  expect(screen.getByText(/Verified customer reviews are not available/)).toBeInTheDocument();
  expect(getVenueReviews).not.toHaveBeenCalled();
});

test('loads real ratings and review comments on explicit request', async () => {
  getVenueReviews.mockResolvedValue({
    rating, reviews: [{ id: 'review-1', rating: 5, comment: 'Lovely garden', user: { firstName: 'Alex', lastName: 'Example' } }],
    pagination: { page: 1, totalPages: 1 }
  });
  render(<VenueCustomerReviews venue={venue} />);
  expect(getVenueReviews).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Load customer reviews' }));
  expect(await screen.findByText('Lovely garden')).toBeInTheDocument();
  expect(screen.getByText('4.50/5 from 2 customer reviews')).toBeInTheDocument();
  expect(screen.queryByText('Example')).not.toBeInTheDocument();
});

test('supports empty reviews', async () => {
  getVenueReviews.mockResolvedValue({
    rating: { ...rating, averageRating: 0, reviewCount: 0 }, reviews: [],
    pagination: { page: 1, totalPages: 0 }
  });
  render(<VenueCustomerReviews venue={venue} />);
  fireEvent.click(screen.getByRole('button', { name: 'Load customer reviews' }));
  expect(await screen.findByText('No customer reviews yet.')).toBeInTheDocument();
});

test('retries a failed request', async () => {
  getVenueReviews.mockRejectedValueOnce(new Error('Network unavailable')).mockResolvedValueOnce({
    rating, reviews: [], pagination: { page: 1, totalPages: 1 }
  });
  render(<VenueCustomerReviews venue={venue} />);
  fireEvent.click(screen.getByRole('button', { name: 'Load customer reviews' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Retry loading reviews' }));
  expect(await screen.findByText('4.50/5 from 2 customer reviews')).toBeInTheDocument();
});

test('navigates between real review pages', async () => {
  getVenueReviews.mockResolvedValueOnce({ rating, reviews: [], pagination: { page: 1, totalPages: 2 } })
    .mockResolvedValueOnce({ rating, reviews: [{ id: 'review-2', rating: 4, comment: 'Second page' }], pagination: { page: 2, totalPages: 2 } });
  render(<VenueCustomerReviews venue={venue} />);
  fireEvent.click(screen.getByRole('button', { name: 'Load customer reviews' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Next reviews' }));
  expect(await screen.findByText('Second page')).toBeInTheDocument();
  expect(getVenueReviews).toHaveBeenLastCalledWith(venue.id, 2);
  expect(screen.getByRole('button', { name: 'Next reviews' })).toBeDisabled();
});
