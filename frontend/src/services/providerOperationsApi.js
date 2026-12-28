import apiRequest, { ApiError } from './api';
import { BOOKING_STATUSES } from './providerDashboardApi';

function invalid(message) { throw new ApiError(message, 400); }
function data(response) {
  if (response?.success !== true || response.data == null) throw new ApiError('The server response could not be verified.', 0);
  return response.data;
}
function idPath(id) {
  if (typeof id !== 'string' || !id) invalid('Missing record identifier.');
  return encodeURIComponent(id);
}
function paginationValid(pagination) {
  return ['page', 'limit', 'total', 'totalPages'].every((key) => Number.isSafeInteger(pagination?.[key]) && pagination[key] >= 0);
}
function bookingValid(booking, providerId) {
  return booking && typeof booking.id === 'string' && BOOKING_STATUSES.includes(booking.status) &&
    (booking.venue?.providerId === providerId || booking.servicePackage?.service?.providerId === providerId);
}
export async function getProviderBookings(providerId, signal) {
  const records = data(await apiRequest('/bookings/provider', { signal })).bookings;
  if (!Array.isArray(records) || records.some((booking) => !bookingValid(booking, providerId))) throw new ApiError('Booking ownership could not be verified.', 0);
  return records;
}
export async function decideBooking(bookingId, status) {
  if (!['CONFIRMED', 'REJECTED'].includes(status)) invalid('Invalid booking decision.');
  const booking = data(await apiRequest(`/bookings/provider/${idPath(bookingId)}/decision`, { method: 'PATCH', body: { status } })).booking;
  if (booking?.id !== bookingId || booking.status !== status) throw new ApiError('Booking decision could not be confirmed.', 0);
  return booking;
}
export async function completeBooking(bookingId) {
  const booking = data(await apiRequest(`/bookings/provider/${idPath(bookingId)}/complete`, { method: 'PATCH' })).booking;
  if (booking?.id !== bookingId || booking.status !== 'COMPLETED') throw new ApiError('Booking completion could not be confirmed.', 0);
  return booking;
}
export async function decideCancellation(cancellationId, bookingId, status, response) {
  if (!['COMPLETED', 'PROVIDER_REJECTED'].includes(status)) invalid('Invalid cancellation decision.');
  const providerResponse = String(response || '').trim();
  if (providerResponse.length > 1000) invalid('Response must not exceed 1000 characters.');
  const cancellation = data(await apiRequest(`/bookings/cancellations/${idPath(cancellationId)}/decision`, { method: 'PATCH', body: { status, ...(providerResponse ? { providerResponse } : {}) } })).cancellation;
  if (cancellation?.id !== cancellationId || cancellation.bookingId !== bookingId || cancellation.status !== status) throw new ApiError('Cancellation decision could not be confirmed.', 0);
  return cancellation;
}
export async function getProviderListingReviews(kind, listingId, page = 1, signal) {
  if (!['venues', 'services'].includes(kind)) invalid('Invalid listing type.');
  const result = data(await apiRequest(`/reviews/${kind}/${idPath(listingId)}?page=${page}&limit=10`, { signal }));
  if (!Array.isArray(result.reviews) || !paginationValid(result.pagination) ||
      result.rating?.[kind === 'venues' ? 'venueId' : 'serviceId'] !== listingId ||
      !Number.isFinite(result.rating.averageRating) || !Number.isSafeInteger(result.rating.reviewCount) ||
      result.reviews.some((review) => typeof review.id !== 'string' || !Number.isInteger(review.rating) || review.rating < 1 || review.rating > 5)) {
    throw new ApiError('Review response could not be verified.', 0);
  }
  return result;
}
export async function getNotifications(userId, page = 1, unread = false, signal) {
  const query = new URLSearchParams({ page: String(page), limit: '20' });
  if (unread) query.set('isRead', 'false');
  const result = data(await apiRequest('/notifications?' + query, { signal }));
  if (!Array.isArray(result.notifications) || !paginationValid(result.pagination) || result.notifications.some((item) => item.userId !== userId || typeof item.id !== 'string' || typeof item.isRead !== 'boolean')) throw new ApiError('Notification ownership could not be verified.', 0);
  return result;
}
export async function getUnreadNotificationCount(signal) {
  const result = data(await apiRequest('/notifications/unread-count', { signal }));
  if (!Number.isSafeInteger(result.count) || result.count < 0) throw new ApiError('Invalid unread count.', 0);
  return result.count;
}
export async function markNotificationRead(userId, id) {
  const notification = data(await apiRequest(`/notifications/${idPath(id)}/read`, { method: 'PATCH' })).notification;
  if (notification?.id !== id || notification.userId !== userId || notification.isRead !== true) throw new ApiError('Notification update could not be verified.', 0);
  return notification;
}
export async function markAllNotificationsRead() {
  const result = data(await apiRequest('/notifications/read-all', { method: 'PATCH' }));
  if (!Number.isSafeInteger(result.updatedCount) || result.updatedCount < 0) throw new ApiError('Notification update could not be verified.', 0);
  return result.updatedCount;
}
