import apiRequest from './api';
import {
  getCustomerBookings,
  getCustomerBooking,
  getBookingPaymentStatus,
  initiateBookingPayment,
  normalizePaymentPhone,
  requestBookingCancellation,
  validateCheckoutUrl
} from './customerBookingService';

jest.mock('./api', () => ({
  __esModule: true,
  default: jest.fn()
}));

const bookingId = '550e8400-e29b-41d4-a716-446655440000';

const checkoutUrl =
  'https://accept.paymob.com/unifiedcheckout/?publicKey=test&clientSecret=test';

const paymentStatus = {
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

const paymentResult = {
  bookingId,
  paymentId: 'payment-1',
  type: 'DEPOSIT',
  status: 'PENDING',
  amount: '2500.00',
  currency: 'EGP',
  checkoutUrl
};

describe('customerBookingService', () => {
  const originalOrigin = process.env.REACT_APP_PAYMOB_ORIGIN;

  beforeEach(() => {
    jest.resetAllMocks();
    delete process.env.REACT_APP_PAYMOB_ORIGIN;
  });

  afterEach(() => {
    if (originalOrigin === undefined) {
      delete process.env.REACT_APP_PAYMOB_ORIGIN;
    } else {
      process.env.REACT_APP_PAYMOB_ORIGIN = originalOrigin;
    }
  });

  test('retrieves customer bookings', async () => {
    const bookings = [{ id: bookingId }];

    apiRequest.mockResolvedValue({
      success: true,
      data: { bookings }
    });

    await expect(getCustomerBookings()).resolves.toEqual(bookings);

    expect(apiRequest).toHaveBeenCalledWith('/bookings/my', {});
  });

  test('rejects an invalid booking list', async () => {
    apiRequest.mockResolvedValue({
      success: true,
      data: { bookings: null }
    });

    await expect(getCustomerBookings()).rejects.toThrow(
      /booking list/i
    );
  });

  test('retrieves an individual booking', async () => {
    const booking = {
      id: bookingId,
      status: 'CONFIRMED'
    };

    apiRequest.mockResolvedValue({
      success: true,
      data: { booking }
    });

    await expect(
      getCustomerBooking(bookingId)
    ).resolves.toEqual(booking);

    expect(apiRequest).toHaveBeenCalledWith(
      `/bookings/${bookingId}`,
      {}
    );
  });

  test('rejects a booking with a mismatched reference', async () => {
    apiRequest.mockResolvedValue({
      success: true,
      data: {
        booking: { id: 'another-booking' }
      }
    });

    await expect(
      getCustomerBooking(bookingId)
    ).rejects.toThrow(/booking details/i);
  });

  test('retrieves authoritative payment status', async () => {
    apiRequest.mockResolvedValue({
      success: true,
      data: paymentStatus
    });

    await expect(
      getBookingPaymentStatus(bookingId)
    ).resolves.toEqual(paymentStatus);

    expect(apiRequest).toHaveBeenCalledWith(
      `/payments/bookings/${bookingId}/status`,
      {}
    );
  });

  test('resumes a pending checkout using its original payment', async () => {
    apiRequest.mockResolvedValue({ success: true, data: {
      ...paymentStatus, checkoutUrl, paymentInProgress: true,
      payments: [{ ...paymentResult, id: paymentResult.paymentId }]
    } });
    const status = await getBookingPaymentStatus(bookingId);
    expect(status.resume).toMatchObject({ checkoutUrl, paymentId: paymentResult.paymentId });
  });

  test('rejects an incomplete payment status', async () => {
    apiRequest.mockResolvedValue({
      success: true,
      data: {
        ...paymentStatus,
        remainingAmount: null
      }
    });

    await expect(
      getBookingPaymentStatus(bookingId)
    ).rejects.toThrow(/payment status/i);
  });

  test('normalizes international phone numbers', () => {
    expect(
      normalizePaymentPhone('+20 (101) 234-5678')
    ).toBe('+201012345678');
  });

  test.each([
    '',
    '01012345678',
    '+01234567890',
    '+2010',
    'invalid',
    null
  ])('rejects an invalid phone number: %s', (value) => {
    expect(() => normalizePaymentPhone(value)).toThrow(
      /international phone number/i
    );
  });

  test('initiates a deposit using the backend contract', async () => {
    apiRequest.mockResolvedValue({
      success: true,
      data: paymentResult
    });

    await expect(
      initiateBookingPayment(
        bookingId,
        'DEPOSIT',
        '+20 1012345678'
      )
    ).resolves.toEqual(paymentResult);

    expect(apiRequest).toHaveBeenCalledWith(
      `/payments/bookings/${bookingId}/initiate`,
      {
        method: 'POST',
        body: {
          type: 'DEPOSIT',
          phoneNumber: '+201012345678'
        }
      }
    );
  });

  test('initiates full or remaining balance payment', async () => {
    apiRequest.mockResolvedValue({
      success: true,
      data: {
        ...paymentResult,
        type: 'FULL',
        amount: '7500.00'
      }
    });

    await initiateBookingPayment(
      bookingId,
      'FULL',
      '+201012345678'
    );

    expect(apiRequest).toHaveBeenCalledWith(
      `/payments/bookings/${bookingId}/initiate`,
      {
        method: 'POST',
        body: {
          type: 'FULL',
          phoneNumber: '+201012345678'
        }
      }
    );
  });

  test('does not initiate unsupported payment types', async () => {
    await expect(
      initiateBookingPayment(
        bookingId,
        'CUSTOM',
        '+201012345678'
      )
    ).rejects.toThrow(/valid payment option/i);

    expect(apiRequest).not.toHaveBeenCalled();
  });

  test('rejects a payment for another booking', async () => {
    apiRequest.mockResolvedValue({
      success: true,
      data: {
        ...paymentResult,
        bookingId: 'another-booking'
      }
    });

    await expect(
      initiateBookingPayment(
        bookingId,
        'DEPOSIT',
        '+201012345678'
      )
    ).rejects.toThrow(/payment initiation/i);
  });

  test('accepts the configured Paymob checkout address', () => {
    expect(validateCheckoutUrl(checkoutUrl)).toBe(checkoutUrl);
  });

  test.each([
    'http://accept.paymob.com/unifiedcheckout/?publicKey=x&clientSecret=y',
    'https://example.com/unifiedcheckout/?publicKey=x&clientSecret=y',
    'https://accept.paymob.com.example.com/unifiedcheckout/?publicKey=x&clientSecret=y',
    'https://accept.paymob.com/another-page?publicKey=x&clientSecret=y',
    'https://accept.paymob.com/unifiedcheckout/?publicKey=x',
    'javascript:alert(1)'
  ])('rejects an invalid checkout address: %s', (url) => {
    expect(() => validateCheckoutUrl(url)).toThrow(
      /checkout address/i
    );
  });

  test('submits an optional cancellation reason', async () => {
    const cancellation = {
      id: 'cancellation-1',
      bookingId,
      status: 'REQUESTED'
    };

    apiRequest.mockResolvedValue({
      success: true,
      data: { cancellation }
    });

    await expect(
      requestBookingCancellation(bookingId, ' Change of plans ')
    ).resolves.toEqual(cancellation);

    expect(apiRequest).toHaveBeenCalledWith(
      `/bookings/${bookingId}/cancellation`,
      {
        method: 'POST',
        body: { reason: 'Change of plans' }
      }
    );
  });

  test('allows cancellation without a reason', async () => {
    apiRequest.mockResolvedValue({
      success: true,
      data: {
        cancellation: {
          id: 'cancellation-1',
          bookingId
        }
      }
    });

    await requestBookingCancellation(bookingId);

    expect(apiRequest).toHaveBeenCalledWith(
      `/bookings/${bookingId}/cancellation`,
      {
        method: 'POST',
        body: {}
      }
    );
  });

  test('rejects an excessively long cancellation reason', async () => {
    await expect(
      requestBookingCancellation(bookingId, 'a'.repeat(1001))
    ).rejects.toThrow(/1000 characters/i);

    expect(apiRequest).not.toHaveBeenCalled();
  });

  test('preserves server availability conflicts', async () => {
    const error = Object.assign(
      new Error('Booking status changed.'),
      { status: 409 }
    );

    apiRequest.mockRejectedValue(error);

    await expect(
      getBookingPaymentStatus(bookingId)
    ).rejects.toBe(error);
  });
});