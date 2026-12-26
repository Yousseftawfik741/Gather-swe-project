import { useState } from 'react';
import { useLiveDiscoveryOptions } from '../utils/useLiveDiscoveryOptions';
import { useNavigate } from 'react-router-dom';
import WeddingSearchIcon from './WeddingSearchIcon';
import WeddingLocationInput from './WeddingLocationInput';

import {
  WEDDING_CATEGORIES,
  INITIAL_WEDDING_SEARCH,
  MAX_LOCATION_LENGTH,
  getLocalDateString,
  buildWeddingSearchDestination
} from '../utils/weddingSearch';

import {
  getWeddingSearchOptions
} from '../utils/weddingSearchOptions';

import './WeddingSearch.css';

function SearchFieldError({ id, error }) {
  if (!error) {
    return null;
  }

  return (
    <p
      id={id}
      className="gather-wedding-error"
      role="alert"
    >
      {error}
    </p>
  );
}

function WeddingSelectField({
  id,
  label,
  icon,
  value,
  options,
  placeholder,
  error,
  onChange
}) {
  const errorId = `${id}-error`;

  return (
    <div className="gather-wedding-field">
      <label htmlFor={id}>
        <WeddingSearchIcon name={icon} size={18} />
        {label}
      </label>

      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
      >
        <option value="">{placeholder}</option>

        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>

      <SearchFieldError
        id={errorId}
        error={error}
      />
    </div>
  );
}

