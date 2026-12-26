
import {
  getBirthdaySearchOptions
} from './birthdaySearchOptions';

export const BIRTHDAY_CATEGORIES = Object.freeze([
  { value: 'venues', label: 'Venues' },
  { value: 'decoration', label: 'Decoration' },
  { value: 'photography', label: 'Photography' },
  { value: 'catering', label: 'Catering' },
  { value: 'entertainment', label: 'Entertainment' },
  { value: 'planning', label: 'Planning' }
]);

export const INITIAL_BIRTHDAY_SEARCH = Object.freeze({
  category: 'venues',
  location: '',
  date: '',
  guestCount: '',
  budget: '',
  venueType: '',
  serviceType: ''
});

export const MAX_LOCATION_LENGTH = 100;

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
  return options.some(
    (option) => option.value === value
  );
}

export function normalizeBirthdaySearch(values = {}) {
  return {
    category: normalizeText(
      values.category ?? INITIAL_BIRTHDAY_SEARCH.category
    ),
    location: normalizeText(values.location),
    date: normalizeText(values.date),
    guestCount: normalizeText(values.guestCount),
    budget: normalizeText(values.budget),
    venueType: normalizeText(values.venueType),
    serviceType: normalizeText(values.serviceType)
  };
}

export function isValidBirthdayDate(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const parsedDate = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === value
  );
}

function validateCategory(search, options, errors) {
  if (!isSupportedOption(BIRTHDAY_CATEGORIES, search.category)) {
    errors.category = 'Please select a valid category.';
    return;
  }

  if (!options.supportsMarketplaceSearch) {
    errors.category =
      'Birthday service search is not available yet.';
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

  if (!isValidBirthdayDate(search.date)) {
    errors.date = 'Please enter a valid birthday date.';
    return;
  }

  if (search.date < today) {
    errors.date = 'Your birthday date cannot be in the past.';
  }
}

function validateGuestCount(search, options, errors) {
  if (!search.guestCount) {
    return;
  }

  if (!options.supportsGuestCount) {
    errors.guestCount =
      'Guest capacity is not available for this category.';
    return;
  }

  if (!isSupportedOption(options.guestCounts, search.guestCount)) {
    errors.guestCount = 'Please select a valid guest count.';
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
    errors.venueType = 'Please select a valid venue type.';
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
    errors.serviceType = 'Please select a valid service type.';
  }
}

export function validateBirthdaySearch(
  values = {},
  today = getLocalDateString(),
  liveOptions
) {
  const search = normalizeBirthdaySearch(values);
  const options = liveOptions || getBirthdaySearchOptions(search.category);
  const errors = {};

  validateCategory(search, options, errors);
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

export function buildBirthdaySearchDestination(
  values = {},
  today = getLocalDateString(),
  liveOptions
) {
  const validation = validateBirthdaySearch(values, today, liveOptions);

  if (!validation.isValid) {
    return {
      ...validation,
      destination: null
    };
  }

  const search = validation.values;
  const parameters = new URLSearchParams();

  parameters.set('occasion', 'birthday');

  const filters = {
    location: search.location,
    date: search.date,
    guestCount: search.guestCount,
    maxPrice: search.budget,
    venueType: search.venueType,
    collection: search.serviceType
  };

  Object.entries(filters).forEach(([key, value]) => {
    if (value) {
      parameters.set(key, value);
    }
  });

  if (search.category !== 'venues') {
    parameters.set('view', 'providers');
  }

  const destination =
    search.category === 'venues'
      ? `/venues?${parameters.toString()}`
      : `/services/${search.category}?${parameters.toString()}`;

  return {
    ...validation,
    destination
  };
}
