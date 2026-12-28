import apiRequest from './api';

export async function submitBookingReview(bookingId, rating, comment = '') {
  if (typeof bookingId !== 'string' || !bookingId.trim()) {
    throw new Error('Invalid booking reference.');
  }

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error('Choose a rating from 1 to 5.');
  }

  const text = comment.trim();

  if (text.length > 2000) {
    throw new Error('Your comment must not exceed 2000 characters.');
  }

  const response = await apiRequest(
    `/reviews/bookings/${encodeURIComponent(bookingId)}`,
    {
      method: 'POST',
      body: text ? { rating, comment: text } : { rating }
    }
  );

  const review = response?.data?.review;

  if (
    response?.success !== true ||
    review?.bookingId !== bookingId ||
    review.rating !== rating
  ) {
    throw new Error('Your review could not be confirmed. Refresh before retrying.');
  }

  return review;
}
