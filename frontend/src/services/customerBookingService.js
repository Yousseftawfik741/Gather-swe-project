import apiRequest from './api';

function requireData(response) {
  if (response?.success !== true || !response.data) {
    throw new Error('The server response could not be verified.');
  }

  return response.data;
}

function bookingPath(bookingId) {
  if (typeof bookingId !== 'string' || !bookingId.trim()) {
    throw new Error('Invalid booking reference.');
  }

  return encodeURIComponent(bookingId);
}

export function normalizePaymentPhone(phoneNumber) {
  const normalized = String(phoneNumber ?? '')
    .trim()
    .replace(/[\s()-]/g, '');

  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
    throw new Error(
      'Enter a valid international phone number, including the country code.'
    );
  }

  return normalized;
}

export function validateCheckoutUrl(value) {
  let checkoutUrl;
  let configuredOrigin;

  try {
    checkoutUrl = new URL(value);

    configuredOrigin = new URL(
      process.env.REACT_APP_PAYMOB_ORIGIN ||
        'https://accept.paymob.com'
    );
  } catch {
    throw new Error('The payment checkout address could not be verified.');
  }

  if (
    configuredOrigin.protocol !== 'https:' ||
    checkoutUrl.protocol !== 'https:' ||
    checkoutUrl.origin !== configuredOrigin.origin ||
    checkoutUrl.username ||
    checkoutUrl.password ||
    checkoutUrl.pathname !== '/unifiedcheckout/' ||
    checkoutUrl.hash ||
    !checkoutUrl.searchParams.get('publicKey') ||
    !checkoutUrl.searchParams.get('clientSecret')
  ) {
    throw new Error('The payment checkout address could not be verified.');
  }

  return checkoutUrl.toString();
}

function isMoney(value) {
  return typeof value === 'string' &&
    /^\d{1,12}(?:\.\d{1,2})?$/.test(value);
}

export async function getCustomerBookings(options = {}) {
  const data = requireData(
    await apiRequest('/bookings/my', options)
  );

  if (
    !Array.isArray(data.bookings) ||
    data.bookings.some(
      (booking) => !booking || typeof booking.id !== 'string'
    )
  ) {
    throw new Error('The booking list could not be verified.');
  }

  return data.bookings;
}

export async function getCustomerBooking(bookingId, options = {}) {
  const data = requireData(
    await apiRequest(
      `/bookings/${bookingPath(bookingId)}`,
      options
    )
  );

  if (data.booking?.id !== bookingId) {
    throw new Error('The booking details could not be verified.');
  }

  return data.booking;
}

export async function getBookingPaymentStatus(
  bookingId,
  options = {}
) {
  const data = requireData(
    await apiRequest(
      `/payments/bookings/${bookingPath(bookingId)}/status`,
      options
    )
  );

  const amounts = [
    data.totalAmount,
    data.paidAmount,
    data.pendingAmount,
    data.remainingAmount,
    data.depositAmount
  ];

  if (
    data.bookingId !== bookingId ||
    !Array.isArray(data.payments) ||
    !amounts.every(isMoney) ||
    typeof data.currency !== 'string' ||
    typeof data.canPayFull !== 'boolean' ||
    typeof data.canPayDeposit !== 'boolean' ||
    typeof data.paymentInProgress !== 'boolean'
  ) {
    throw new Error('The payment status could not be verified.');
  }

  if (data.checkoutUrl) {
    const pending = data.payments.find(item => item.status === 'PENDING');
    if (pending) {
      return { ...data, resume: { paymentId: pending.id, amount: pending.amount,
        currency: pending.currency, checkoutUrl: validateCheckoutUrl(data.checkoutUrl) } };
    }
  }
  return data;
}

export async function initiateBookingPayment(
  bookingId,
  type,
  phoneNumber
) {
  if (!['FULL', 'DEPOSIT'].includes(type)) {
    throw new Error('Choose a valid payment option.');
  }

  const normalizedPhone = normalizePaymentPhone(phoneNumber);

  const data = requireData(
    await apiRequest(
      `/payments/bookings/${bookingPath(bookingId)}/initiate`,
      {
        method: 'POST',
        body: {
          type,
          phoneNumber: normalizedPhone
        }
      }
    )
  );

  if (
    data.bookingId !== bookingId ||
    data.type !== type ||
    data.status !== 'PENDING' ||
    typeof data.paymentId !== 'string' ||
    !data.paymentId ||
    !isMoney(data.amount) ||
    typeof data.currency !== 'string'
  ) {
    throw new Error('The payment initiation could not be verified.');
  }

  return {
    ...data,
    checkoutUrl: validateCheckoutUrl(data.checkoutUrl)
  };
}

export async function requestBookingCancellation(
  bookingId,
  reason = ''
) {
  const normalizedReason = reason.trim();

  if (normalizedReason.length > 1000) {
    throw new Error(
      'The cancellation reason must not exceed 1000 characters.'
    );
  }

  const data = requireData(
    await apiRequest(
      `/bookings/${bookingPath(bookingId)}/cancellation`,
      {
        method: 'POST',
        body: normalizedReason
          ? { reason: normalizedReason }
          : {}
      }
    )
  );

  if (
    !data.cancellation?.id ||
    data.cancellation.bookingId !== bookingId
  ) {
    throw new Error('The cancellation request could not be verified.');
  }

  return data.cancellation;
}