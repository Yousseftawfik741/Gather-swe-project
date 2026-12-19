import apiRequest from './api';
import { isBackendVenueId } from './venueAdapter';

export async function getVenueReviews(venueId, page = 1, limit = 5) {
  if (!isBackendVenueId(venueId)) {
    throw new Error('Reviews are only available for live marketplace venues.');
  }
  if (!Number.isInteger(page) || page < 1 || page > 100000 ||
      !Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new Error('Invalid review pagination.');
  }

  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  const response = await apiRequest(`/reviews/venues/${encodeURIComponent(venueId)}?${params}`);
  const { rating, reviews, pagination } = response?.data || {};

  if (response?.success !== true || !Array.isArray(reviews) ||
      !rating || rating.venueId?.toLowerCase() !== venueId.toLowerCase() ||
      !Number.isInteger(rating.reviewCount) || rating.reviewCount < 0 ||
      !Number.isFinite(rating.averageRating) ||
      rating.averageRating < 0 || rating.averageRating > 5 ||
      (rating.reviewCount === 0 && rating.averageRating !== 0) ||
      (rating.reviewCount > 0 && rating.averageRating < 1) ||
      pagination?.page !== page ||
      !Number.isInteger(pagination?.totalPages) || pagination.totalPages < 0) {
    throw new Error('Invalid venue review response.');
  }

  if (reviews.some((review) => typeof review?.id !== 'string' ||
    !Number.isInteger(review.rating) || review.rating < 1 || review.rating > 5 ||
    (review.comment != null && typeof review.comment !== 'string'))) {
    throw new Error('Invalid venue review record.');
  }

  return { rating, reviews, pagination };
}

export async function getVenueRating(venueId) {
  const { rating } = await getVenueReviews(venueId, 1, 1);
  return rating;
}
