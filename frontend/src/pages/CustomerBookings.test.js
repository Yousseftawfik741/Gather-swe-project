import {
  render,
  screen,
  fireEvent,
  waitFor
} from '@testing-library/react';
import {
  MemoryRouter,
  Routes,
  Route
} from 'react-router-dom';
import CustomerBookings from './CustomerBookings';
import {
  getCustomerBookings,
  getCustomerBooking,
  getBookingPaymentStatus,
  initiateBookingPayment,
  requestBookingCancellation
} from '../services/customerBookingService';

jest.mock('../components/Navbar', () => () => null);
jest.mock('../components/Footer', () => () => null);

jest.mock('../services/customerBookingService', () => ({
  ...jest.requireActual('../services/customerBookingService'),
  getCustomerBookings: jest.fn(),
  getCustomerBooking: jest.fn(),
  getBookingPaymentStatus: jest.fn(),
  initiateBookingPayment: jest.fn(),
  requestBookingCancellation: jest.fn()
}));

const bookingId = '550e8400-e29b-41d4-a716-446655440000';

const booking = {
  id: bookingId,
  status: 'CONFIRMED',
  totalPrice: '10000.00',
  currency: 'EGP',
  scheduledAt: '2027-02-10T10:00:00Z',
  event: {
    title: 'Wedding celebration'
  },
  venue: {
    name: 'Garden Venue'
  },
  servicePackage: null,
  cancellations: []
};

const payment = {
  bookingId,
  bookingStatus: 'CONFIRMED',
  currency: 'EGP',
  totalAmount: '10000.00',
  paidAmount: '0.00',
  pendingAmount: '0.00',
  remainingAmount: '10000.00',
  depositAmount: '2500.00',
  depositPercentage: 25,
  paymentStatus: 'UNPAID',
  paymentInProgress: false,
  canPayFull: true,
  canPayDeposit: true,
  payments: []
};

const checkoutUrl =
  'https://accept.paymob.com/unifiedcheckout/?publicKey=test&clientSecret=test';

function renderBookings(path = '/bookings') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/bookings"
          element={<CustomerBookings />}
        />

        <Route
          path="/bookings/:bookingId"
          element={<CustomerBookings />}
        />
      </Routes>
    </MemoryRouter>
  );
}

function renderDetails() {
  return renderBookings(`/bookings/${bookingId}`);
}

