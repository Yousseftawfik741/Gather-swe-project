import apiRequest from './api';
import { submitBookingReview } from './customerReviewService';

jest.mock('./api', () => ({ __esModule: true, default: jest.fn() }));

const bookingId = '550e8400-e29b-41d4-a716-446655440000';

beforeEach(() => jest.resetAllMocks());

test('sends the rating and trimmed comment', async () => {
  apiRequest.mockResolvedValue({
    success: true,
    data: { review: { id: 'r1', bookingId, rating: 4 } }
  });

  await submitBookingReview(bookingId, 4, '  Lovely place  ');

  expect(apiRequest).toHaveBeenCalledWith(`/reviews/bookings/${bookingId}`, {
    method: 'POST',
    body: { rating: 4, comment: 'Lovely place' }
  });
});

test('leaves out an empty comment', async () => {
  apiRequest.mockResolvedValue({
    success: true,
    data: { review: { id: 'r1', bookingId, rating: 5 } }
  });

  await submitBookingReview(bookingId, 5, '   ');

  expect(apiRequest.mock.calls[0][1].body).toEqual({ rating: 5 });
});

test.each([0, 6, 2.5, undefined])('refuses the rating %s', async (rating) => {
  await expect(submitBookingReview(bookingId, rating)).rejects.toThrow(
    'Choose a rating from 1 to 5.'
  );
  expect(apiRequest).not.toHaveBeenCalled();
});

test('refuses a comment that is too long', async () => {
  await expect(
    submitBookingReview(bookingId, 5, 'a'.repeat(2001))
  ).rejects.toThrow('must not exceed 2000 characters');
  expect(apiRequest).not.toHaveBeenCalled();
});

test('rejects a response for another booking', async () => {
  apiRequest.mockResolvedValue({
    success: true,
    data: { review: { id: 'r1', bookingId: 'other', rating: 5 } }
  });

  await expect(submitBookingReview(bookingId, 5)).rejects.toThrow(
    'could not be confirmed'
  );
});
