import ReviewReportButton from './ReviewReportButton';
import { useRef, useState } from 'react';
import { getVenueReviews } from '../services/venueReviewService';
import { isBackendVenueId } from '../services/venueAdapter';
import './VenueCustomerReviews.css';

function LiveVenueReviews({ venueId }) {
  const [state, setState] = useState({ status: 'idle', data: null, error: '' });
  const pending = useRef(false);

  async function load(page = 1) {
    if (pending.current) return;
    pending.current = true;
    setState((current) => ({ ...current, status: 'loading', error: '' }));

    try {
      const data = await getVenueReviews(venueId, page);
      setState({ status: 'ready', data, error: '' });
    } catch (error) {
      setState((current) => ({
        ...current, status: 'error',
        error: error?.message || 'Unable to load customer reviews.'
      }));
    } finally {
      pending.current = false;
    }
  }

  const { data, status, error } = state;

  return (
    <section className="venue-customer-reviews" aria-label="Customer reviews">
      <h2>Customer reviews</h2>
      {!data && status !== 'loading' && (
        <button className="venue-review-action" type="button" onClick={() => load()}>
          {status === 'error' ? 'Retry loading reviews' : 'Load customer reviews'}
        </button>
      )}
      {status === 'loading' && <p role="status">Loading customer reviews...</p>}
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <p>
            {data.rating.reviewCount > 0
              ? `${data.rating.averageRating.toFixed(2)}/5 from ${data.rating.reviewCount} customer ${data.rating.reviewCount === 1 ? 'review' : 'reviews'}`
              : 'No customer reviews yet.'}
          </p>
          {data.reviews.map((review) => (
            <article className="venue-review-record" key={review.id}>
              <strong>{review.user?.firstName || 'Gather customer'}</strong>
              <span>{review.rating}/5</span>
              {review.comment && <p>{review.comment}</p>}
              <ReviewReportButton reviewId={review.id} />
            </article>
          ))}
          {data.pagination.totalPages > 1 && (
            <div className="venue-review-pagination">
              <button className="venue-review-action" type="button" disabled={status === 'loading' || data.pagination.page <= 1}
                onClick={() => load(data.pagination.page - 1)}>Previous reviews</button>
              <span>Page {data.pagination.page} of {data.pagination.totalPages}</span>
              <button className="venue-review-action" type="button" disabled={status === 'loading' || data.pagination.page >= data.pagination.totalPages}
                onClick={() => load(data.pagination.page + 1)}>Next reviews</button>
            </div>
          )}
          {status === 'error' && <button className="venue-review-action" type="button" onClick={() => load(data.pagination.page)}>Reload reviews</button>}
        </>
      )}
    </section>
  );
}

export default function VenueCustomerReviews({ venue }) {
  if (!isBackendVenueId(venue?.id)) {
    return (
      <section className="venue-customer-reviews" aria-label="Customer reviews">
        <h2>Customer reviews</h2>
        <p>This is a demonstration venue. Verified customer reviews are not available.</p>
      </section>
    );
  }
  return <LiveVenueReviews key={venue.id} venueId={venue.id} />;
}
