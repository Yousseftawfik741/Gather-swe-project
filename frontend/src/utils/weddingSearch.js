import { getWeddingSearchOptions } from './weddingSearchOptions';

export const WEDDING_CATEGORIES = Object.freeze([
  { value: 'venues', label: 'Venues' },
  { value: 'photography', label: 'Photography' },
  { value: 'decoration', label: 'Decoration' },
  { value: 'catering', label: 'Catering' },
  { value: 'planning', label: 'Planners' },
  { value: 'entertainment', label: 'Entertainment' }
]);

export const WEDDING_GUEST_OPTIONS = Object.freeze([
  { value: '', label: 'Any guest count' },
  ...getWeddingSearchOptions('venues').guestCounts
]);

export const WEDDING_BUDGET_OPTIONS = Object.freeze([
  { value: '', label: 'Any budget' },
  ...getWeddingSearchOptions('venues').budgets
]);

export const WEDDING_VENUE_TYPES = Object.freeze(
  getWeddingSearchOptions('venues').types.map(
    (type) => type.value
  )
);

export const MAX_LOCATION_LENGTH = 100;

export const INITIAL_WEDDING_SEARCH = Object.freeze({
  category: 'venues',
  location: '',
  date: '',
  guestRange: '',
  budget: '',
  venueType: '',
  serviceType: ''
});

export function getLocalDateString(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function normalizeText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function isSupportedOption(options, value) {
  return options.some((option) => option.value === value);
}

export function normalizeWeddingSearch(values = {}) {
  return {
    category: normalizeText(
      values.category ?? INITIAL_WEDDING_SEARCH.category
    ),
    location: normalizeText(values.location),
    date: normalizeText(values.date),
    guestRange: normalizeText(values.guestRange),
    budget: normalizeText(values.budget),
    venueType: normalizeText(values.venueType),
    serviceType: normalizeText(values.serviceType)
  };
}

export function isValidWeddingDate(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const parsedDate = new Date(`${value}T00:00:00Z`);

  if (Number.isNaN(parsedDate.getTime())) {
    return false;
  }

  return parsedDate.toISOString().slice(0, 10) === value;
}

function validateCategory(search, errors) {
  if (!isSupportedOption(WEDDING_CATEGORIES, search.category)) {
    errors.category = 'Please select a valid category.';
  }
}

function validateLocation(search, errors) {
  if (search.location.length > MAX_LOCATION_LENGTH) {
    errors.location =
      `Location must not exceed ${MAX_LOCATION_LENGTH} characters.`;
  }
}

function validateDate(search, today, errors) {
  if (!search.date) {
    return;
  }

  if (!isValidWeddingDate(search.date)) {
    errors.date = 'Please enter a valid wedding date.';
    return;
  }

  if (search.date < today) {
    errors.date = 'Your wedding date cannot be in the past.';
  }
}

function validateGuestCount(search, options, errors) {
  if (!search.guestRange) {
    return;
  }

  if (!options.supportsGuestCount) {
    errors.guestRange =
      'Guest capacity is not available for this category.';
    return;
  }

  if (
    !isSupportedOption(
      options.guestCounts,
      search.guestRange
    )
  ) {
    errors.guestRange =
      'Please select a valid guest count.';
  }
}

function validateBudget(search, options, errors) {
  if (
    search.budget &&
    !isSupportedOption(options.budgets, search.budget)
  ) {
    errors.budget = 'Please select a valid budget.';
  }
}

function validateVenueType(search, options, errors) {
  if (!search.venueType) {
    return;
  }

  if (search.category !== 'venues') {
    errors.venueType =
      'Venue type is only supported for venue searches.';
    return;
  }

  if (!isSupportedOption(options.types, search.venueType)) {
    errors.venueType =
      'Please select a valid venue type.';
  }
}

function validateServiceType(search, options, errors) {
  if (!search.serviceType) {
    return;
  }

  if (search.category === 'venues') {
    errors.serviceType =
      'Service type is not supported for venue searches.';
    return;
  }

  if (!isSupportedOption(options.types, search.serviceType)) {
    errors.serviceType =
      'Please select a valid service type.';
  }
}

export function validateWeddingSearch(
  values = {},
  today = getLocalDateString(),
  liveOptions
) {
  const search = normalizeWeddingSearch(values);
  const errors = {};
  const options = liveOptions || getWeddingSearchOptions(search.category);

  validateCategory(search, errors);
  validateLocation(search, errors);
  validateDate(search, today, errors);
  validateGuestCount(search, options, errors);
  validateBudget(search, options, errors);
  validateVenueType(search, options, errors);
  validateServiceType(search, options, errors);

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    values: search
  };
}

function buildSearchParameters(search) {
  const params = new URLSearchParams();

  params.set('occasion', 'wedding');

  const filters = {
    location: search.location,
    date: search.date,
    guestCount: search.guestRange,
    maxPrice: search.budget,
    venueType: search.venueType,
    collection: search.serviceType
  };

  Object.entries(filters).forEach(([key, value]) => {
    if (value) {
      params.set(key, value);
    }
  });

  if (search.category !== 'venues') {
    params.set('view', 'providers');
  }

  return params.toString();
}

export function buildWeddingSearchDestination(
  values = {},
  today = getLocalDateString(),
  liveOptions
) {
  const validation = validateWeddingSearch(values, today, liveOptions);

  if (!validation.isValid) {
    return {
      ...validation,
      destination: null
    };
  }

  const search = validation.values;
  const query = buildSearchParameters(search);

  const destination =
    search.category === 'venues'
      ? `/venues?${query}`
      : `/services/${search.category}?${query}`;

  return {
    ...validation,
    destination
  };
}