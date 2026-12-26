import ReviewReportButton from './ReviewReportButton';
import { useEffect, useState } from 'react';
import { getServiceReviews, getPublicServiceProvider } from '../services/serviceCustomerApi';

export default function RegisteredServiceReviews({ serviceId, providerId }) {
  const [provider, setProvider] = useState(null);
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let active = true;
    setProvider(null);
    getPublicServiceProvider(providerId).then((value) => {
      if (active) setProvider(value);
    }).catch(() => {});
    return () => { active = false; };
  }, [providerId]);

  useEffect(() => {
    let active = true;
    setStatus('loading');
    getServiceReviews(serviceId, page).then((value) => {
      if (active) {
        setData(value);
        setStatus('ready');
      }
    }).catch(() => {
      if (active) setStatus('error');
    });
    return () => { active = false; };
  }, [serviceId, page]);

  return (
    <section className="registered-service-reviews">
      <h2>Provider information</h2>
      {provider ? (
        <div>
          <p>{provider.businessName}</p>
          {provider.description && <p>{provider.description}</p>}
          {provider.address && <p>{provider.address}</p>}
          {provider.phone && <p>{provider.phone}</p>}
        </div>
      ) : <p>Additional provider information is unavailable.</p>}
      <h2>Customer reviews</h2>
      {status === 'loading' && <p role="status">Loading reviews...</p>}
      {status === 'error' && <p role="alert">Reviews could not be loaded.</p>}
      {status === 'ready' && (
        <>
          <p>{data.rating.reviewCount ? `${data.rating.averageRating.toFixed(1)} / 5 (${data.rating.reviewCount} reviews)` : 'No reviews yet'}</p>
          {data.reviews.map((review) => (
            <article key={review.id}>
              <strong>{review.user?.firstName || 'Customer'}</strong>
              <p>{review.rating} / 5</p>
              {review.comment && <p>{review.comment}</p>}
              <ReviewReportButton reviewId={review.id} />
            </article>
          ))}
          {data.pagination?.totalPages > 1 && (
            <div className="registered-service-controls">
              <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
              <span>Page {page} of {data.pagination.totalPages}</span>
              <button type="button" disabled={page >= data.pagination.totalPages} onClick={() => setPage((value) => value + 1)}>Next</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
