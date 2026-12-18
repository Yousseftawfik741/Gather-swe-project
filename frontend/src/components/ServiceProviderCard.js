
import { Link, useLocation } from 'react-router-dom';

import './ServiceProviderCard.css';
import './ServiceMarketplaceProviders.css';

function ServiceProviderCard({ provider }) {
  const location = useLocation();

  const searchParams = new URLSearchParams(
    location.search
  );

  searchParams.set(
    'collection',
    provider.collectionId
  );

  const providerDestination =
    `/services/${encodeURIComponent(provider.categoryId)}` +
    `/providers/${encodeURIComponent(provider.id)}` +
    `?${searchParams.toString()}`;

  return (
    <article className="sm-provider-card">
      <div className="sm-provider-image">
        <img
          src={provider.image}
          alt={`${provider.name} portfolio`}
          loading="lazy"
          decoding="async"
        />

        {provider.featured && (
          <span className="sm-provider-featured">
            Featured demo
          </span>
        )}
      </div>

      <div className="sm-provider-content">
        <div className="sm-provider-topline">
          <span className="sm-provider-category">
            {provider.collectionTitle}
          </span>

          <div className="sm-provider-rating">
            <span aria-hidden="true">★</span>
            <span>{provider.rating.toFixed(1)}</span>
            <span className="sm-provider-reviews">
              ({provider.reviewCount})
            </span>
          </div>
        </div>

        <h3>{provider.name}</h3>

        <p className="sm-provider-description">
          {provider.description}
        </p>

        <p className="sm-provider-location">
          <span aria-hidden="true">⌖</span>
          {provider.location}
        </p>

        <div className="sm-provider-price">
          <span>Sample starting price</span>

          <strong>
            EGP {provider.startingPrice.toLocaleString('en-US')}
          </strong>
        </div>

        <span className="sm-provider-demo-label">
          Demonstration listing — not a registered provider
        </span>

        <Link
          to={providerDestination}
          className="sm-primary-button"
          aria-label={`View provider ${provider.name}`}
        >
          View provider →
        </Link>
      </div>
    </article>
  );
}

export default ServiceProviderCard;
