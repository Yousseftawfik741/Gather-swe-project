
import { useState } from 'react';
import { useLiveDiscoveryOptions } from '../utils/useLiveDiscoveryOptions';
import { useNavigate } from 'react-router-dom';

import {
  BIRTHDAY_CATEGORIES,
  INITIAL_BIRTHDAY_SEARCH,
  buildBirthdaySearchDestination,
  getLocalDateString
} from '../utils/birthdaySearch';

import {
  getBirthdaySearchOptions
} from '../utils/birthdaySearchOptions';

import './BirthdaySearch.css';

const categoryIcons = {
  venues: '⌂',
  decoration: '✧',
  photography: '◎',
  catering: '♨',
  entertainment: '♫',
  planning: '▦'
};

function BirthdaySearch() {
  const navigate = useNavigate();

  const [values, setValues] = useState({
    ...INITIAL_BIRTHDAY_SEARCH
  });

  const [errors, setErrors] = useState({});
  const [showAdvanced, setShowAdvanced] = useState(false);

  const options = useLiveDiscoveryOptions('birthday', values.category, getBirthdaySearchOptions);
  const isVenueSearch = values.category === 'venues';

  function updateField(field, value) {
    setValues((previous) => ({
      ...previous,
      [field]: value
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: ''
    }));
  }

  function changeCategory(category) {
    setValues((previous) => ({
      ...INITIAL_BIRTHDAY_SEARCH,
      category,
      date: previous.date
    }));

    setErrors({});
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const result = buildBirthdaySearchDestination(values, getLocalDateString(), options);

    setErrors(result.errors);

    if (!result.isValid) {
      return;
    }

    await navigate(result.destination);
    window.scrollTo(0, 0);
  }

  function renderError(field) {
    return errors[field] ? (
      <span
        className="birthday-search-error"
        id={`birthday-error-${field}`}
        role="alert"
      >
        {errors[field]}
      </span>
    ) : null;
  }

  function renderSelect(field, label, items, placeholder) {
    return (
      <div className="birthday-search-field">
        <label htmlFor={`birthday-${field}`}>
          {label}
        </label>

        <select
          id={`birthday-${field}`}
          value={values[field]}
          onChange={(event) =>
            updateField(field, event.target.value)
          }
          aria-invalid={Boolean(errors[field])}
          aria-describedby={
            errors[field]
              ? `birthday-error-${field}`
              : undefined
          }
        >
          <option value="">{placeholder}</option>

          {items.map((item) => (
            <option
              key={item.value}
              value={item.value}
            >
              {item.label}
            </option>
          ))}
        </select>

        {renderError(field)}
      </div>
    );
  }

  function renderLocationField() {
    if (isVenueSearch) {
      return (
        <div className="birthday-search-field">
          <label htmlFor="birthday-location">
            Location
          </label>

          <input
            id="birthday-location"
            type="text"
            list="birthday-location-options"
            placeholder="Choose a city"
            value={values.location}
            maxLength={100}
            onChange={(event) =>
              updateField('location', event.target.value)
            }
            aria-invalid={Boolean(errors.location)}
            aria-describedby={
              errors.location
                ? 'birthday-error-location'
                : undefined
            }
          />

          <datalist id="birthday-location-options">
            {options.locations.map((location) => (
              <option
                key={location}
                value={location}
              />
            ))}
          </datalist>

          {renderError('location')}
        </div>
      );
    }

    return renderSelect(
      'location',
      'Location',
      options.locations.map((location) => ({
        value: location,
        label: location
      })),
      'All available locations'
    );
  }

  return (
    <section
      className="birthday-search"
      id="birthday-search"
    >
      <div className="birthday-search-heading">
        <span className="birthday-search-eyebrow">
          LET THE CELEBRATION BEGIN
        </span>

        <h2>
          Find everything for your
          <br />
          <em>special day.</em>
        </h2>

        <p>
          Discover the perfect places and services
          for a birthday worth remembering.
        </p>
      </div>

      <div className="birthday-search-panel">
        <fieldset
          className="birthday-search-categories"
          style={{
            border: 0,
            padding: 0,
            margin: 0,
            minWidth: 0
          }}
        >
          <legend
            style={{
              position: 'absolute',
              width: '1px',
              height: '1px',
              padding: 0,
              margin: '-1px',
              overflow: 'hidden',
              clip: 'rect(0, 0, 0, 0)',
              whiteSpace: 'nowrap',
              border: 0
            }}
          >
            Birthday search categories
          </legend>

          {BIRTHDAY_CATEGORIES.map((category) => (
            <button
              key={category.value}
              type="button"
              className={`birthday-search-category ${
                values.category === category.value
                  ? 'active'
                  : ''
              }`}
              aria-pressed={
                values.category === category.value
              }
              onClick={() =>
                changeCategory(category.value)
              }
            >
              <span
                className="birthday-category-icon"
                aria-hidden="true"
              >
                {categoryIcons[category.value]}
              </span>{' '}
              <span>{category.label}</span>
            </button>
          ))}
        </fieldset>

        <form
          className="birthday-search-form"
          onSubmit={handleSubmit}
          noValidate
        >
          {options.supportsMarketplaceSearch ? (
            <>
              <div className="birthday-search-fields">
                {renderLocationField()}

                <div className="birthday-search-field">
                  <label htmlFor="birthday-date">
                    Birthday date
                  </label>

                  <input
                    id="birthday-date"
                    type="date"
                    min={getLocalDateString()}
                    value={values.date}
                    onChange={(event) =>
                      updateField('date', event.target.value)
                    }
                    aria-invalid={Boolean(errors.date)}
                    aria-describedby={
                      errors.date
                        ? 'birthday-error-date'
                        : undefined
                    }
                  />

                  {renderError('date')}
                </div>

                {options.supportsGuestCount
                  ? renderSelect(
                      'guestCount',
                      'Guests',
                      options.guestCounts,
                      'Number of guests'
                    )
                  : renderSelect(
                      'serviceType',
                      'Service type',
                      options.types,
                      'Any service type'
                    )}
              </div>

              {showAdvanced && (
                <div
                  className="birthday-advanced-fields"
                  id="birthday-advanced-fields"
                >
                  {renderSelect(
                    'budget',
                    'Maximum budget',
                    options.budgets,
                    'Any budget'
                  )}

                  {isVenueSearch &&
                    renderSelect(
                      'venueType',
                      'Venue type',
                      options.types,
                      'Any venue type'
                    )}
                </div>
              )}

              {values.date && (
                <p className="birthday-availability-note">
                  Date availability must be confirmed
                  with the provider.
                </p>
              )}

              <div className="birthday-search-actions">
                <button
                  type="button"
                  className="birthday-advanced-button"
                  aria-expanded={showAdvanced}
                  aria-controls={
                    showAdvanced
                      ? 'birthday-advanced-fields'
                      : undefined
                  }
                  onClick={() =>
                    setShowAdvanced((previous) => !previous)
                  }
                >
                  <span aria-hidden="true">☷</span>{' '}
                  {showAdvanced
                    ? 'Hide advanced filters'
                    : 'Advanced filters'}
                </button>

                <button
                  type="submit"
                  className="birthday-search-submit"
                >
                  Find my celebration{' '}
                  <span aria-hidden="true">↗</span>
                </button>
              </div>
            </>
          ) : (
            <div
              className="birthday-search-notice"
              aria-live="polite"
            >
              <span aria-hidden="true">✧</span>

              <h3>
                More birthday services are on the way.
              </h3>

              <p>
                This category will be available when
                birthday service collections are connected.
              </p>

              <button
                type="button"
                onClick={() => changeCategory('venues')}
              >
                Explore birthday venues
              </button>
            </div>
          )}

          {renderError('category')}
        </form>
      </div>
    </section>
  );
}

export default BirthdaySearch;
