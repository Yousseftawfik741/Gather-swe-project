import { Link } from 'react-router-dom';
import WeddingSearchIcon from './WeddingSearchIcon';

function ServiceMarketplaceHero({
  category,
  collection
}) {
  return (
    <section
      className="sm-hero"
      aria-labelledby="sm-hero-heading"
    >
      <div className="sm-hero-content">
        <nav
          className="sm-breadcrumb"
          aria-label="Breadcrumb"
        >
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>

          <Link to="/events/weddings">
            Weddings
          </Link>

          <span aria-hidden="true">/</span>

          <span aria-current="page">
            {category.navigationLabel}
          </span>
        </nav>

        <div className="sm-hero-copy">
          <span className="sm-eyebrow">
            {category.marketplace.eyebrow}
          </span>

          <div
            className="sm-ornament"
            aria-hidden="true"
          >
            <span />
            <i />
            <span />
          </div>

          <h1 id="sm-hero-heading">
            {category.marketplace.heading}
          </h1>

          <p>{category.description}</p>

          {collection && (
            <div className="sm-selected-collection">
              <span>YOUR SELECTED COLLECTION</span>
              <strong>{collection.title}</strong>
            </div>
          )}

          <a
            href="#sm-discovery"
            className="sm-hero-action"
          >
            <span>Discover the collection</span>
            <WeddingSearchIcon name="arrow" />
          </a>
        </div>

        <span
          className="sm-hero-signature"
          aria-hidden="true"
        >
          Gather — The Wedding Collection
        </span>
      </div>

      <div className="sm-hero-visual">
        <img
          src={collection?.image || category.image}
          alt={collection?.title || category.imageAlt}
          loading="eager"
          decoding="async"
        />

        <div
          className="sm-hero-image-overlay"
          aria-hidden="true"
        />

        <span className="sm-hero-image-caption">
          {collection?.title || category.name}
        </span>
      </div>
    </section>
  );
}

export default ServiceMarketplaceHero;