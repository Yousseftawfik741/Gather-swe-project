import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getMarketplaceServices } from '../services/serviceMarketplaceApi';
import { enrichRegisteredServices } from '../services/serviceCustomerApi';
import useServiceFavorites from '../utils/useServiceFavorites';
import ServiceFavoriteButton from './ServiceFavoriteButton';
import { serviceCategoryImage } from '../utils/serviceCategoryImage';
import './RegisteredServiceMarketplace.css';

function compareServices(a, b, sort) {
  if (sort === 'rating') return (b.reviewCount ? b.rating : -1) - (a.reviewCount ? a.rating : -1);
  if (sort === 'name-asc') return a.name.localeCompare(b.name);
  if (sort === 'name-desc') return b.name.localeCompare(a.name);
  if (sort === 'price-low' || sort === 'price-high') {
    if (a.currency !== b.currency) return a.currency.localeCompare(b.currency);
    return sort === 'price-low' ? a.startingPrice - b.startingPrice : b.startingPrice - a.startingPrice;
  }
  return 0;
}

export default function RegisteredServiceMarketplace({ categoryId, occasion, filters = {} }) {
  const { search: query } = useLocation();
  const [services, setServices] = useState([]);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [metadataLoading, setMetadataLoading] = useState(false);
  const [minimumRating, setMinimumRating] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const favorites = useServiceFavorites();

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setStatus('loading');
    setServices([]);
    setMetadataLoading(false);

    getMarketplaceServices({ categoryId, occasion, signal: controller.signal })
      .then((records) => {
        if (!active) return;
        setServices(records);
        setStatus('ready');
        setMetadataLoading(true);
        enrichRegisteredServices(records).then((enriched) => {
          if (active) setServices(enriched);
        }).catch(() => {}).finally(() => {
          if (active) setMetadataLoading(false);
        });
      }).catch(() => {
        if (active) setStatus('error');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [categoryId, occasion, attempt]);

  const search = (filters.search || '').trim().toLowerCase();
  const unsupported = Boolean(filters.collection);
  const address = (filters.location || '').trim().toLowerCase();
  const waitingForMetadata = metadataLoading && Boolean(address || minimumRating);
  const visible = unsupported ? [] : services.filter((service) => {
    const text = [service.name, service.description, service.providerName].join(' ').toLowerCase();
    const budgetMatches = !filters.maxPrice ||
      (service.currency === 'EGP' && service.startingPrice <= Number(filters.maxPrice));
    const locationMatches = !address || Boolean(service.location?.toLowerCase().includes(address));
    const ratingMatches = !minimumRating || (service.reviewCount > 0 && service.rating >= Number(minimumRating));
    const favoriteMatches = !onlyFavorites || !favorites.allowed || favorites.ids.includes(service.id);
    return text.includes(search) && budgetMatches && locationMatches && ratingMatches && favoriteMatches;
  }).sort((a, b) => compareServices(a, b, filters.sort));

  return (
    <section className="registered-services" aria-labelledby="registered-services-title">
      <h3 id="registered-services-title">Registered services</h3>
      {status === 'loading' && <p role="status">Loading registered services...</p>}
      {status === 'error' && (
        <div role="alert">
          <p>Registered services could not be loaded.</p>
          <button type="button" className="sm-primary-button" onClick={() => setAttempt((value) => value + 1)}>Retry</button>
        </div>
      )}
      {status === 'ready' && (
        <div className="registered-service-controls">
          <label>Minimum rating <select value={minimumRating} onChange={(event) => setMinimumRating(event.target.value)}>
            <option value="">Any rating</option><option value="3">3 stars</option><option value="4">4 stars</option><option value="4.5">4.5 stars</option>
          </select></label>
          {favorites.allowed && <label><input type="checkbox" checked={onlyFavorites} onChange={(event) => setOnlyFavorites(event.target.checked)} disabled={favorites.status !== 'ready'} /> Favorites only</label>}
          {favorites.error && <p role="alert">{favorites.error} {favorites.status === 'error' && <button type="button" onClick={favorites.retry}>Retry favorites</button>}</p>}
        </div>
      )}
      {status === 'ready' && waitingForMetadata && <p role="status">Checking provider locations and ratings...</p>}
      {status === 'ready' && unsupported && (
        <p>Clear the collection filter to see registered services. The backend does not associate services with demonstration collections.</p>
      )}
      {status === 'ready' && !waitingForMetadata && !unsupported && !visible.length && <p>No registered services match your filters.</p>}
      {status === 'ready' && !waitingForMetadata && visible.length > 0 && (
        <>
          {metadataLoading && <p role="status">Loading provider information and ratings...</p>}
          <div className="sm-provider-grid">
            {visible.map((service) => (
              <article key={service.id} className="sm-provider-card registered-service-card">
                {serviceCategoryImage(service.categoryId || categoryId, occasion, service) && <figure className="registered-service-image"><img src={serviceCategoryImage(service.categoryId || categoryId, occasion, service)} alt="" loading="lazy" decoding="async" /><figcaption>Illustrative category photo</figcaption></figure>}
                <div className="sm-provider-content">
                  <h4>{service.name}</h4>
                  <p>{service.providerName}</p>
                  {service.location && <p>{service.location}</p>}
                  <p>{service.reviewCount === null || service.reviewCount === undefined ? 'Rating unavailable' : service.reviewCount === 0 ? 'No reviews yet' : `${service.rating.toFixed(1)} / 5 (${service.reviewCount} reviews)`}</p>
                  <p className="sm-provider-description">{service.description}</p>
                  <p className="registered-service-price">Starting from <strong>{service.currency} {service.startingPrice.toLocaleString('en-US')}</strong></p>
                  <Link className="sm-primary-button" aria-label={`View service ${service.name}`}
                    to={`/services/${encodeURIComponent(categoryId)}/providers/${encodeURIComponent(service.id)}${query}`}>
                    View service
                  </Link>
                  <ServiceFavoriteButton favorites={favorites} serviceId={service.id} name={service.name} />
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
