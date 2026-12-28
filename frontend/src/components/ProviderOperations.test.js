import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ProviderBookings, ProviderReviews, WorkspaceNotifications } from './ProviderOperations';
import { getProviderBookings, decideBooking, completeBooking, decideCancellation, getProviderListingReviews, getNotifications, getUnreadNotificationCount, markNotificationRead } from '../services/providerOperationsApi';

jest.mock('../services/providerOperationsApi', () => ({ getProviderBookings: jest.fn(), decideBooking: jest.fn(), completeBooking: jest.fn(), decideCancellation: jest.fn(), getProviderListingReviews: jest.fn(), getNotifications: jest.fn(), getUnreadNotificationCount: jest.fn(), markNotificationRead: jest.fn(), markAllNotificationsRead: jest.fn() }));

const runProtectedRequest = (request) => request();
const booking = { id: 'b1', status: 'PENDING', event: { title: 'Wedding' }, venue: { name: 'Garden' }, totalPrice: '500', currency: 'EGP', cancellations: [] };
const pagination = { page: 1, totalPages: 1, total: 1, limit: 20 };
beforeEach(() => jest.resetAllMocks());

test('accepts a pending booking only after confirmation', async () => {
  getProviderBookings.mockResolvedValue([booking]);
  decideBooking.mockResolvedValue({ id: 'b1', status: 'CONFIRMED' });
  render(<ProviderBookings providerId="p1" runProtectedRequest={runProtectedRequest} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Accept booking' }));
  expect(decideBooking).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decision' }));
  expect(await screen.findByText('Decision saved.')).toBeInTheDocument();
  expect(decideBooking).toHaveBeenCalledWith('b1', 'CONFIRMED');
});
test('completes a past confirmed booking only after confirmation', async () => {
  getProviderBookings.mockResolvedValue([{ ...booking, status: 'CONFIRMED', scheduledAt: '2020-01-01T10:00:00Z' }]);
  completeBooking.mockResolvedValue({ id: 'b1', status: 'COMPLETED' });
  render(<ProviderBookings providerId="p1" runProtectedRequest={runProtectedRequest} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Mark as completed' }));
  expect(completeBooking).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decision' }));
  expect(await screen.findByText('Decision saved.')).toBeInTheDocument();
  expect(completeBooking).toHaveBeenCalledWith('b1');
  expect(decideBooking).not.toHaveBeenCalled();
});
test('does not offer completion before the booking date', async () => {
  getProviderBookings.mockResolvedValue([{ ...booking, status: 'CONFIRMED', scheduledAt: '2999-01-01T10:00:00Z' }]);
  render(<ProviderBookings providerId="p1" runProtectedRequest={runProtectedRequest} />);
  expect(await screen.findByText('Garden')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Mark as completed' })).not.toBeInTheDocument();
});
test('approves a cancellation with optional response', async () => {
  getProviderBookings.mockResolvedValue([{ ...booking, status: 'CANCELLATION_REQUESTED', cancellations: [{ id: 'c1', status: 'REQUESTED', reason: 'Changed plans' }] }]);
  decideCancellation.mockResolvedValue({ id: 'c1', status: 'COMPLETED' });
  render(<ProviderBookings providerId="p1" runProtectedRequest={runProtectedRequest} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Approve cancellation' }));
  fireEvent.change(screen.getByLabelText('Response (optional)'), { target: { value: 'Approved' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm decision' }));
  await waitFor(() => expect(decideCancellation).toHaveBeenCalledWith('c1', 'b1', 'COMPLETED', 'Approved'));
});
test('views listing reviews', async () => {
  getProviderListingReviews.mockResolvedValue({ reviews: [{ id: 'r1', rating: 5, comment: 'Excellent venue' }], pagination, rating: { averageRating: 5, reviewCount: 1 } });
  render(<ProviderReviews kind="venues" listing={{ id: 'v1' }} runProtectedRequest={runProtectedRequest} />);
  expect(await screen.findByText('Excellent venue')).toBeInTheDocument();
  expect(screen.getByText('5 / 5 · 1 reviews')).toBeInTheDocument();
});
test('marks a notification as read', async () => {
  getNotifications.mockResolvedValue({ notifications: [{ id: 'n1', title: 'New booking', message: 'A booking was requested.', isRead: false }], pagination });
  getUnreadNotificationCount.mockResolvedValue(1);
  markNotificationRead.mockResolvedValue({ id: 'n1', isRead: true });
  render(<WorkspaceNotifications userId="u1" runProtectedRequest={runProtectedRequest} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Mark as read' }));
  expect(await screen.findByText('Notification marked as read.')).toBeInTheDocument();
  expect(markNotificationRead).toHaveBeenCalledWith('u1', 'n1');
});
