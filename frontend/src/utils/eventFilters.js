import {
  getEventOccasionKey,
  getEventOccasionLabel
} from './eventOccasions';

export const DEFAULT_EVENT_FILTERS = Object.freeze({
  search: '',
  status: 'ALL',
  type: 'ALL',
  sort: 'RECENT'
});

export const EVENT_STATUS_OPTIONS = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'PLANNED', label: 'Planned' },
  { value: 'COMPLETED', label: 'Completed' }
];

export const EVENT_TYPE_OPTIONS = [
  { value: 'ALL', label: 'All event types' },
  { value: 'WEDDING', label: 'Wedding' },
  { value: 'BIRTHDAY', label: 'Birthday' },
  { value: 'ENGAGEMENT', label: 'Engagement' },
  { value: 'BUSINESS', label: 'Corporate Event' },
  { value: 'CONFERENCE', label: 'Conference' },
  { value: 'GRADUATION', label: 'Graduation' },
  { value: 'ANNIVERSARY', label: 'Anniversary' },
  { value: 'PRIVATE_PARTY', label: 'Private Party' },
  { value: 'OTHER', label: 'Other Celebration' }
];

export const EVENT_SORT_OPTIONS = [
  { value: 'RECENT', label: 'Recently updated' },
  { value: 'UPCOMING', label: 'Upcoming date' },
  { value: 'OLDEST', label: 'Oldest created' },
  { value: 'NAME', label: 'Name A–Z' }
];

function normalizeText(value) {
  return typeof value === 'string'
    ? value.trim().toLowerCase()
    : '';
}

function getTimestamp(value, fallback = 0) {
  if (!value) {
    return fallback;
  }

  const timestamp = new Date(value).getTime();

  return Number.isFinite(timestamp)
    ? timestamp
    : fallback;
}

function matchesSearch(record, search) {
  const query = normalizeText(search);

  if (!query) {
    return true;
  }

  const searchableText = [
    record.event?.title,
    record.event?.description,
    record.event?.type,
    record.event?.occasion,
    getEventOccasionLabel(record.event, {
      fallback: '',
      otherLabel: 'Other Celebration'
    }),
    record.event?.city,
    record.event?.address,
    record.venue?.externalVenueName,
    record.venue?.externalVenueCity,
    record.venue?.externalVenueAddress,
    record.status
  ]
    .map(normalizeText)
    .join(' ');

  return query
    .split(/\s+/)
    .every((word) => searchableText.includes(word));
}

function getUpcomingTimestamp(record, now) {
  const timestamp = getTimestamp(
    record.event?.startDate,
    Number.POSITIVE_INFINITY
  );

  if (
    timestamp < now ||
    record.status === 'COMPLETED'
  ) {
    return Number.POSITIVE_INFINITY;
  }

  return timestamp;
}

function compareEvents(first, second, sort, now) {
  switch (sort) {
    case 'UPCOMING': {
      const firstDate = getUpcomingTimestamp(first, now);
      const secondDate = getUpcomingTimestamp(second, now);

      if (firstDate === secondDate) {
        return 0;
      }

      return firstDate < secondDate ? -1 : 1;
    }

    case 'OLDEST':
      return (
        getTimestamp(
          first.createdAt,
          Number.MAX_SAFE_INTEGER
        ) -
        getTimestamp(
          second.createdAt,
          Number.MAX_SAFE_INTEGER
        )
      );

    case 'NAME':
      return (
        normalizeText(first.event?.title) ||
        'untitled event'
      ).localeCompare(
        normalizeText(second.event?.title) ||
        'untitled event',
        'en'
      );

    case 'RECENT':
    default:
      return (
        getTimestamp(second.updatedAt || second.savedAt) -
        getTimestamp(first.updatedAt || first.savedAt)
      );
  }
}

export function filterAndSortEvents(
  events = [],
  filters = DEFAULT_EVENT_FILTERS
) {
  if (!Array.isArray(events)) {
    return [];
  }

  const activeFilters = {
    ...DEFAULT_EVENT_FILTERS,
    ...filters
  };

  const now = Date.now();

  return events
    .filter((record) => {
      if (!record?.event) {
        return false;
      }

      const matchesStatus =
        activeFilters.status === 'ALL' ||
        record.status === activeFilters.status;

      const matchesType =
        activeFilters.type === 'ALL' ||
        getEventOccasionKey(record.event) ===
          activeFilters.type;

      return (
        matchesStatus &&
        matchesType &&
        matchesSearch(record, activeFilters.search)
      );
    })
    .sort((first, second) =>
      compareEvents(
        first,
        second,
        activeFilters.sort,
        now
      )
    );
}

export function hasActiveEventFilters(
  filters = DEFAULT_EVENT_FILTERS
) {
  const activeFilters = {
    ...DEFAULT_EVENT_FILTERS,
    ...filters
  };

  return (
    normalizeText(activeFilters.search).length > 0 ||
    activeFilters.status !== DEFAULT_EVENT_FILTERS.status ||
    activeFilters.type !== DEFAULT_EVENT_FILTERS.type ||
    activeFilters.sort !== DEFAULT_EVENT_FILTERS.sort
  );
}