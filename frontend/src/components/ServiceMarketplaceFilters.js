import WeddingSearchIcon from './WeddingSearchIcon';

import {
  getWeddingSearchOptions
} from '../utils/weddingSearchOptions';

function ServiceMarketplaceFilters({
  category,
  filters,
  onChange,
  onReset,
  collectionSelected = false
}) {
  const options = getWeddingSearchOptions(category.id);

  const locationOptions = [
    ...new Set([
      ...options.locations,
      ...(filters.location ? [filters.location] : [])
    ])
  ];

  const budgetOptions = [...options.budgets];

  if (
    filters.maxPrice !== '' &&
    !budgetOptions.some(
      (option) => option.value === filters.maxPrice
    )
  ) {
    budgetOptions.push({
      value: filters.maxPrice,
      label: `Up to EGP ${Number(
        filters.maxPrice
      ).toLocaleString('en-US')}`
    });
  }

  function updateField(field, value) {
    onChange({
      ...filters,
      [field]: value
    });
  }

  return (
    <section
      className="sm-filters"
      aria-label="Marketplace filters"
    >
      <div className="sm-filter-heading">
        <WeddingSearchIcon name="filters" />

        <div>
          <strong>Find your perfect match</strong>

          <span>
            Discover services for your celebration
          </span>
        </div>
      </div>

      <div className="sm-filter-fields">
        <div className="sm-filter-field">
          <label htmlFor="sm-search">
            {collectionSelected
              ? 'Search providers'
              : 'Search collections'}
          </label>

          <div className="sm-filter-input">
            <WeddingSearchIcon name="search" />

            <input
              id="sm-search"
              type="search"
              placeholder={
                collectionSelected
                  ? 'Provider name or location...'
                  : 'What inspires you?'
              }
              value={filters.search}
              maxLength={100}
              onChange={(event) =>
                updateField(
                  'search',
                  event.target.value
                )
              }
            />
          </div>
        </div>

        <div className="sm-filter-field">
          <label htmlFor="sm-collection">
            Collection
          </label>

          <div className="sm-filter-input">
            <select
              id="sm-collection"
              value={filters.collection}
              onChange={(event) =>
                updateField(
                  'collection',
                  event.target.value
                )
              }
            >
              <option value="">
                All collections
              </option>

              {category.collections.map((item) => (
                <option
                  key={item.id}
                  value={item.id}
                >
                  {item.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="sm-filter-field">
          <label htmlFor="sm-location">
            Location
          </label>

          <div className="sm-filter-input">
            <select
              id="sm-location"
              value={filters.location}
              onChange={(event) =>
                updateField(
                  'location',
                  event.target.value
                )
              }
            >
              <option value="">
                All locations
              </option>

              {locationOptions.map((location) => (
                <option
                  key={location}
                  value={location}
                >
                  {location}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="sm-filter-field">
          <label htmlFor="sm-budget">
            Maximum budget
          </label>

          <div className="sm-filter-input">
            <select
              id="sm-budget"
              value={filters.maxPrice}
              onChange={(event) =>
                updateField(
                  'maxPrice',
                  event.target.value
                )
              }
            >
              <option value="">
                Any budget
              </option>

              {budgetOptions.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="sm-filter-field">
          <label htmlFor="sm-sort">
            Sort by
          </label>

          <div className="sm-filter-input">
            <select
              id="sm-sort"
              value={filters.sort}
              onChange={(event) =>
                updateField(
                  'sort',
                  event.target.value
                )
              }
            >
              <option value="featured">
                Featured first
              </option>

              <option value="name-asc">
                Name: A to Z
              </option>

              <option value="name-desc">
                Name: Z to A
              </option>

              <option value="price-low">
                Lowest price
              </option>

              <option value="price-high">
                Highest price
              </option>

              <option value="rating">
                Highest rated
              </option>
            </select>
          </div>
        </div>

        <button
          type="button"
          className="sm-reset-filters"
          onClick={onReset}
        >
          Reset filters
        </button>
      </div>
    </section>
  );
}

export default ServiceMarketplaceFilters;