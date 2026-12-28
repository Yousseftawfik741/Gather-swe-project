import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CustomerNotifications from './CustomerNotifications';
import { useAuth } from '../context/AuthContext';
import {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationRead
} from '../services/providerOperationsApi';

jest.mock('../components/Navbar', () => () => null);
jest.mock('../components/Footer', () => () => null);
jest.mock('../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../services/providerOperationsApi', () => ({
  getNotifications: jest.fn(),
  getUnreadNotificationCount: jest.fn(),
  markNotificationRead: jest.fn()
}));

const runProtectedRequest = (request) => request();

beforeEach(() => {
  jest.resetAllMocks();
  useAuth.mockReturnValue({ user: { id: 'u1' }, runProtectedRequest });
  getUnreadNotificationCount.mockResolvedValue(1);
  getNotifications.mockResolvedValue({
    notifications: [
      {
        id: 'n1',
        title: 'Booking confirmed',
        message: 'Your booking was confirmed.',
        isRead: false
      }
    ],
    pagination: { page: 1, totalPages: 1, total: 1, limit: 20 }
  });
});

test("shows the customer's own notifications and marks one as read", async () => {
  markNotificationRead.mockResolvedValue({ id: 'n1', isRead: true });

  render(
    <MemoryRouter>
      <CustomerNotifications />
    </MemoryRouter>
  );

  expect(await screen.findByText('Booking confirmed')).toBeInTheDocument();
  expect(getNotifications.mock.calls[0][0]).toBe('u1');

  fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }));

  expect(
    await screen.findByText('Notification marked as read.')
  ).toBeInTheDocument();
  expect(markNotificationRead).toHaveBeenCalledWith('u1', 'n1');
});
