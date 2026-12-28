import apiRequest from './api';
import { getProviderBookings, decideBooking, completeBooking, decideCancellation, getProviderListingReviews, getNotifications, getUnreadNotificationCount, markNotificationRead, markAllNotificationsRead } from './providerOperationsApi';

jest.mock('./api', () => ({ ...jest.requireActual('./api'), __esModule: true, default: jest.fn() }));

const booking = { id: 'b1', status: 'PENDING', venue: { providerId: 'p1' } };
const pagination = { page: 1, limit: 20, total: 1, totalPages: 1 };
beforeEach(() => jest.resetAllMocks());

test('loads bookings owned by provider', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { bookings: [booking] } });
  await expect(getProviderBookings('p1')).resolves.toEqual([booking]);
});
test('rejects bookings owned by another provider', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { bookings: [booking] } });
  await expect(getProviderBookings('p2')).rejects.toThrow('ownership');
});
test('sends booking acceptance decision', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { booking: { id: 'b1', status: 'CONFIRMED' } } });
  await decideBooking('b1', 'CONFIRMED');
  expect(apiRequest).toHaveBeenCalledWith('/bookings/provider/b1/decision', { method: 'PATCH', body: { status: 'CONFIRMED' } });
});
test('rejects unsupported status', async () => {
  await expect(decideBooking('b1', 'COMPLETED')).rejects.toThrow('Invalid');
  expect(apiRequest).not.toHaveBeenCalled();
});
test('marks a booking as completed', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { booking: { id: 'b1', status: 'COMPLETED' } } });
  await completeBooking('b1');
  expect(apiRequest).toHaveBeenCalledWith('/bookings/provider/b1/complete', { method: 'PATCH' });
});
test('rejects an unconfirmed booking completion', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { booking: { id: 'b1', status: 'CONFIRMED' } } });
  await expect(completeBooking('b1')).rejects.toThrow('could not be confirmed');
});
test('sends cancellation approval with response', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { cancellation: { id: 'c1', bookingId: 'b1', status: 'COMPLETED' } } });
  await decideCancellation('c1', 'b1', 'COMPLETED', 'Approved');
  expect(apiRequest).toHaveBeenCalledWith('/bookings/cancellations/c1/decision', { method: 'PATCH', body: { status: 'COMPLETED', providerResponse: 'Approved' } });
});
test('loads listing rating statistics', async () => {
  const result = { reviews: [{ id: 'r1', rating: 5 }], pagination, rating: { venueId: 'v1', averageRating: 5, reviewCount: 1 } };
  apiRequest.mockResolvedValue({ success: true, data: result });
  await expect(getProviderListingReviews('venues', 'v1')).resolves.toEqual(result);
});
test('loads scoped unread notifications and count', async () => {
  const result = { notifications: [{ id: 'n1', userId: 'u1', isRead: false }], pagination };
  apiRequest.mockResolvedValueOnce({ success: true, data: result }).mockResolvedValueOnce({ success: true, data: { count: 1 } });
  await expect(getNotifications('u1', 1, true)).resolves.toEqual(result);
  await expect(getUnreadNotificationCount()).resolves.toEqual(1);
  expect(apiRequest).toHaveBeenCalledWith('/notifications?page=1&limit=20&isRead=false', expect.any(Object));
});
test('marks notifications read', async () => {
  apiRequest.mockResolvedValueOnce({ success: true, data: { notification: { id: 'n1', userId: 'u1', isRead: true } } }).mockResolvedValueOnce({ success: true, data: { updatedCount: 2 } });
  await markNotificationRead('u1', 'n1');
  await expect(markAllNotificationsRead()).resolves.toEqual(2);
  expect(apiRequest).toHaveBeenCalledWith('/notifications/n1/read', { method: 'PATCH' });
  expect(apiRequest).toHaveBeenCalledWith('/notifications/read-all', { method: 'PATCH' });
});
