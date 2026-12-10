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

const TODAY = '2026-12-10';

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

  test('provides three popular venue types', () => {
    expect(WEDDING_VENUE_TYPES).toEqual([
      'Gardens',
      'Ballrooms',
      'Outdoor'
    ]);
  });
});

describe('Wedding search normalization', () => {
  test('trims unnecessary whitespace', () => {
    const result = normalizeWeddingSearch({
      category: ' venues ',
      location: '  New Cairo  ',
      date: ' 2027-06-15 ',
      guestRange: ' 101-200 ',
      budget: ' 50000-100000 ',
      venueType: ' Gardens '
    });

    expect(result).toEqual({
      category: 'venues',
      location: 'New Cairo',
      date: '2027-06-15',
      guestRange: '101-200',
      budget: '50000-100000',
      venueType: 'Gardens'
    });
  });

  test('provides default values for missing fields', () => {
    expect(normalizeWeddingSearch()).toEqual(
      INITIAL_WEDDING_SEARCH
    );
  });

  test('handles non-string optional values safely', () => {
    const result = normalizeWeddingSearch({
      location: 123,
      date: null,
      guestRange: false,
      budget: {}
    });

    expect(result.location).toBe('');
    expect(result.date).toBe('');
    expect(result.guestRange).toBe('');
    expect(result.budget).toBe('');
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

  test('accepts a complete valid search', () => {
    const result = validateWeddingSearch({
      category: 'venues',
      location: 'New Cairo',
      date: '2027-06-15',
      guestRange: '101-200',
      budget: '50000-100000',
      venueType: 'Gardens'
    }, TODAY);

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

  test('rejects unsupported guest ranges', () => {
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

  test('rejects venue types for non-venue categories', () => {
    const result = validateWeddingSearch({
      category: 'photography',
      venueType: 'Gardens'
    }, TODAY);

    expect(result.isValid).toBe(false);
    expect(result.errors.venueType).toBeDefined();
  });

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

  test('preserves all selected search criteria', () => {
    const result = buildWeddingSearchDestination({
      category: 'venues',
      location: 'New Cairo',
      date: '2027-06-15',
      guestRange: '101-200',
      budget: '50000-100000',
      venueType: 'Gardens'
    }, TODAY);

    expect(result.isValid).toBe(true);

    const url = new URL(
      result.destination,
      'https://gather.example'
    );

    expect(url.pathname).toBe('/venues');
    expect(url.searchParams.get('occasion')).toBe('wedding');
    expect(url.searchParams.get('location')).toBe('New Cairo');
    expect(url.searchParams.get('date')).toBe('2027-06-15');
    expect(url.searchParams.get('guestRange')).toBe('101-200');
    expect(url.searchParams.get('budget')).toBe('50000-100000');
    expect(url.searchParams.get('venueType')).toBe('Gardens');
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
    const location = 'القاهرة الجديدة';

    const result = buildWeddingSearchDestination({
      location
    }, TODAY);

    const url = new URL(
      result.destination,
      'https://gather.example'
    );

    expect(url.searchParams.get('location')).toBe(location);
  });

  test('preserves plus signs in open-ended ranges', () => {
    const result = buildWeddingSearchDestination({
      guestRange: '300+',
      budget: '500000+'
    }, TODAY);

    const url = new URL(
      result.destination,
      'https://gather.example'
    );

    expect(url.searchParams.get('guestRange')).toBe('300+');
    expect(url.searchParams.get('budget')).toBe('500000+');
  });

  test.each([
    'photography',
    'decoration',
    'catering',
    'planning',
    'entertainment'
  ])('routes %s to the wedding marketplace', (category) => {
    const result = buildWeddingSearchDestination({
      category
    }, TODAY);

    expect(result.destination).toBe(
      `/events/weddings?occasion=wedding&category=${category}#wedding-marketplace`
    );
  });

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
      budget: ''
    }, TODAY);

    expect(result.destination).toBe(
      '/venues?occasion=wedding'
    );
  });
});