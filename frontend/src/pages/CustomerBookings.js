import {
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react';
import { Link, useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import BookingReview from '../components/BookingReview';
import {
  getCustomerBookings,
  getCustomerBooking,
  getBookingPaymentStatus,
  initiateBookingPayment,
  normalizePaymentPhone,
  requestBookingCancellation
} from '../services/customerBookingService';
import './CustomerBookings.css';

const statusLabels = {
  PENDING: 'Pending approval',
  CONFIRMED: 'Confirmed',
  REJECTED: 'Rejected',
  CANCELLATION_REQUESTED: 'Cancellation requested',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
  REQUESTED: 'Requested',
  PROVIDER_REJECTED: 'Rejected by provider',
  SUCCEEDED: 'Successful',
  FAILED: 'Failed',
  PAID: 'Paid',
  PARTIALLY_PAID: 'Partially paid',
  UNPAID: 'Unpaid'
};

const bookingMessages = {
  PENDING: 'Your provider is reviewing the booking request.',
  CONFIRMED: 'Your provider has approved this booking.',
  REJECTED: 'The provider has declined this booking request.',
  CANCELLATION_REQUESTED:
    'Your cancellation request is awaiting a provider decision.',
  CANCELLED: 'This booking has been cancelled.',
  COMPLETED: 'This booking has been completed.'
};

function formatMoney(amount, currency = 'EGP') {
  if (
    amount === null ||
    amount === undefined ||
    amount === '' ||
    !Number.isFinite(Number(amount))
  ) {
    return 'Unavailable';
  }

  return `${currency} ${Number(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatDate(value) {
  if (!value) return 'Not available';

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? 'Not available'
    : date.toLocaleString('en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short'
      });
}

function bookingName(booking) {
  return booking.venue?.name ||
    booking.servicePackage?.service?.name ||
    booking.servicePackage?.name ||
    'Booking';
}

function errorMessage(error) {
  return error?.message ||
    'Unable to complete your request. Please try again.';
}

function useRemoteData(load) {
  const [state, setState] = useState({
    loading: true,
    data: null,
    error: ''
  });

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    Promise.resolve()
      .then(() => load({ signal: controller.signal }))
      .then((data) => {
        if (active) {
          setState({ loading: false, data, error: '' });
        }
      })
      .catch((error) => {
        if (active) {
          setState({
            loading: false,
            data: null,
            error: errorMessage(error)
          });
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [load, attempt]);

  function refresh() {
    setState({
      loading: true,
      data: null,
      error: ''
    });

    setAttempt((value) => value + 1);
  }

  return { ...state, refresh };
}

function StatusBadge({ status, label }) {
  return (
    <span className={`gather-bookings-status status-${status?.toLowerCase()}`}>
      {label || statusLabels[status] || 'Unknown status'}
    </span>
  );
}

function BookingMessage({ message, retry }) {
  return (
    <section className="gather-bookings-panel">
      <p role="alert">{message}</p>

      {retry && (
        <button
          type="button"
          className="gather-bookings-secondary"
          onClick={retry}
        >
          Try again
        </button>
      )}
    </section>
  );
}

function BookingCard({ booking }) {
  return (
    <article className="gather-bookings-card">
      <div className="gather-bookings-card-heading">
        <span className="gather-bookings-kind">
          {booking.venue ? 'Venue booking' : 'Service booking'}
        </span>

        <StatusBadge status={booking.status} />
      </div>

      <h2>{bookingName(booking)}</h2>

      <p className="gather-bookings-muted">
        {booking.event?.title || 'Your event'}
      </p>

      {booking.servicePackage?.name && (
        <p>{booking.servicePackage.name}</p>
      )}

      <dl className="gather-bookings-data">
        <div>
          <dt>Scheduled date</dt>
          <dd>{formatDate(booking.scheduledAt)}</dd>
        </div>

        <div>
          <dt>Booking total</dt>
          <dd>{formatMoney(booking.totalPrice, booking.currency)}</dd>
        </div>
      </dl>

      <Link
        className="gather-bookings-primary"
        to={`/bookings/${encodeURIComponent(booking.id)}`}
      >
        View booking
      </Link>
    </article>
  );
}

function BookingList() {
  const { loading, data, error, refresh } =
    useRemoteData(getCustomerBookings);

  const [filter, setFilter] = useState('ALL');

  const bookings = data || [];

  const filteredBookings = bookings.filter(
    (booking) => filter === 'ALL' || booking.status === filter
  );

  return (
    <>
      <header className="gather-bookings-heading">
        <Link to="/account" className="gather-bookings-back">
          ← Back to my account
        </Link>

        <h1>My bookings</h1>

        <p>
          Manage your venue and service reservations and
          keep track of your payments.
        </p>
      </header>

      {loading && <output>Loading your bookings...</output>}

      {error && <BookingMessage message={error} retry={refresh} />}

      {!loading && !error && (
        <>
          <div className="gather-bookings-toolbar">
            <div className="gather-bookings-field">
              <label htmlFor="booking-filter">Booking status</label>

              <select
                id="booking-filter"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                <option value="ALL">All bookings</option>
                <option value="PENDING">Pending approval</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="COMPLETED">Completed</option>
                <option value="REJECTED">Rejected</option>
                <option value="CANCELLATION_REQUESTED">
                  Cancellation requested
                </option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>

            <button
              type="button"
              className="gather-bookings-secondary"
              onClick={refresh}
            >
              Refresh bookings
            </button>
          </div>

          {bookings.length === 0 && (
            <section className="gather-bookings-panel gather-bookings-empty">
              <h2>No bookings yet</h2>

              <p>
                Explore Gather and submit a reservation request
                for a registered venue or service.
              </p>

              <Link
                to="/venues"
                className="gather-bookings-primary"
              >
                Explore venues
              </Link>
            </section>
          )}

          {bookings.length > 0 && filteredBookings.length === 0 && (
            <section className="gather-bookings-panel">
              <p>No bookings match the selected status.</p>
            </section>
          )}

          <div className="gather-bookings-grid">
            {filteredBookings.map((booking) => (
              <BookingCard key={booking.id} booking={booking} />
            ))}
          </div>
        </>
      )}
    </>
  );
}

async function loadBookingDetails(bookingId, options) {
  const booking = await getCustomerBooking(bookingId, options);

  try {
    const payment = await getBookingPaymentStatus(
      bookingId,
      options
    );

    return { booking, payment, paymentError: '' };
  } catch (error) {
    return {
      booking,
      payment: null,
      paymentError: errorMessage(error)
    };
  }
}

function BookingOverview({ booking }) {
  return (
    <section className="gather-bookings-panel">
      <div className="gather-bookings-section-heading">
        <h2>Booking details</h2>
        <StatusBadge status={booking.status} />
      </div>

      <p>{bookingMessages[booking.status]}</p>

      <dl className="gather-bookings-data">
        <div>
          <dt>Event</dt>
          <dd>{booking.event?.title || 'Your event'}</dd>
        </div>

        <div>
          <dt>Reserved venue or service</dt>
          <dd>{bookingName(booking)}</dd>
        </div>

        {booking.servicePackage?.name && (
          <div>
            <dt>Selected package</dt>
            <dd>{booking.servicePackage.name}</dd>
          </div>
        )}

        <div>
          <dt>Scheduled date</dt>
          <dd>{formatDate(booking.scheduledAt)}</dd>
        </div>

        <div>
          <dt>Booking total</dt>
          <dd>
            {formatMoney(booking.totalPrice, booking.currency)}
          </dd>
        </div>

        <div>
          <dt>Booking reference</dt>
          <dd className="gather-bookings-reference">
            {booking.id}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function PaymentSummary({ payment }) {
  return (
    <section className="gather-bookings-panel">
      <div className="gather-bookings-section-heading">
        <h2>Payment summary</h2>
        <StatusBadge status={payment.paymentStatus} />
      </div>

      <div className="gather-bookings-amounts">
        <div>
          <span>Total amount</span>
          <strong>
            {formatMoney(payment.totalAmount, payment.currency)}
          </strong>
        </div>

        <div>
          <span>Amount paid</span>
          <strong>
            {formatMoney(payment.paidAmount, payment.currency)}
          </strong>
        </div>

        <div>
          <span>Pending payment</span>
          <strong>
            {formatMoney(payment.pendingAmount, payment.currency)}
          </strong>
        </div>

        <div className="gather-bookings-balance">
          <span>Remaining balance</span>
          <strong>
            {formatMoney(payment.remainingAmount, payment.currency)}
          </strong>
        </div>
      </div>
    </section>
  );
}

function PaymentForm({ payment, busy, onPay }) {
  const [type, setType] = useState('FULL');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [validationError, setValidationError] = useState('');

  const canDeposit = payment.canPayDeposit;

  const selectedType =
    type === 'DEPOSIT' && canDeposit ? 'DEPOSIT' : 'FULL';

  const amount = selectedType === 'DEPOSIT'
    ? payment.depositAmount
    : payment.remainingAmount;

  function submit(event) {
    event.preventDefault();

    if (busy) return;

    let normalizedPhone;

    try {
      normalizedPhone = normalizePaymentPhone(phoneNumber);
    } catch (error) {
      setValidationError(errorMessage(error));
      return;
    }

    setValidationError('');
    onPay(selectedType, normalizedPhone);
  }

  return (
    <section className="gather-bookings-panel">
      <h2>Choose your payment option</h2>

      <form className="gather-bookings-form" onSubmit={submit}>
        <fieldset disabled={busy}>
          <legend>Payment method</legend>

          {payment.canPayFull && (
            <label className="gather-bookings-option" htmlFor="checkout-full-payment" aria-label={Number(payment.paidAmount) > 0 ? "Pay remaining balance" : "Full payment"}>
              <input
                type="radio"
                name="payment-type"
                value="FULL" id="checkout-full-payment"
                checked={selectedType === 'FULL'}
                onChange={() => setType('FULL')}
              />

              <span>
                <strong>
                  {Number(payment.paidAmount) > 0
                    ? 'Pay remaining balance'
                    : 'Full payment'}
                </strong>

                <span>
                  {formatMoney(
                    payment.remainingAmount,
                    payment.currency
                  )}
                </span>
              </span>
            </label>
          )}

          {canDeposit && (
            <label className="gather-bookings-option" htmlFor="checkout-deposit-payment" aria-label="Deposit payment">
              <input
                type="radio"
                name="payment-type"
                value="DEPOSIT" id="checkout-deposit-payment"
                checked={selectedType === 'DEPOSIT'}
                onChange={() => setType('DEPOSIT')}
              />

              <span>
                <strong>Deposit ({payment.depositPercentage}%)</strong>

                <span>
                  {formatMoney(
                    payment.depositAmount,
                    payment.currency
                  )}
                </span>
              </span>
            </label>
          )}
        </fieldset>

        <div className="gather-bookings-field">
          <label htmlFor="checkout-phone">Phone number</label>

          <input
            id="checkout-phone"
            type="tel"
            autoComplete="tel"
            placeholder="+201012345678"
            maxLength={30}
            required
            disabled={busy}
            value={phoneNumber}
            onChange={(event) =>
              setPhoneNumber(event.target.value)
            }
            aria-describedby="checkout-phone-help"
          />

          <small id="checkout-phone-help">
            Include your international country code.
          </small>
        </div>

        {validationError && (
          <p role="alert">{validationError}</p>
        )}

        <div className="gather-bookings-checkout-total">
          <span>Amount to pay</span>
          <strong>{formatMoney(amount, payment.currency)}</strong>
        </div>

        <button
          type="submit"
          className="gather-bookings-primary"
          disabled={busy}
        >
          {busy ? 'Preparing payment...' : 'Prepare secure payment'}
        </button>

        <p className="gather-bookings-muted">
          Payment is completed through Paymob. Gather does not
          collect your card details on this page.
        </p>
      </form>
    </section>
  );
}

function PaymentAvailability({
  booking,
  payment,
  checkout,
  busy,
  locked,
  onPay
}) {
  const confirmed =
    booking.status === 'CONFIRMED' &&
    payment.bookingStatus === 'CONFIRMED';

  const pendingCheckout = checkout &&
    payment.payments.some(
      (record) =>
        record?.id === checkout.paymentId &&
        record.status === 'PENDING'
    );

  if (confirmed && pendingCheckout) {
    return (
      <section className="gather-bookings-panel">
        <h2>Complete your payment</h2>

        <p>
          Your payment request has been prepared for{' '}
          {formatMoney(checkout.amount, checkout.currency)}.
        </p>

        <a
          href={checkout.checkoutUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="gather-bookings-primary"
        >
          Continue to Paymob
        </a>

        <p className="gather-bookings-muted">
          Paymob opens in a new tab. Return here and refresh
          the booking after completing the payment.
        </p>
      </section>
    );
  }

  if (payment.paymentInProgress) {
    return (
      <section className="gather-bookings-panel">
        <h2>Payment in progress</h2>

        <p>
          A payment is awaiting confirmation. Do not submit
          another payment while this request is pending. If checkout has closed
          and you cannot resume, contact support with your booking ID to verify
          the payment before retrying.
        </p>
      </section>
    );
  }

  if (payment.paymentStatus === 'PAID') {
    return (
      <section className="gather-bookings-panel gather-bookings-success">
        <h2>Payment completed</h2>

        <p>
          The server has confirmed that the full booking
          balance has been paid.
        </p>
      </section>
    );
  }

  if (
    confirmed &&
    !locked &&
    (payment.canPayFull || payment.canPayDeposit)
  ) {
    return (
      <PaymentForm
        payment={payment}
        busy={busy}
        onPay={onPay}
      />
    );
  }

  return (
    <section className="gather-bookings-panel">
      <h2>Payment availability</h2>

      <p>
        Payment is not currently available for this booking.
        Refresh the booking to check its current status.
      </p>
    </section>
  );
}

function PaymentHistory({ payment }) {
  return (
    <section className="gather-bookings-panel">
      <h2>Payment history</h2>

      {payment.payments.length === 0 && (
        <p>No payments have been recorded.</p>
      )}

      <div className="gather-bookings-history">
        {payment.payments.filter(Boolean).map((record) => (
          <article key={record.id}>
            <div className="gather-bookings-section-heading">
              <strong>
                {record.type === 'DEPOSIT'
                  ? 'Deposit payment'
                  : 'Full or balance payment'}
              </strong>

              <StatusBadge
                status={record.status}
                label={record.status === 'PENDING'
                  ? 'Pending confirmation'
                  : undefined}
              />
            </div>

            <p>{formatMoney(record.amount, record.currency)}</p>

            <p className="gather-bookings-muted">
              {formatDate(record.paidAt || record.createdAt)}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

function CancellationHistory({ cancellations }) {
  if (!cancellations.length) return null;

  return (
    <section className="gather-bookings-panel">
      <h2>Cancellation history</h2>

      <div className="gather-bookings-history">
        {cancellations.map((record) => (
          <article key={record.id}>
            <div className="gather-bookings-section-heading">
              <strong>Cancellation request</strong>
              <StatusBadge status={record.status} />
            </div>

            <p>{formatDate(record.requestedAt)}</p>

            {record.reason && <p>Reason: {record.reason}</p>}

            {record.providerResponse && (
              <p>Provider response: {record.providerResponse}</p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function CancellationForm({ busy, onCancel }) {
  const [reason, setReason] = useState('');
  const [expanded, setExpanded] = useState(false);

  function submit(event) {
    event.preventDefault();

    if (!busy) {
      onCancel(reason);
    }
  }

  return (
    <section className="gather-bookings-panel">
      <h2>Cancel booking</h2>

      <p>
        Request cancellation if your plans have changed.
        Cancellation requires provider approval and does not
        automatically issue a refund.
      </p>

      {!expanded ? (
        <button
          type="button"
          className="gather-bookings-danger"
          disabled={busy}
          onClick={() => setExpanded(true)}
        >
          Request cancellation
        </button>
      ) : (
        <form className="gather-bookings-form" onSubmit={submit}>
          <div className="gather-bookings-field">
            <label htmlFor="cancellation-reason">
              Reason for cancellation (optional)
            </label>

            <textarea
              id="cancellation-reason"
              rows={3}
              maxLength={1000}
              value={reason}
              disabled={busy}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>

          <div className="gather-bookings-actions">
            <button
              type="submit"
              className="gather-bookings-danger"
              disabled={busy}
            >
              {busy
                ? 'Submitting request...'
                : 'Confirm cancellation request'}
            </button>

            <button
              type="button"
              className="gather-bookings-secondary"
              disabled={busy}
              onClick={() => setExpanded(false)}
            >
              Keep booking
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function BookingDetails({ bookingId }) {
  const load = useCallback(
    (options) => loadBookingDetails(bookingId, options),
    [bookingId]
  );

  const { loading, data, error, refresh } = useRemoteData(load);

  const [busy, setBusy] = useState(false);
  const [checkout, setCheckout] = useState(null);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [locked, setLocked] = useState(false);

  const operation = useRef(false);

  async function runAction(action, onSuccess) {
    if (operation.current || locked) return;

    operation.current = true;

    setBusy(true);
    setActionError('');
    setNotice('');

    try {
      const result = await action();
      onSuccess(result);
    } catch (error_) {
      setActionError(errorMessage(error_));

      if (!error_?.status || error_.status >= 500) {
        setLocked(true);

        setNotice(
          'The server result could not be verified. Do not ' +
          'submit another request until the booking has been checked.'
        );
      }
    } finally {
      operation.current = false;
      setBusy(false);
      refresh();
    }
  }

  function pay(type, phoneNumber) {
    return runAction(
      () => initiateBookingPayment(bookingId, type, phoneNumber),
      (result) => {
        setCheckout(result);
        setNotice('Payment request prepared successfully.');
      }
    );
  }

  function cancel(reason) {
    return runAction(
      () => requestBookingCancellation(bookingId, reason),
      () => {
        setCheckout(null);
        setNotice('Cancellation request submitted successfully.');
      }
    );
  }

  const booking = data?.booking;
  const payment = data?.payment;
  const cancellations = Array.isArray(booking?.cancellations)
    ? booking.cancellations
    : [];

  const canCancel =
    booking &&
    payment &&
    booking.status === payment.bookingStatus &&
    ['PENDING', 'CONFIRMED'].includes(booking.status) &&
    !payment.paymentInProgress &&
    !locked;

  return (
    <>
      <header className="gather-bookings-heading">
        <Link to="/bookings" className="gather-bookings-back">
          ← Back to my bookings
        </Link>

        <h1>{booking ? bookingName(booking) : 'Booking details'}</h1>

        <p>Review your reservation, payment and cancellation status.</p>
      </header>

      <button
        type="button"
        className="gather-bookings-secondary gather-bookings-refresh"
        disabled={loading || busy}
        onClick={refresh}
      >
        Refresh booking
      </button>

      {actionError && (
        <p className="gather-bookings-alert" role="alert">
          {actionError}
        </p>
      )}

      {notice && (
        <output className="gather-bookings-notice">{notice}</output>
      )}

      {loading && <output>Loading booking details...</output>}

      {error && <BookingMessage message={error} retry={refresh} />}

      {booking && (
        <div className="gather-bookings-details-grid">
          <div className="gather-bookings-column">
            <BookingOverview booking={booking} />

            {booking.status === 'COMPLETED' && (
              <BookingReview key={booking.id} booking={booking} />
            )}

            <CancellationHistory cancellations={cancellations} />

            {canCancel && (
              <CancellationForm busy={busy} onCancel={cancel} />
            )}
          </div>

          <div className="gather-bookings-column">
            {data.paymentError && (
              <BookingMessage
                message={`Payment status unavailable: ${data.paymentError}`}
                retry={refresh}
              />
            )}

            {payment && (
              <>
                <PaymentSummary payment={payment} />

                <PaymentAvailability
                  booking={booking}
                  payment={payment}
                  checkout={checkout || data.payment?.resume}
                  busy={busy}
                  locked={locked}
                  onPay={pay}
                />

                <PaymentHistory payment={payment} />
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default function CustomerBookings() {
  const { bookingId } = useParams();

  return (
    <div className="gather-bookings-page">
      <Navbar />

      <main className="gather-bookings-main">
        {bookingId ? (
          <BookingDetails key={bookingId} bookingId={bookingId} />
        ) : (
          <BookingList />
        )}
      </main>

      <Footer />
    </div>
  );
}