import {
  WEDDING_CATEGORIES,
  WEDDING_GUEST_OPTIONS,
  WEDDING_BUDGET_OPTIONS,
  WEDDING_VENUE_TYPES,
  INITIAL_WEDDING_SEARCH,
  MAX_LOCATION_LENGTH,
  getLocalDateString,
  normalizeWeddingSearch,
  isValidWeddingDate,
  validateWeddingSearch,
  buildWeddingSearchDestination
} from './weddingSearch';

import {
  getWeddingSearchOptions
} from './weddingSearchOptions';

import { venues } from '../data/venues';

const TODAY = '2026-12-10';

const SERVICE_CATEGORIES = [
  'photography',
  'decoration',
  'catering',
  'planning',
  'entertainment'
];

const VALID_VENUE_SEARCH = {
  category: 'venues',
  location: 'New Cairo',
  date: '2027-06-15',
  guestRange: '300',
  budget: '45000',
  venueType: 'Gardens'
};

describe('Wedding search configuration', () => {
  test('provides six supported categories', () => {
    expect(WEDDING_CATEGORIES).toHaveLength(6);
  });

  test('uses venues as the default category', () => {
    expect(INITIAL_WEDDING_SEARCH.category).toBe('venues');
  });

  test('provides an unrestricted guest option', () => {
    expect(WEDDING_GUEST_OPTIONS[0].value).toBe('');
  });

  test('provides an unrestricted budget option', () => {
    expect(WEDDING_BUDGET_OPTIONS[0].value).toBe('');
  });

  test('provides venue types from the shared dataset', () => {
    const expectedTypes = [
      ...new Set(venues.map((venue) => venue.type))
    ].sort();

    expect([...WEDDING_VENUE_TYPES].sort())
      .toEqual(expectedTypes);
  });

  test('provides guest counts from the shared dataset', () => {
    const expectedCapacities = [
      ...new Set(venues.map((venue) => venue.capacity))
    ].sort((a, b) => a - b).map(String);

    expect(
      WEDDING_GUEST_OPTIONS.slice(1).map(
        (option) => option.value
      )
    ).toEqual(expectedCapacities);
  });

  test('provides budgets from the shared dataset', () => {
    const expectedPrices = [
      ...new Set(venues.map((venue) => venue.price))
    ].sort((a, b) => a - b).map(String);

    expect(
      WEDDING_BUDGET_OPTIONS.slice(1).map(
        (option) => option.value
      )
    ).toEqual(expectedPrices);
  });

  test.each(SERVICE_CATEGORIES)(
    'provides category-specific options for %s',
    (category) => {
      const options = getWeddingSearchOptions(category);

      expect(options.locations.length).toBeGreaterThan(0);
      expect(options.types.length).toBeGreaterThan(0);
      expect(options.budgets.length).toBeGreaterThan(0);
      expect(options.guestCounts).toEqual([]);
      expect(options.supportsGuestCount).toBe(false);
      expect(options.supportsDateAvailability).toBe(false);
    }
  );
});

describe('Wedding search normalization', () => {
  test('trims unnecessary whitespace', () => {
    const result = normalizeWeddingSearch({
      category: ' venues ',
      location: '  New Cairo  ',
      date: ' 2027-06-15 ',
      guestRange: ' 300 ',
      budget: ' 45000 ',
      venueType: ' Gardens ',
      serviceType: ' '
    });

    expect(result).toEqual({
      ...VALID_VENUE_SEARCH,
      serviceType: ''
    });
  });

  test('provides default values for missing fields', () => {
    expect(normalizeWeddingSearch())
      .toEqual(INITIAL_WEDDING_SEARCH);
  });

  test('handles non-string optional values safely', () => {
    const result = normalizeWeddingSearch({
      location: 123,
      date: null,
      guestRange: false,
      budget: {},
      venueType: [],
      serviceType: 123
    });

    expect(result.location).toBe('');
    expect(result.date).toBe('');
    expect(result.guestRange).toBe('');
    expect(result.budget).toBe('');
    expect(result.venueType).toBe('');
    expect(result.serviceType).toBe('');
  });

  test('normalizes service types', () => {
    const result = normalizeWeddingSearch({
      category: ' photography ',
      serviceType: ' editorial-portraits '
    });

    expect(result.category).toBe('photography');
    expect(result.serviceType).toBe('editorial-portraits');
  });
});

describe('Wedding date validation', () => {
  test('formats the local calendar date correctly', () => {
    expect(
      getLocalDateString(new Date(2027, 0, 5))
    ).toBe('2027-01-05');
  });

  test.each([
    '2026-12-10',
    '2027-01-01',
    '2028-02-29'
  ])('accepts valid calendar date %s', (date) => {
    expect(isValidWeddingDate(date)).toBe(true);
  });

  test.each([
    '',
    'invalid',
    '2027-2-01',
    '2027-02-30',
    '2027-02-29',
    '2027-13-01',
    '2027-00-10',
    '2027-01-00',
    null,
    123
  ])('rejects invalid calendar date %s', (date) => {
    expect(isValidWeddingDate(date)).toBe(false);
  });
});

