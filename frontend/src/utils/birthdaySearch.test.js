import {
  INITIAL_BIRTHDAY_SEARCH,
  getLocalDateString,
  normalizeBirthdaySearch,
  isValidBirthdayDate,
  validateBirthdaySearch,
  buildBirthdaySearchDestination
} from './birthdaySearch';

import {
  getBirthdaySearchOptions
} from './birthdaySearchOptions';

import { liveFixtureOptions } from './discoveryTestFixtures';

const today = '2026-12-17';

const createSearch = (overrides = {}) => ({
  ...INITIAL_BIRTHDAY_SEARCH,
  ...overrides
});

const getOptionValue = (option) =>
  typeof option === 'object'
    ? String(option.value)
    : String(option);

describe('Birthday search utilities', () => {
  test('returns a date in YYYY-MM-DD format', () => {
    expect(getLocalDateString()).toMatch(
      /^\d{4}-\d{2}-\d{2}$/
    );
  });

  test('normalizes surrounding whitespace', () => {
    const result = normalizeBirthdaySearch(
      createSearch({
        location: '  Cairo  '
      })
    );

    expect(result.location).toBe('Cairo');
  });

  test.each([
    '2026-12-17',
    '2026-12-25',
    '2028-02-29'
  ])('accepts valid date %s', (date) => {
    expect(isValidBirthdayDate(date)).toBe(true);
  });

  test.each([
    '2026-02-30',
    '2026-13-01',
    '2026-00-10',
    '2026-12-32',
    '2026-2-5',
    'invalid'
  ])('rejects invalid date %s', (date) => {
    expect(isValidBirthdayDate(date)).toBe(false);
  });

  test('accepts an empty venue search', () => {
    const result = validateBirthdaySearch(
      createSearch(),
      today
    );

    expect(result.isValid).toBe(true);
  });

  test('accepts the current date', () => {
    const result = validateBirthdaySearch(
      createSearch({
        date: today
      }),
      today
    );

    expect(result.isValid).toBe(true);
  });

  test('accepts a future date', () => {
    const result = validateBirthdaySearch(
      createSearch({
        date: '2026-12-25'
      }),
      today
    );

    expect(result.isValid).toBe(true);
  });

  test('rejects a past date', () => {
    const result = validateBirthdaySearch(
      createSearch({
        date: '2026-12-16'
      }),
      today
    );

    expect(result.isValid).toBe(false);
    expect(result.errors.date).toBeTruthy();
  });

  test('rejects an invalid calendar date', () => {
    const result = validateBirthdaySearch(
      createSearch({
        date: '2027-02-30'
      }),
      today
    );

    expect(result.isValid).toBe(false);
    expect(result.errors.date).toBeTruthy();
  });

  test('rejects an unknown category', () => {
    const result = validateBirthdaySearch(
      createSearch({
        category: 'unknown'
      }),
      today
    );

    expect(result.isValid).toBe(false);
  });

  test('rejects an excessively long location', () => {
    const result = validateBirthdaySearch(
      createSearch({
        location: 'a'.repeat(101)
      }),
      today
    );

    expect(result.isValid).toBe(false);
    expect(result.errors.location).toBeTruthy();
  });

  test('rejects an invalid guest count', () => {
    const result = validateBirthdaySearch(
      createSearch({
        guestCount: '-10'
      }),
      today
    );

    expect(result.isValid).toBe(false);
  });

  test('rejects an invalid budget', () => {
    const result = validateBirthdaySearch(
      createSearch({
        budget: '-500'
      }),
      today
    );

    expect(result.isValid).toBe(false);
  });

  test('rejects an unknown venue type', () => {
    const result = validateBirthdaySearch(
      createSearch({
        venueType: 'unknown-type'
      }),
      today
    );

    expect(result.isValid).toBe(false);
  });

  test('builds the default birthday venue destination', () => {
    const result = buildBirthdaySearchDestination(
      createSearch(),
      today
    );

    expect(result.isValid).toBe(true);
    expect(result.destination).toBe(
      '/venues?occasion=birthday'
    );
  });

  test('preserves all selected venue filters', () => {
    const options = liveFixtureOptions('venues');

    const guestCount = getOptionValue(
      options.guestCounts[0]
    );

    const budget = getOptionValue(
      options.budgets[0]
    );

    const venueType = getOptionValue(
      options.types[0]
    );

    const result = buildBirthdaySearchDestination(
      createSearch({
        location: 'Cairo',
        date: '2026-12-25',
        guestCount,
        budget,
        venueType
      }),
      today,
      options
    );

    expect(result.isValid).toBe(true);

    const [path, query] = result.destination.split('?');
    const params = new URLSearchParams(query);

    expect(path).toBe('/venues');
    expect(params.get('occasion')).toBe('birthday');
    expect(params.get('location')).toBe('Cairo');
    expect(params.get('date')).toBe('2026-12-25');
    expect(params.get('guestCount')).toBe(guestCount);
    expect(params.get('maxPrice')).toBe(budget);
    expect(params.get('venueType')).toBe(venueType);
  });

  test.each([
    'photography',
    'catering',
    'entertainment'
  ])('builds the %s marketplace destination', (category) => {
    const result = buildBirthdaySearchDestination(
      createSearch({
        category
      }),
      today
    );

    expect(result.isValid).toBe(true);

    const [path, query] = result.destination.split('?');
    const params = new URLSearchParams(query);

    expect(path).toBe(`/services/${category}`);
    expect(params.get('occasion')).toBe('birthday');
    expect(params.get('view')).toBe('providers');
  });

  test('preserves published photography filters without an unsupported collection', () => {
    const options = liveFixtureOptions('photography');
    const result = buildBirthdaySearchDestination(createSearch({
      category: 'photography',
      location: options.locations[0],
      budget: options.budgets[0].value
    }), today, options);
    expect(result.isValid).toBe(true);
    const params = new URLSearchParams(result.destination.split('?')[1]);
    expect(params.has('collection')).toBe(false);
    expect(params.get('location')).toBe('Cairo');
    expect(params.get('maxPrice')).toBe('5500');
    expect(params.get('occasion')).toBe('birthday');
    expect(params.get('view')).toBe('providers');
  });

  test('rejects an unknown photography collection', () => {
    const result = validateBirthdaySearch(
      createSearch({
        category: 'photography',
        serviceType: 'unknown-collection'
      }),
      today
    );

    expect(result.isValid).toBe(false);
  });

  test('does not generate a destination for invalid searches', () => {
    const result = buildBirthdaySearchDestination(
      createSearch({
        category: 'unknown'
      }),
      today
    );

    expect(result.isValid).toBe(false);
    expect(result.destination).toBeNull();
  });

  test('venue search supports guest count filtering', () => {
    const options = getBirthdaySearchOptions('venues');

    expect(options.supportsGuestCount).toBe(true);
    expect(options.guestCounts).toEqual([]);
    expect(liveFixtureOptions('venues').guestCounts[0].value).toBe('300');
  });

  test('photography search does not require guest count filtering', () => {
    const options = getBirthdaySearchOptions(
      'photography'
    );

    expect(options.supportsGuestCount).toBe(false);
    expect(options.guestCounts).toEqual([]);
  });

  test('demo venue search does not claim live date availability', () => {
    const options = getBirthdaySearchOptions('venues');

    expect(options.supportsDateAvailability).toBe(false);
  });

  test('demo photography search does not claim live date availability', () => {
    const options = getBirthdaySearchOptions(
      'photography'
    );

    expect(options.supportsDateAvailability).toBe(false);
  });
});