function WeddingSearch() {
  const navigate = useNavigate();

  const [search, setSearch] = useState({
    ...INITIAL_WEDDING_SEARCH
  });

  const [expanded, setExpanded] = useState(true);
  const [errors, setErrors] = useState({});

  const selectedCategory = WEDDING_CATEGORIES.find(
    (category) => category.value === search.category
  );

  const options = useLiveDiscoveryOptions('wedding', search.category, getWeddingSearchOptions);

  const isVenueSearch = search.category === 'venues';

  const typeField = isVenueSearch
    ? 'venueType'
    : 'serviceType';

  function updateField(field, value) {
    setSearch((current) => ({
      ...current,
      [field]: value
    }));

    setErrors((current) => ({
      ...current,
      [field]: undefined
    }));
  }

  function selectCategory(category) {
    if (category === search.category) {
      return;
    }

    setSearch((current) => ({
      ...INITIAL_WEDDING_SEARCH,
      category,
      date: current.date
    }));

    setErrors({});
  }

  function handleSubmit(event) {
    event.preventDefault();

    const result = buildWeddingSearchDestination(
      search, getLocalDateString(), options
    );

    setErrors(result.errors);

    if (!result.isValid) {
      setExpanded(true);
      return;
    }

    void navigate(result.destination);
    window.scrollTo(0, 0);
  }

  return (
    <section
      className="gather-wedding-discovery"
      aria-labelledby="wedding-search-heading"
    >
      <div className="gather-wedding-search-banner">
        <img
          src={`${process.env.PUBLIC_URL}/images/wedding-discovery/romantic-couple.jpg`}
          alt=""
          loading="lazy"
          decoding="async"
        />

        <div className="gather-wedding-banner-content">
          <span className="gather-wedding-kicker">
            CURATED FOR YOUR SPECIAL DAY
          </span>

          <h2 id="wedding-search-heading">
            Discover your{' '}
            <span>dream wedding.</span>
          </h2>

          <p>
            Find extraordinary places and exceptional
            professionals for your perfect celebration.
          </p>
        </div>
      </div>

      <fieldset
        className="gather-wedding-categories"
        aria-label="Wedding service categories"
        style={{
          border: 0,
          padding: 0,
          minWidth: 0
        }}
      >
        {WEDDING_CATEGORIES.map((category) => (
          <button
            key={category.value}
            type="button"
            className={`gather-wedding-category ${
              search.category === category.value
                ? 'is-selected'
                : ''
            }`}
            aria-pressed={
              search.category === category.value
            }
            onClick={() =>
              selectCategory(category.value)
            }
          >
            <WeddingSearchIcon
              name={category.value}
              size={30}
            />

            <span>{category.label}</span>
          </button>
        ))}
      </fieldset>

      <form
        className="gather-wedding-search-panel"
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="gather-wedding-primary-fields">
          <div className="gather-wedding-field">
            <label htmlFor="wedding-search-location">
              <WeddingSearchIcon
                name="location"
                size={18}
              />

              Location
            </label>

            <WeddingLocationInput
              value={search.location}
              locations={options.locations}
              maxLength={MAX_LOCATION_LENGTH}
              error={errors.location}
              onChange={(value) =>
                updateField('location', value)
              }
            />

            <SearchFieldError
              id="wedding-location-error"
              error={errors.location}
            />
          </div>

          <div className="gather-wedding-field">
            <label htmlFor="wedding-search-date">
              <WeddingSearchIcon
                name="calendar"
                size={18}
              />

              Wedding date
            </label>

            <input
              id="wedding-search-date"
              type="date"
              min={getLocalDateString()}
              value={search.date}
              onChange={(event) =>
                updateField(
                  'date',
                  event.target.value
                )
              }
              aria-invalid={Boolean(errors.date)}
              aria-describedby={
                errors.date
                  ? 'wedding-date-error'
                  : 'wedding-date-information'
              }
            />

            <SearchFieldError
              id="wedding-date-error"
              error={errors.date}
            />

            <small id="wedding-date-information">
              Date availability is not yet verified.
            </small>
          </div>
        </div>

        <div
          id="wedding-advanced-filters"
          className="gather-wedding-advanced-fields"
          hidden={!expanded}
        >
          <WeddingSelectField
            id="wedding-search-type"
            label={
              isVenueSearch
                ? 'Venue type'
                : 'Service type'
            }
            icon={search.category}
            value={search[typeField]}
            options={options.types}
            placeholder={
              isVenueSearch
                ? 'Any venue type'
                : 'Any service type'
            }
            error={errors[typeField]}
            onChange={(value) =>
              updateField(typeField, value)
            }
          />

          {options.supportsGuestCount && (
            <WeddingSelectField
              id="wedding-search-guests"
              label="Guest count"
              icon="guests"
              value={search.guestRange}
              options={options.guestCounts}
              placeholder="Any guest count"
              error={errors.guestRange}
              onChange={(value) =>
                updateField('guestRange', value)
              }
            />
          )}

          <WeddingSelectField
            id="wedding-search-budget"
            label="Budget"
            icon="budget"
            value={search.budget}
            options={options.budgets}
            placeholder="Any budget"
            error={errors.budget}
            onChange={(value) =>
              updateField('budget', value)
            }
          />
        </div>

        <div className="gather-wedding-search-actions">
          <button
            type="button"
            className="gather-wedding-filter-toggle"
            aria-expanded={expanded}
            aria-controls="wedding-advanced-filters"
            onClick={() =>
              setExpanded((current) => !current)
            }
          >
            <WeddingSearchIcon
              name="filters"
              size={20}
            />

            <span>
              {expanded
                ? 'Fewer filters'
                : 'More filters'}
            </span>

            <span
              className={`gather-wedding-chevron ${
                expanded ? 'is-expanded' : ''
              }`}
            >
              <WeddingSearchIcon
                name="chevron"
                size={16}
              />
            </span>
          </button>

          <button
            type="submit"
            className="gather-wedding-explore"
          >
            <WeddingSearchIcon
              name="search"
              size={20}
            />

            <span>
              Explore{' '}
              {selectedCategory.label.toLowerCase()}
            </span>

            <WeddingSearchIcon
              name="arrow"
              size={19}
            />
          </button>
        </div>

        {errors.category && (
          <p
            className="gather-wedding-error"
            role="alert"
          >
            {errors.category}
          </p>
        )}
      </form>
    </section>
  );
}

export default WeddingSearch;