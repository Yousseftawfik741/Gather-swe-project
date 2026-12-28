import { useRef, useState } from 'react';
import { submitBookingReview } from '../services/customerReviewService';

const RATINGS = [
  [5, 'Excellent'],
  [4, 'Very good'],
  [3, 'Good'],
  [2, 'Poor'],
  [1, 'Very poor']
];

export default function BookingReview({ booking }) {
  const [review, setReview] = useState(booking.review || null);
  const [rating, setRating] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sending = useRef(false);

  async function submit(event) {
    event.preventDefault();

    if (sending.current) return;

    sending.current = true;
    setBusy(true);
    setError('');

    try {
      setReview(
        await submitBookingReview(booking.id, Number(rating), comment)
      );
    } catch (failure) {
      setError(failure?.message || 'Unable to send your review.');
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  if (review) {
    return (
      <section className="gather-bookings-panel gather-bookings-success">
        <h2>Your review</h2>
        <p>{review.rating} / 5</p>
        <p>{review.comment || 'No written comment.'}</p>
      </section>
    );
  }

  return (
    <section className="gather-bookings-panel">
      <h2>Leave a review</h2>

      <form className="gather-bookings-form" onSubmit={submit}>
        <div className="gather-bookings-field">
          <label htmlFor="review-rating">Rating</label>

          <select
            id="review-rating"
            required
            value={rating}
            disabled={busy}
            onChange={(event) => setRating(event.target.value)}
          >
            <option value="">Choose a rating</option>
            {RATINGS.map(([value, label]) => (
              <option key={value} value={value}>
                {value} / 5 - {label}
              </option>
            ))}
          </select>
        </div>

        <div className="gather-bookings-field">
          <label htmlFor="review-comment">Comment (optional)</label>

          <textarea
            id="review-comment"
            rows={4}
            maxLength={2000}
            value={comment}
            disabled={busy}
            onChange={(event) => setComment(event.target.value)}
          />

          <small>Your name, rating and comment will be public.</small>
        </div>

        {error && <p role="alert">{error}</p>}

        <button
          type="submit"
          className="gather-bookings-primary"
          disabled={busy}
        >
          {busy ? 'Sending review...' : 'Send review'}
        </button>
      </form>
    </section>
  );
}
