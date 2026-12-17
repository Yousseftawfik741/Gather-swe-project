import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import WeddingSearchIcon from './WeddingSearchIcon';
import {
  WEDDING_CATEGORIES,
  WEDDING_GUEST_OPTIONS,
  WEDDING_BUDGET_OPTIONS,
  INITIAL_WEDDING_SEARCH,
  MAX_LOCATION_LENGTH,
  getLocalDateString,
  buildWeddingSearchDestination
} from '../utils/weddingSearch';
import { scrollToWeddingService } from '../utils/weddingNavigation';
import './WeddingSearch.css';

function WeddingSearch() {
  const navigate = useNavigate();

  const [search, setSearch] = useState({
    ...INITIAL_WEDDING_SEARCH
  });

  const [expanded, setExpanded] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(null);

  const selectedCategory = WEDDING_CATEGORIES.find(
    (category) => category.value === search.category
  );

  function updateField(field, value) {
    setSearch((current) => ({
      ...current,
      [field]: value
    }));

    setErrors({});
    setSubmitted(null);
  }

  function selectCategory(category) {
    setSearch((current) => ({
      ...current,
      category,
      venueType: ''
    }));

    setErrors({});
    setSubmitted(null);
  }

  function handleSubmit(event) {
    event.preventDefault();

    const result = buildWeddingSearchDestination(search);

    setErrors(result.errors);

    if (!result.isValid) {
      setSubmitted(null);

      if (result.errors.guestRange || result.errors.budget) {
        setExpanded(true);
      }

      return;
    }

    if (result.values.category === 'venues') {
      setSubmitted(null);
      void navigate(result.destination);
      window.scrollTo(0, 0);
      return;
    }

    setSubmitted(result);
    scrollToWeddingService(result.values.category);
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
            Discover your
            <span>dream wedding.</span>
          </h2>

          <p>
            Find extraordinary places and exceptional
            professionals for your perfect celebration.
          </p>
        </div>
      </div>

      <div
        className="gather-wedding-categories"
        role="group"
        aria-label="Wedding service categories"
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
            aria-pressed={search.category === category.value}
            onClick={() => selectCategory(category.value)}
          >
            <WeddingSearchIcon
              name={category.value}
              size={30}
            />

            <span>{category.label}</span>
          </button>
        ))}
      </div>

      <form
        className="gather-wedding-search-panel"
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="gather-wedding-primary-fields">
          <div className="gather-wedding-field">
            <label htmlFor="wedding-search-location">
              <WeddingSearchIcon name="location" size={18} />
              Location
            </label>

            <input
              id="wedding-search-location"
              type="text"
              value={search.location}
              maxLength={MAX_LOCATION_LENGTH}
              placeholder="Where is your wedding?"
              onChange={(event) =>
                updateField('location', event.target.value)
              }
              aria-invalid={Boolean(errors.location)}
              aria-describedby={
                errors.location
                  ? 'wedding-location-error'
                  : undefined
              }
            />

            {errors.location && (
              <p
                id="wedding-location-error"
                className="gather-wedding-error"
                role="alert"
              >
                {errors.location}
              </p>
            )}
          </div>

          <div className="gather-wedding-field">
            <label htmlFor="wedding-search-date">
              <WeddingSearchIcon name="calendar" size={18} />
              Wedding date
            </label>

            <input
              id="wedding-search-date"
              type="date"
              min={getLocalDateString()}
              value={search.date}
              onChange={(event) =>
                updateField('date', event.target.value)
              }
              aria-invalid={Boolean(errors.date)}
              aria-describedby={
                errors.date
                  ? 'wedding-date-error'
                  : undefined
              }
            />

            {errors.date && (
              <p
                id="wedding-date-error"
                className="gather-wedding-error"
                role="alert"
              >
                {errors.date}
              </p>
            )}
          </div>
        </div>

        <div
          id="wedding-advanced-filters"
          className="gather-wedding-advanced-fields"
          hidden={!expanded}
        >
          <div className="gather-wedding-field">
            <label htmlFor="wedding-search-guests">
              <WeddingSearchIcon name="guests" size={18} />
              Guest count
            </label>

            <select
              id="wedding-search-guests"
              value={search.guestRange}
              onChange={(event) =>
                updateField('guestRange', event.target.value)
              }
              aria-invalid={Boolean(errors.guestRange)}
              aria-describedby={
                errors.guestRange
                  ? 'wedding-guests-error'
                  : undefined
              }
            >
              {WEDDING_GUEST_OPTIONS.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>

            {errors.guestRange && (
              <p
                id="wedding-guests-error"
                className="gather-wedding-error"
                role="alert"
              >
                {errors.guestRange}
              </p>
            )}
          </div>

          <div className="gather-wedding-field">
            <label htmlFor="wedding-search-budget">
              <WeddingSearchIcon name="budget" size={18} />
              Budget
            </label>

            <select
              id="wedding-search-budget"
              value={search.budget}
              onChange={(event) =>
                updateField('budget', event.target.value)
              }
              aria-invalid={Boolean(errors.budget)}
              aria-describedby={
                errors.budget
                  ? 'wedding-budget-error'
                  : undefined
              }
            >
              {WEDDING_BUDGET_OPTIONS.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>

            {errors.budget && (
              <p
                id="wedding-budget-error"
                className="gather-wedding-error"
                role="alert"
              >
                {errors.budget}
              </p>
            )}
          </div>
        </div>

        <div className="gather-wedding-search-actions">
          <button
            type="button"
            className="gather-wedding-filter-toggle"
            aria-expanded={expanded}
            aria-controls="wedding-advanced-filters"
            onClick={() => setExpanded((current) => !current)}
          >
            <WeddingSearchIcon name="filters" size={20} />

            <span>
              {expanded ? 'Fewer filters' : 'More filters'}
            </span>

            <span
              className={`gather-wedding-chevron ${
                expanded ? 'is-expanded' : ''
              }`}
            >
              <WeddingSearchIcon name="chevron" size={16} />
            </span>
          </button>

          <button
            type="submit"
            className="gather-wedding-explore"
          >
            <WeddingSearchIcon name="search" size={20} />

            <span>
              Explore {selectedCategory.label.toLowerCase()}
            </span>

            <WeddingSearchIcon name="arrow" size={19} />
          </button>
        </div>

        {errors.category && (
          <p className="gather-wedding-error" role="alert">
            {errors.category}
          </p>
        )}

        {submitted && (
          <output
            className="gather-wedding-search-feedback"
            style={{ display: 'block' }}
          >
            <strong>
              Explore {selectedCategory.label.toLowerCase()} collections.
            </strong>

            <p>
              {selectedCategory.label}
              {' · '}
              {submitted.values.location || 'All locations'}
              {' · '}
              {submitted.values.date || 'Any date'}
            </p>

            <p>
              {
                WEDDING_GUEST_OPTIONS.find(
                  (option) =>
                    option.value === submitted.values.guestRange
                )?.label
              }
              {' · '}
              {
                WEDDING_BUDGET_OPTIONS.find(
                  (option) =>
                    option.value === submitted.values.budget
                )?.label
              }
            </p>

            <small>
              Service filtering and date availability
              are not connected yet.
            </small>
          </output>
        )}
      </form>
    </section>
  );
}

export default WeddingSearch;