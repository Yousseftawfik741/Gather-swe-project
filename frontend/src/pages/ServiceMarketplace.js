
import { useEffect, useMemo, useState } from 'react';

import {
  Link,
  useLocation,
  useNavigate,
  useParams
} from 'react-router-dom';

import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import WeddingSearchIcon from '../components/WeddingSearchIcon';
import ServiceMarketplaceHero from '../components/ServiceMarketplaceHero';
import ServiceMarketplaceFilters from '../components/ServiceMarketplaceFilters';
import ServiceMarketplaceCard from '../components/ServiceMarketplaceCard';
import ServiceProviderCard from '../components/ServiceProviderCard';

import {
  serviceMarketplaceCategories
} from '../data/serviceMarketplace';

import {
  createDemoProviders
} from '../data/serviceMarketplaceProviders';

import {
  buildServiceMarketplaceDestination,
  readServiceMarketplaceSelection
} from '../utils/serviceMarketplace';

import './ServiceMarketplace.css';

const INITIAL_FILTERS = {
  search: '',
  collection: '',
  sort: 'featured'
};

function sortCollections(collections, sort) {
  switch (sort) {
    case 'name-asc':
      return collections.sort((a, b) =>
        a.title.localeCompare(b.title)
      );

    case 'name-desc':
      return collections.sort((a, b) =>
        b.title.localeCompare(a.title)
      );

    default:
      return collections;
  }
}

function sortProviders(providers, sort) {
  switch (sort) {
    case 'name-asc':
      return providers.sort((a, b) =>
        a.name.localeCompare(b.name)
      );

    case 'name-desc':
      return providers.sort((a, b) =>
        b.name.localeCompare(a.name)
      );

    case 'price-low':
      return providers.sort(
        (a, b) => a.startingPrice - b.startingPrice
      );

    case 'price-high':
      return providers.sort(
        (a, b) => b.startingPrice - a.startingPrice
      );

    case 'rating':
      return providers.sort(
        (a, b) => b.rating - a.rating
      );

    case 'featured':
      return providers.sort(
        (a, b) => Number(b.featured) - Number(a.featured)
      );

    default:
      return providers;
  }
}

function getVisibleCollections(category, searchTerm, sort) {
  const matchingCollections = category.collections.filter((item) => {
    const searchableText =
      `${item.title} ${item.description}`.toLowerCase();

    return !searchTerm || searchableText.includes(searchTerm);
  });

  return sortCollections(matchingCollections, sort);
}

function getVisibleProviders(providers, filters, searchTerm) {
  const matchingProviders = providers.filter((provider) => {
    const matchesCollection =
      !filters.collection ||
      provider.collectionId === filters.collection;

    const searchableText = [
      provider.name,
      provider.description,
      provider.location,
      provider.collectionTitle
    ].join(' ').toLowerCase();

    const matchesSearch =
      !searchTerm || searchableText.includes(searchTerm);

    return matchesCollection && matchesSearch;
  });

  return sortProviders(matchingProviders, filters.sort);
}

function MarketplaceEmptyState({
  title,
  message,
  onReset
}) {
  return (
    <div className="sm-empty-state">
      <WeddingSearchIcon name="search" />

      <h3>{title}</h3>

      <p>{message}</p>

      <button
        type="button"
        className="sm-primary-button"
        onClick={onReset}
      >
        Reset filters
      </button>
    </div>
  );
}

function MarketplaceResults({
  collectionSelected,
  visibleProviders,
  visibleCollections,
  category,
  onCollectionSelect,
  onReset
}) {
  if (collectionSelected && visibleProviders.length > 0) {
    return (
      <>
        <div className="sm-demo-notice" role="note">
          <strong>Demonstration marketplace</strong>

          <p>
            These are sample listings for frontend
            presentation. They are not real registered
            providers, verified reviews or live prices.
          </p>
        </div>

        <div className="sm-provider-grid">
          {visibleProviders.map((provider) => (
            <ServiceProviderCard
              key={provider.id}
              provider={provider}
            />
          ))}
        </div>
      </>
    );
  }

  if (collectionSelected) {
    return (
      <MarketplaceEmptyState
        title="No matching providers"
        message="Try another search or reset your filters."
        onReset={onReset}
      />
    );
  }

  if (visibleCollections.length > 0) {
    return (
      <div className="sm-collection-grid">
        {visibleCollections.map((item) => (
          <ServiceMarketplaceCard
            key={item.id}
            category={category}
            collection={item}
            selected={false}
            onSelect={onCollectionSelect}
          />
        ))}
      </div>
    );
  }

  return (
    <MarketplaceEmptyState
      title="No matching collections"
      message="Try another search or reset your filters."
      onReset={onReset}
    />
  );
}

