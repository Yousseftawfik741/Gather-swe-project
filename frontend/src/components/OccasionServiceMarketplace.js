import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { serviceMarketplaceCategories, additionalLiveCategories } from '../data/serviceMarketplace';
import { buildServiceMarketplaceDestination } from '../utils/serviceMarketplace';
import RegisteredServiceMarketplace from './RegisteredServiceMarketplace';

const labels = {
  birthday: 'Birthday',
  engagement: 'Engagement',
  graduation: 'Graduation',
  anniversary: 'Anniversary',
  'private-party': 'Private party',
  corporate: 'Corporate event',
  conference: 'Conference',
  other: 'Other occasion'
};

function getDestination(categoryId, occasion, filters, search) {
  const destination = buildServiceMarketplaceDestination({
    categoryId,
    occasion,
    location: filters.location,
    maxPrice: filters.maxPrice,
    date: filters.date
  });
  if (!destination) return null;
  const parameters = new URLSearchParams(destination.split('?')[1]);
  const current = new URLSearchParams(search);
  if (current.getAll('eventId').length === 1 && current.get('eventId').trim()) {
    parameters.set('eventId', current.get('eventId').trim());
  }
  parameters.set('view', 'providers');
  return `/services/${categoryId}?${parameters.toString()}`;
}

export default function OccasionServiceMarketplace({ category, occasion, collection, urlFilters }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [address, setAddress] = useState(urlFilters.location);
  const [budget, setBudget] = useState(urlFilters.maxPrice);
  const [date, setDate] = useState(urlFilters.date);
  const [sort, setSort] = useState('featured');
  const [error, setError] = useState('');

  function applyFilters(event) {
    event.preventDefault();
    const destination = getDestination(category.id, occasion, {
      location: address.trim(), maxPrice: budget, date
    }, location.search);
    if (!destination) {
      setError('Enter a valid location, budget and date.');
      return;
    }
    setError('');
    void navigate(destination);
  }

  function resetFilters() {
    setQuery('');
    setAddress('');
    setBudget('');
    setDate('');
    setSort('featured');
    setError('');
    void navigate(getDestination(category.id, occasion, {}, location.search));
  }

  return (
    <section className="sm-discovery" aria-labelledby="occasion-services-heading">
      <div className="sm-section-heading">
        <h1 id="occasion-services-heading">{category.name || category.navigationLabel} for {labels[occasion] || occasion}</h1>
        <p>Browse registered services that support this occasion.</p>
      </div>
      <nav className="sm-category-navigation" aria-label="Explore event services">
        {[...serviceMarketplaceCategories, ...additionalLiveCategories].map((item) => (
          <Link key={item.id} className={`sm-category-link${category.id === item.id ? ' sm-category-active' : ''}`}
            aria-current={category.id === item.id ? 'page' : undefined}
            to={getDestination(item.id, occasion, urlFilters, location.search)}>
            {item.navigationLabel}
          </Link>
        ))}
      </nav>
      <form className="sm-filters" aria-label="Event service filters" onSubmit={applyFilters}>
        <div className="sm-filter-fields">
          <div className="sm-filter-field">
            <label htmlFor="occasion-service-search">Search services</label>
            <div className="sm-filter-input"><input id="occasion-service-search" type="search" value={query} maxLength={100} onChange={(event) => setQuery(event.target.value)} /></div>
          </div>
          <div className="sm-filter-field">
            <label htmlFor="occasion-service-location">Location</label>
            <div className="sm-filter-input"><input id="occasion-service-location" value={address} maxLength={100} onChange={(event) => setAddress(event.target.value)} /></div>
          </div>
          <div className="sm-filter-field">
            <label htmlFor="occasion-service-budget">Maximum budget (EGP)</label>
            <div className="sm-filter-input"><input id="occasion-service-budget" type="number" min="0" step="0.01" value={budget} onChange={(event) => setBudget(event.target.value)} /></div>
          </div>
          <div className="sm-filter-field">
            <label htmlFor="occasion-service-date">Requested date</label>
            <div className="sm-filter-input"><input id="occasion-service-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></div>
          </div>
          <div className="sm-filter-field">
            <label htmlFor="occasion-service-sort">Sort by</label>
            <div className="sm-filter-input"><select id="occasion-service-sort" value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="featured">Recommended</option>
              <option value="name-asc">Name: A to Z</option>
              <option value="price-low">Lowest price</option>
              <option value="price-high">Highest price</option>
              <option value="rating">Highest rated</option>
            </select></div>
          </div>
          <button className="sm-primary-button" type="submit">Apply filters</button>
          <button className="sm-reset-filters" type="button" onClick={resetFilters}>Reset filters</button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
      {collection && <p className="sm-demo-notice" role="note">The selected demonstration collection has no registered service mapping. <Link to={getDestination(category.id, occasion, urlFilters, location.search)}>Clear collection filter</Link></p>}
      {urlFilters.date && <p className="sm-demo-notice" role="note">Requested event date: {urlFilters.date}. Availability has not been confirmed.</p>}
      <RegisteredServiceMarketplace categoryId={category.id} occasion={occasion}
        filters={{ ...urlFilters, search: query, sort, collection: collection?.id || '' }} />
    </section>
  );
}