describe('Wedding search validation', () => {
  test('accepts an empty optional search', () => {
    const result = validateWeddingSearch(
      INITIAL_WEDDING_SEARCH,
      TODAY
    );

    expect(result.isValid).toBe(true);
    expect(result.errors).toEqual({});
  });

  test('accepts a complete valid venue search', () => {
    const result = validateWeddingSearch(
      VALID_VENUE_SEARCH,
      TODAY
    );

    expect(result.isValid).toBe(true);
  });

  test('rejects unsupported categories', () => {
    const result = validateWeddingSearch({
      category: 'unknown'
    }, TODAY);

    expect(result.isValid).toBe(false);
    expect(result.errors.category).toBeDefined();
  });

  test('rejects a location exceeding the length limit', () => {
    const result = validateWeddingSearch({
      location: 'a'.repeat(MAX_LOCATION_LENGTH + 1)
    }, TODAY);

    expect(result.isValid).toBe(false);
    expect(result.errors.location).toBeDefined();
  });

  test('accepts a location at the length limit', () => {
    const result = validateWeddingSearch({
      location: 'a'.repeat(MAX_LOCATION_LENGTH)
    }, TODAY);

    expect(result.isValid).toBe(true);
  });

  test('rejects past wedding dates', () => {
    const result = validateWeddingSearch({
      date: '2026-12-09'
    }, TODAY);

    expect(result.isValid).toBe(false);
    expect(result.errors.date).toMatch(/past/i);
  });

  test('accepts the current date', () => {
    const result = validateWeddingSearch({
      date: TODAY
    }, TODAY);

    expect(result.isValid).toBe(true);
  });

  test('rejects impossible wedding dates', () => {
    const result = validateWeddingSearch({
      date: '2027-02-30'
    }, TODAY);

    expect(result.isValid).toBe(false);
    expect(result.errors.date).toBeDefined();
  });

  test('rejects unsupported guest counts', () => {
    const result = validateWeddingSearch({
      guestRange: '999999'
    }, TODAY);

    expect(result.isValid).toBe(false);
    expect(result.errors.guestRange).toBeDefined();
  });

  test('rejects unsupported budgets', () => {
    const result = validateWeddingSearch({
      budget: 'invalid-budget'
    }, TODAY);

    expect(result.isValid).toBe(false);
    expect(result.errors.budget).toBeDefined();
  });

  test('rejects unsupported venue types', () => {
    const result = validateWeddingSearch({
      venueType: 'unknown'
    }, TODAY);

    expect(result.isValid).toBe(false);
    expect(result.errors.venueType).toBeDefined();
  });

  test('rejects venue types for service categories', () => {
    const result = validateWeddingSearch({
      category: 'photography',
      venueType: 'Gardens'
    }, TODAY);

    expect(result.isValid).toBe(false);
    expect(result.errors.venueType).toBeDefined();
  });

  test('rejects service types for venue searches', () => {
    const result = validateWeddingSearch({
      category: 'venues',
      serviceType: 'editorial-portraits'
    }, TODAY);

    expect(result.isValid).toBe(false);
    expect(result.errors.serviceType).toBeDefined();
  });

  test('rejects unsupported service types', () => {
    const result = validateWeddingSearch({
      category: 'photography',
      serviceType: 'unknown'
    }, TODAY);

    expect(result.isValid).toBe(false);
    expect(result.errors.serviceType).toBeDefined();
  });

  test('rejects service types from another category', () => {
    const result = validateWeddingSearch({
      category: 'photography',
      serviceType: 'floral-design'
    }, TODAY);

    expect(result.isValid).toBe(false);
    expect(result.errors.serviceType).toBeDefined();
  });

  test.each(SERVICE_CATEGORIES)(
    'rejects guest counts for %s',
    (category) => {
      const result = validateWeddingSearch({
        category,
        guestRange: '300'
      }, TODAY);

      expect(result.isValid).toBe(false);
      expect(result.errors.guestRange).toBeDefined();
    }
  );

  test.each(SERVICE_CATEGORIES)(
    'accepts valid service filters for %s',
    (category) => {
      const options = getWeddingSearchOptions(category);

      const result = validateWeddingSearch({
        category,
        location: options.locations[0],
        serviceType: options.types[0].value,
        budget: options.budgets[0].value,
        date: '2027-06-15'
      }, TODAY);

      expect(result.isValid).toBe(true);
      expect(result.errors).toEqual({});
    }
  );

  test('returns multiple validation errors together', () => {
    const result = validateWeddingSearch({
      category: 'invalid',
      date: '2020-01-01',
      guestRange: 'invalid',
      budget: 'invalid'
    }, TODAY);

    expect(result.isValid).toBe(false);
    expect(Object.keys(result.errors)).toHaveLength(4);
  });
});

