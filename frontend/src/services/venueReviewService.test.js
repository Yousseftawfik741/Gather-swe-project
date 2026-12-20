import apiRequest from './api';
import { getVenueReviews, getVenueRating } from './venueReviewService';

jest.mock('./api', () => jest.fn());

const id = '11111111-1111-4111-8111-111111111111';
const rating = { venueId: id, averageRating: 4.5, reviewCount: 2 };
const reviews = [{ id: 'review-id', rating: 5, comment: 'Great venue', user: { firstName: 'Alex' } }];

beforeEach(() => jest.resetAllMocks());

test('reads the actual backend rating and paginated reviews', async () => {
  const data = { rating, reviews, pagination: { page: 2, totalPages: 3 } };
  apiRequest.mockResolvedValue({ success: true, data });
  await expect(getVenueReviews(id, 2, 5)).resolves.toEqual(data);
  expect(apiRequest).toHaveBeenCalledWith(`/reviews/venues/${id}?page=2&limit=5`);
});

test('uses a one-item request for rating summaries', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { rating, reviews, pagination: { page: 1, totalPages: 2 } } });
  await expect(getVenueRating(id)).resolves.toEqual(rating);
  expect(apiRequest).toHaveBeenCalledWith(`/reviews/venues/${id}?page=1&limit=1`);
});

test('does not treat no reviews as a positive rating', async () => {
  const emptyRating = { ...rating, averageRating: 0, reviewCount: 0 };
  apiRequest.mockResolvedValue({ success: true, data: { rating: emptyRating, reviews: [], pagination: { page: 1, totalPages: 0 } } });
  await expect(getVenueRating(id)).resolves.toEqual(emptyRating);
});

test('rejects ratings for a different venue', async () => {
  apiRequest.mockResolvedValue({ success: true, data: {
    rating: { ...rating, venueId: '22222222-2222-4222-8222-222222222222' },
    reviews, pagination: { page: 1, totalPages: 2 }
  } });
  await expect(getVenueRating(id)).rejects.toThrow('Invalid venue review response');
});

test('rejects invalid rating and review values', async () => {
  apiRequest.mockResolvedValueOnce({ success: true, data: {
    rating: { ...rating, averageRating: 6 }, reviews, pagination: { page: 1, totalPages: 2 }
  } }).mockResolvedValueOnce({ success: true, data: {
    rating, reviews: [{ id: 'review-id', rating: 7 }], pagination: { page: 1, totalPages: 2 }
  } });
  await expect(getVenueRating(id)).rejects.toThrow('Invalid venue review response');
  await expect(getVenueReviews(id)).rejects.toThrow('Invalid venue review record');
});

test('does not request demo reviews or invalid pagination', async () => {
  await expect(getVenueReviews('venue-001')).rejects.toThrow('live marketplace venues');
  await expect(getVenueReviews(id, 0)).rejects.toThrow('Invalid review pagination');
  expect(apiRequest).not.toHaveBeenCalled();
});