describe('CustomerBookings', () => {
  beforeEach(() => {
    jest.resetAllMocks();

    getCustomerBookings.mockResolvedValue([booking]);
    getCustomerBooking.mockResolvedValue(booking);
    getBookingPaymentStatus.mockResolvedValue(payment);
  });

  test('displays customer bookings', async () => {
    renderBookings();

    expect(
      await screen.findByRole('heading', {
        name: 'Garden Venue'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('link', { name: 'View booking' })
    ).toHaveAttribute('href', `/bookings/${bookingId}`);
  });

  test('offers a review only for a completed booking', async () => {
    const view = renderDetails();

    await screen.findByRole('heading', { name: 'Booking details' });
    expect(screen.queryByRole('heading', { name: 'Leave a review' })).not.toBeInTheDocument();
    view.unmount();

    getCustomerBooking.mockResolvedValue({ ...booking, status: 'COMPLETED' });
    getBookingPaymentStatus.mockResolvedValue({
      ...payment,
      bookingStatus: 'COMPLETED',
      canPayFull: false,
      canPayDeposit: false
    });
    renderDetails();

    expect(
      await screen.findByRole('heading', { name: 'Leave a review' })
    ).toBeInTheDocument();
  });

  test('opens an individual booking', async () => {
    renderBookings();

    fireEvent.click(
      await screen.findByRole('link', {
        name: 'View booking'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Booking details'
      })
    ).toBeInTheDocument();

    expect(getCustomerBooking).toHaveBeenCalledWith(
      bookingId,
      expect.objectContaining({
        signal: expect.anything()
      })
    );
  });

  test('displays the empty bookings state', async () => {
    getCustomerBookings.mockResolvedValue([]);

    renderBookings();

    expect(
      await screen.findByRole('heading', {
        name: 'No bookings yet'
      })
    ).toBeInTheDocument();
  });

  test('filters bookings by status', async () => {
    getCustomerBookings.mockResolvedValue([
      booking,
      {
        ...booking,
        id: 'second-booking',
        status: 'PENDING',
        venue: {
          name: 'Grand Hall'
        }
      }
    ]);

    renderBookings();

    await screen.findByRole('heading', {
      name: 'Garden Venue'
    });

    fireEvent.change(
      screen.getByLabelText('Booking status'),
      {
        target: { value: 'PENDING' }
      }
    );

    expect(
      screen.getByRole('heading', {
        name: 'Grand Hall'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Garden Venue'
      })
    ).not.toBeInTheDocument();
  });

  test('handles a booking request failure and retries', async () => {
    getCustomerBookings
      .mockRejectedValueOnce(new Error('Unable to load bookings'))
      .mockResolvedValueOnce([booking]);

    renderBookings();

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('Unable to load bookings');

    fireEvent.click(
      screen.getByRole('button', { name: 'Try again' })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Garden Venue'
      })
    ).toBeInTheDocument();
  });

  test('displays booking and payment details', async () => {
    renderDetails();

    expect(
      await screen.findByRole('heading', {
        name: 'Payment summary'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText('Wedding celebration')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('radio', {
        name: /full payment/i
      })
    ).toBeChecked();

    expect(
      screen.getByRole('radio', {
        name: /deposit/i
      })
    ).toBeInTheDocument();
  });

  test('does not allow payment before provider approval', async () => {
    getCustomerBooking.mockResolvedValue({
      ...booking,
      status: 'PENDING'
    });

    getBookingPaymentStatus.mockResolvedValue({
      ...payment,
      bookingStatus: 'PENDING',
      canPayFull: false,
      canPayDeposit: false
    });

    renderDetails();

    expect(
      await screen.findByRole('heading', {
        name: 'Payment availability'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Prepare secure payment'
      })
    ).not.toBeInTheDocument();
  });

  test('prevents checkout when payment status cannot be retrieved', async () => {
    getBookingPaymentStatus.mockRejectedValue(
      new Error('Payment service unavailable')
    );

    renderDetails();

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('Payment status unavailable');

    expect(
      screen.queryByRole('button', {
        name: 'Prepare secure payment'
      })
    ).not.toBeInTheDocument();
  });

  test('validates international phone numbers before checkout', async () => {
    renderDetails();

    const phoneInput = await screen.findByLabelText('Phone number');

    fireEvent.change(phoneInput, {
      target: { value: '01012345678' }
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Prepare secure payment'
      })
    );

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(/international phone number/i);

    expect(initiateBookingPayment).not.toHaveBeenCalled();
  });

  test('prepares deposit checkout using the server payment amount', async () => {
    initiateBookingPayment.mockImplementation(async () => {
      getBookingPaymentStatus.mockResolvedValue({
        ...payment,
        paymentInProgress: true,
        canPayFull: false,
        canPayDeposit: false,
        pendingAmount: '2500.00',
        payments: [
          {
            id: 'payment-1',
            type: 'DEPOSIT',
            status: 'PENDING',
            amount: '2500.00',
            currency: 'EGP'
          }
        ]
      });

      return {
        bookingId,
        paymentId: 'payment-1',
        type: 'DEPOSIT',
        amount: '2500.00',
        currency: 'EGP',
        status: 'PENDING',
        checkoutUrl
      };
    });

    renderDetails();

    fireEvent.click(
      await screen.findByRole('radio', {
        name: /deposit/i
      })
    );

    fireEvent.change(
      screen.getByLabelText('Phone number'),
      {
        target: { value: '+201012345678' }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Prepare secure payment'
      })
    );

    expect(
      await screen.findByRole('link', {
        name: 'Continue to Paymob'
      })
    ).toHaveAttribute('href', checkoutUrl);

    expect(initiateBookingPayment).toHaveBeenCalledWith(
      bookingId,
      'DEPOSIT',
      '+201012345678'
    );

    expect(
      screen.queryByRole('heading', {
        name: 'Payment completed'
      })
    ).not.toBeInTheDocument();
  });

  test('prevents another payment while one is pending', async () => {
    getBookingPaymentStatus.mockResolvedValue({
      ...payment,
      paymentInProgress: true,
      canPayFull: false,
      canPayDeposit: false,
      pendingAmount: '2500.00'
    });

    renderDetails();

    expect(
      await screen.findByRole('heading', {
        name: 'Payment in progress'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Prepare secure payment'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Request cancellation'
      })
    ).not.toBeInTheDocument();
  });

  test('offers the remaining balance after a deposit', async () => {
    getBookingPaymentStatus.mockResolvedValue({
      ...payment,
      paidAmount: '2500.00',
      remainingAmount: '7500.00',
      paymentStatus: 'PARTIALLY_PAID',
      canPayDeposit: false
    });

    renderDetails();

    expect(
      await screen.findByRole('radio', {
        name: /pay remaining balance/i
      })
    ).toBeChecked();

    expect(
      screen.queryByRole('radio', {
        name: /deposit/i
      })
    ).not.toBeInTheDocument();
  });

  test('displays successful payment only after server confirmation', async () => {
    getBookingPaymentStatus.mockResolvedValue({
      ...payment,
      paidAmount: '10000.00',
      remainingAmount: '0.00',
      paymentStatus: 'PAID',
      canPayFull: false,
      canPayDeposit: false
    });

    renderDetails();

    expect(
      await screen.findByRole('heading', {
        name: 'Payment completed'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Prepare secure payment'
      })
    ).not.toBeInTheDocument();
  });

  test('does not treat a checkout URL parameter as payment confirmation', async () => {
    renderBookings(
      `/bookings/${bookingId}?success=true&status=PAID`
    );

    await screen.findByText('Unpaid');

    expect(
      screen.queryByRole('heading', {
        name: 'Payment completed'
      })
    ).not.toBeInTheDocument();
  });

  test('submits a cancellation request after explicit confirmation', async () => {
    requestBookingCancellation.mockImplementation(async () => {
      getCustomerBooking.mockResolvedValue({
        ...booking,
        status: 'CANCELLATION_REQUESTED'
      });

      getBookingPaymentStatus.mockResolvedValue({
        ...payment,
        bookingStatus: 'CANCELLATION_REQUESTED',
        canPayFull: false,
        canPayDeposit: false
      });

      return {
        bookingId,
        id: 'cancellation-1'
      };
    });

    renderDetails();

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Request cancellation'
      })
    );

    expect(requestBookingCancellation).not.toHaveBeenCalled();

    fireEvent.change(
      screen.getByLabelText(/reason for cancellation/i),
      {
        target: { value: 'Change of plans' }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Confirm cancellation request'
      })
    );

    await waitFor(() => {
      expect(requestBookingCancellation).toHaveBeenCalledWith(
        bookingId,
        'Change of plans'
      );
    });

    expect(
      await screen.findByText(
        'Cancellation request submitted successfully.'
      )
    ).toBeInTheDocument();

    expect(
      await screen.findByText(
        'Your cancellation request is awaiting a provider decision.'
      )
    ).toBeInTheDocument();
  });

  test('blocks repeated mutations when payment initiation is uncertain', async () => {
    initiateBookingPayment.mockRejectedValue(
      Object.assign(
        new Error('Payment initiation could not be confirmed.'),
        { status: 502 }
      )
    );

    renderDetails();

    fireEvent.change(
      await screen.findByLabelText('Phone number'),
      {
        target: { value: '+201012345678' }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Prepare secure payment'
      })
    );

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('Payment initiation could not be confirmed.');

    await screen.findByRole('heading', {
      name: 'Payment availability'
    });

    expect(
      screen.queryByRole('button', {
        name: 'Prepare secure payment'
      })
    ).not.toBeInTheDocument();

    expect(initiateBookingPayment).toHaveBeenCalledTimes(1);
  });
});