describe('Wedding search destinations', () => {
  test('builds the default wedding venue destination', () => {
    const result = buildWeddingSearchDestination(
      INITIAL_WEDDING_SEARCH,
      TODAY
    );

    expect(result.destination).toBe(
      '/venues?occasion=wedding'
    );
  });

  test('preserves all selected venue search criteria', () => {
    const result = buildWeddingSearchDestination(
      VALID_VENUE_SEARCH,
      TODAY
    );

    expect(result.isValid).toBe(true);

    const url = new URL(
      result.destination,
      'https://gather.example'
    );

    expect(url.pathname).toBe('/venues');
    expect(url.searchParams.get('occasion')).toBe('wedding');
    expect(url.searchParams.get('location')).toBe('New Cairo');
    expect(url.searchParams.get('date')).toBe('2027-06-15');
    expect(url.searchParams.get('guestCount')).toBe('300');
    expect(url.searchParams.get('maxPrice')).toBe('45000');
    expect(url.searchParams.get('venueType')).toBe('Gardens');
    expect(url.searchParams.has('guestRange')).toBe(false);
    expect(url.searchParams.has('budget')).toBe(false);
    expect(url.searchParams.has('view')).toBe(false);
  });

  test('safely encodes special characters in locations', () => {
    const location = 'Cairo & Giza #1?';

    const result = buildWeddingSearchDestination({
      location
    }, TODAY);

    const url = new URL(
      result.destination,
      'https://gather.example'
    );

    expect(url.searchParams.get('location')).toBe(location);
    expect(url.hash).toBe('');
  });

  test('preserves Arabic location names', () => {
    const location = '\u0627\u0644\u0642\u0627\u0647\u0631\u0629';

    const result = buildWeddingSearchDestination({
      location
    }, TODAY);

    const url = new URL(
      result.destination,
      'https://gather.example'
    );

    expect(url.searchParams.get('location')).toBe(location);
  });

  test('rejects obsolete open-ended range values', () => {
    const result = buildWeddingSearchDestination({
      guestRange: '300+',
      budget: '500000+'
    }, TODAY);

    expect(result.isValid).toBe(false);
    expect(result.destination).toBeNull();
    expect(result.errors.guestRange).toBeDefined();
    expect(result.errors.budget).toBeDefined();
  });

  test.each(SERVICE_CATEGORIES)(
    'routes empty %s searches to all providers',
    (category) => {
      const result = buildWeddingSearchDestination({
        category
      }, TODAY);

      expect(result.isValid).toBe(true);

      expect(result.destination).toBe(
        `/services/${category}?occasion=wedding&view=providers`
      );
    }
  );

  test.each(SERVICE_CATEGORIES)(
    'preserves selected filters for %s',
    (category) => {
      const options = getWeddingSearchOptions(category);

      const result = buildWeddingSearchDestination({
        category,
        location: options.locations[0],
        date: '2027-06-15',
        serviceType: options.types[0].value,
        budget: options.budgets[0].value
      }, TODAY);

      expect(result.isValid).toBe(true);

      const url = new URL(
        result.destination,
        'https://gather.example'
      );

      expect(url.pathname).toBe(`/services/${category}`);

      expect(url.searchParams.get('occasion'))
        .toBe('wedding');

      expect(url.searchParams.get('location'))
        .toBe(options.locations[0]);

      expect(url.searchParams.get('date'))
        .toBe('2027-06-15');

      expect(url.searchParams.get('collection'))
        .toBe(options.types[0].value);

      expect(url.searchParams.get('maxPrice'))
        .toBe(options.budgets[0].value);

      expect(url.searchParams.get('view'))
        .toBe('providers');

      expect(url.searchParams.has('guestCount'))
        .toBe(false);

      expect(url.searchParams.has('venueType'))
        .toBe(false);
    }
  );

  test('does not build a destination for invalid searches', () => {
    const result = buildWeddingSearchDestination({
      date: '2020-01-01'
    }, TODAY);

    expect(result.isValid).toBe(false);
    expect(result.destination).toBeNull();
  });

  test('omits empty optional parameters', () => {
    const result = buildWeddingSearchDestination({
      location: '   ',
      date: '',
      guestRange: '',
      budget: '',
      venueType: '',
      serviceType: ''
    }, TODAY);

    expect(result.destination).toBe(
      '/venues?occasion=wedding'
    );
  });
});