function MarketplaceContent({
  category,
  collection,
  occasion
}) {
  const navigate = useNavigate();

  const [localFilters, setLocalFilters] =
    useState(INITIAL_FILTERS);

  const filters = {
    ...localFilters,
    collection: collection?.id || ''
  };

  const collectionSelected = Boolean(collection);

  const providers = useMemo(
    () => createDemoProviders(category),
    [category]
  );

  function changeCollection(collectionId) {
    const destination = buildServiceMarketplaceDestination({
      categoryId: category.id,
      collectionId,
      occasion
    });

    if (destination) {
      void navigate(destination);
    }
  }

  function handleFilterChange(nextFilters) {
    setLocalFilters({
      search: nextFilters.search,
      collection: nextFilters.collection,
      sort: nextFilters.sort
    });

    if (nextFilters.collection !== filters.collection) {
      changeCollection(nextFilters.collection);
    }
  }

  function handleReset() {
    setLocalFilters(INITIAL_FILTERS);

    if (filters.collection) {
      changeCollection('');
    }
  }

  function handleCollectionSelect(collectionId) {
    const nextCollectionId =
      filters.collection === collectionId ? '' : collectionId;

    changeCollection(nextCollectionId);
  }

  const searchTerm = filters.search.trim().toLowerCase();

  const visibleCollections = getVisibleCollections(
    category,
    searchTerm,
    filters.sort
  );

  const visibleProviders = getVisibleProviders(
    providers,
    filters,
    searchTerm
  );

  const sectionHeading = collection
    ? `Explore ${collection.title}`
    : category.marketplace.listingHeading;

  const sectionDescription = collection
    ? `Discover demonstration providers in ${collection.title}.`
    : category.marketplace.listingDescription;

  const resultCount = collectionSelected
    ? `${visibleProviders.length} providers`
    : `${visibleCollections.length} collections`;

  return (
    <>
      <ServiceMarketplaceHero
        category={category}
        collection={collection}
      />

      <div className="sm-category-bar">
        <nav
          className="sm-category-navigation"
          aria-label="Explore wedding services"
        >
          {serviceMarketplaceCategories.map((item) => (
            <Link
              key={item.id}
              to={buildServiceMarketplaceDestination({
                categoryId: item.id,
                occasion
              })}
              className={[
                'sm-category-link',
                item.id === category.id
                  ? 'sm-category-active'
                  : ''
              ].filter(Boolean).join(' ')}
              aria-current={
                item.id === category.id ? 'page' : undefined
              }
            >
              <WeddingSearchIcon name={item.icon} />
              <span>{item.navigationLabel}</span>
            </Link>
          ))}
        </nav>
      </div>

      <section
        id="sm-discovery"
        className="sm-discovery"
        aria-labelledby="sm-discovery-heading"
      >
        <ServiceMarketplaceFilters
          category={category}
          filters={filters}
          onChange={handleFilterChange}
          onReset={handleReset}
          collectionSelected={collectionSelected}
        />

        <div className="sm-section-heading">
          <span className="sm-eyebrow">
            CURATED FOR YOUR CELEBRATION
          </span>

          <h2 id="sm-discovery-heading">
            {sectionHeading}
          </h2>

          <p>{sectionDescription}</p>

          <div
            className="sm-light-ornament"
            aria-hidden="true"
          >
            <span />
            <i />
            <span />
          </div>
        </div>

        <div
          className="sm-results-summary"
          role="status"
          aria-live="polite"
        >
          <span>{resultCount}</span>

          {collection && (
            <button
              type="button"
              className="sm-clear-selection"
              onClick={() => changeCollection('')}
            >
              {collection.title}
              <span aria-hidden="true">×</span>
              <span className="sm-visually-hidden">
                Clear selected collection
              </span>
            </button>
          )}
        </div>

        <MarketplaceResults
          collectionSelected={collectionSelected}
          visibleProviders={visibleProviders}
          visibleCollections={visibleCollections}
          category={category}
          onCollectionSelect={handleCollectionSelect}
          onReset={handleReset}
        />
      </section>

      <section
        className="sm-closing"
        aria-labelledby="sm-closing-heading"
      >
        <div className="sm-ornament" aria-hidden="true">
          <span />
          <i />
          <span />
        </div>

        <span className="sm-eyebrow">
          YOUR CELEBRATION, YOUR STORY
        </span>

        <h2 id="sm-closing-heading">
          {category.marketplace.closingHeading}
        </h2>

        <p>
          Discover more beautiful details for your
          extraordinary celebration.
        </p>

        <Link
          to="/events/weddings#wedding-marketplace"
          className="sm-hero-action"
        >
          <span>Explore the wedding collection</span>
          <WeddingSearchIcon name="arrow" />
        </Link>
      </section>
    </>
  );
}

function ServiceMarketplace() {
  const { categoryId } = useParams();
  const location = useLocation();

  const selection = readServiceMarketplaceSelection(
    categoryId,
    location.search
  );

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [categoryId]);

  return (
    <div className="sm-page">
      <Navbar />

      <main>
        {selection.isValid ? (
          <MarketplaceContent
            key={categoryId}
            category={selection.category}
            collection={selection.collection}
            occasion={selection.occasion}
          />
        ) : (
          <section className="sm-invalid-state">
            <span className="sm-eyebrow">
              THE GATHER MARKETPLACE
            </span>

            <h1>Collection not found.</h1>

            <p>
              This service or collection is not available.
              Discover our wedding collections to continue.
            </p>

            <Link
              to="/events/weddings"
              className="sm-primary-button"
            >
              Return to weddings
            </Link>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default ServiceMarketplace;
