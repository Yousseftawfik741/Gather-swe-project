
import {
  DEFAULT_EVENT_FILTERS,
  EVENT_STATUS_OPTIONS,
  EVENT_TYPE_OPTIONS,
  EVENT_SORT_OPTIONS,
  hasActiveEventFilters
} from '../../utils/eventFilters';
import './EventFilters.css';

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m16 16 5 5" />
    </svg>
  );
}

function FilterSelect({
  id,
  label,
  value,
  options,
  onChange
}) {
  return (
    <div className="gather-filter-field">
      <label htmlFor={id}>{label}</label>

      <select
        id={id}
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
      >
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function EventFilters({
  filters = DEFAULT_EVENT_FILTERS,
  onChange,
  totalCount = 0,
  filteredCount = 0
}) {
  const activeFilters = {
    ...DEFAULT_EVENT_FILTERS,
    ...filters
  };

  const hasFilters =
    hasActiveEventFilters(activeFilters);

  function updateFilter(field, value) {
    if (typeof onChange !== 'function') {
      return;
    }

    onChange({
      ...activeFilters,
      [field]: value
    });
  }

  function resetFilters() {
    if (typeof onChange === 'function') {
      onChange({ ...DEFAULT_EVENT_FILTERS });
    }
  }

  return (
    <section
      className="gather-event-filters"
      aria-label="Search and filter events"
    >
      <div className="gather-filters-controls">
        <div className="gather-filter-field gather-filter-search">
          <label htmlFor="gather-event-search">
            Search events
          </label>

          <div className="gather-filter-search-wrapper">
            <SearchIcon />

            <input
              id="gather-event-search"
              type="search"
              value={activeFilters.search}
              placeholder="Search by name, city or venue..."
              onChange={(event) =>
                updateFilter('search', event.target.value)
              }
            />
          </div>
        </div>

        <FilterSelect
          id="gather-event-status"
          label="Status"
          value={activeFilters.status}
          options={EVENT_STATUS_OPTIONS}
          onChange={(value) =>
            updateFilter('status', value)
          }
        />

        <FilterSelect
          id="gather-event-type"
          label="Event type"
          value={activeFilters.type}
          options={EVENT_TYPE_OPTIONS}
          onChange={(value) =>
            updateFilter('type', value)
          }
        />

        <FilterSelect
          id="gather-event-sort"
          label="Sort by"
          value={activeFilters.sort}
          options={EVENT_SORT_OPTIONS}
          onChange={(value) =>
            updateFilter('sort', value)
          }
        />
      </div>

      <div className="gather-filters-summary">
        <p role="status" aria-live="polite">
          Showing <strong>{filteredCount}</strong> of{' '}
          <strong>{totalCount}</strong>{' '}
          {totalCount === 1 ? 'event' : 'events'}
        </p>

        {hasFilters && (
          <button
            type="button"
            className="gather-filter-reset"
            onClick={resetFilters}
          >
            Reset filters
          </button>
        )}
      </div>
    </section>
  );
}

export default EventFilters;
