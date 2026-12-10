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
  { value: '1-50', label: '1–50 guests' },
  { value: '51-100', label: '51–100 guests' },
  { value: '101-200', label: '101–200 guests' },
  { value: '201-300', label: '201–300 guests' },
  { value: '300+', label: '300+ guests' }
]);

export const WEDDING_BUDGET_OPTIONS = Object.freeze([
  { value: '', label: 'Any budget' },
  { value: 'under-50000', label: 'Under EGP 50,000' },
  { value: '50000-100000', label: 'EGP 50,000–100,000' },
  { value: '100000-200000', label: 'EGP 100,000–200,000' },
  { value: '200000-500000', label: 'EGP 200,000–500,000' },
  { value: '500000+', label: 'EGP 500,000+' }
]);

export const WEDDING_VENUE_TYPES = Object.freeze([
  'Gardens',
  'Ballrooms',
  'Outdoor'
]);

export const MAX_LOCATION_LENGTH = 100;

export const INITIAL_WEDDING_SEARCH = Object.freeze({
  category: 'venues',
  location: '',
  date: '',
  guestRange: '',
  budget: '',
  venueType: ''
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
    venueType: normalizeText(values.venueType)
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

export function validateWeddingSearch(
  values = {},
  today = getLocalDateString()
) {
  const search = normalizeWeddingSearch(values);
  const errors = {};

  if (!isSupportedOption(WEDDING_CATEGORIES, search.category)) {
    errors.category = 'Please select a valid category.';
  }

  if (search.location.length > MAX_LOCATION_LENGTH) {
    errors.location =
      `Location must not exceed ${MAX_LOCATION_LENGTH} characters.`;
  }

  if (search.date) {
    if (!isValidWeddingDate(search.date)) {
      errors.date = 'Please enter a valid wedding date.';
    } else if (search.date < today) {
      errors.date = 'Your wedding date cannot be in the past.';
    }
  }

  if (
    !isSupportedOption(
      WEDDING_GUEST_OPTIONS,
      search.guestRange
    )
  ) {
    errors.guestRange = 'Please select a valid guest count.';
  }

  if (
    !isSupportedOption(
      WEDDING_BUDGET_OPTIONS,
      search.budget
    )
  ) {
    errors.budget = 'Please select a valid budget.';
  }

  if (
    search.venueType &&
    !WEDDING_VENUE_TYPES.includes(search.venueType)
  ) {
    errors.venueType = 'Please select a valid venue type.';
  }

  if (
    search.venueType &&
    search.category !== 'venues'
  ) {
    errors.venueType =
      'Venue type is only supported for venue searches.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    values: search
  };
}

export function buildWeddingSearchDestination(
  values = {},
  today = getLocalDateString()
) {
  const validation = validateWeddingSearch(values, today);

  if (!validation.isValid) {
    return {
      ...validation,
      destination: null
    };
  }

  const search = validation.values;
  const params = new URLSearchParams();

  params.set('occasion', 'wedding');

  if (search.category !== 'venues') {
    params.set('category', search.category);
  }

  if (search.location) {
    params.set('location', search.location);
  }

  if (search.date) {
    params.set('date', search.date);
  }

  if (search.guestRange) {
    params.set('guestRange', search.guestRange);
  }

  if (search.budget) {
    params.set('budget', search.budget);
  }

  if (search.venueType) {
    params.set('venueType', search.venueType);
  }

  const query = params.toString();

  const destination =
    search.category === 'venues'
      ? `/venues?${query}`
      : `/events/weddings?${query}#wedding-marketplace`;

  return {
    ...validation,
    destination
  };
}