import {
  serviceMarketplaceCategories,
  getMarketplaceCategory,
  getMarketplaceCollection
} from '../data/serviceMarketplace';

import {
  buildServiceMarketplaceDestination,
  readServiceMarketplaceSelection
} from './serviceMarketplace';

const categories = [
  'photography',
  'decoration',
  'catering',
  'planning',
  'entertainment'
];

const collections = serviceMarketplaceCategories.flatMap(
  (category) =>
    category.collections.map((collection) => ({
      categoryId: category.id,
      collectionId: collection.id
    }))
);

describe('Service marketplace configuration', () => {
  test('contains exactly five service categories', () => {
    expect(serviceMarketplaceCategories).toHaveLength(5);
  });

  test('contains exactly nineteen collections', () => {
    expect(collections).toHaveLength(19);
  });

  test.each(categories)(
    'provides marketplace content for %s',
    (categoryId) => {
      const category = getMarketplaceCategory(categoryId);

      expect(category).toBeDefined();
      expect(category.marketplace.heading).toBeTruthy();
      expect(category.marketplace.eyebrow).toBeTruthy();
      expect(category.marketplace.listingHeading).toBeTruthy();
      expect(category.marketplace.listingDescription).toBeTruthy();
      expect(category.marketplace.closingHeading).toBeTruthy();
      expect(category.image).toBeTruthy();
    }
  );

  test.each(collections)(
    'finds collection $collectionId',
    ({ categoryId, collectionId }) => {
      expect(
        getMarketplaceCollection(categoryId, collectionId)
      ).toBeDefined();
    }
  );

  test('rejects unknown categories', () => {
    expect(
      getMarketplaceCategory('unknown')
    ).toBeUndefined();
  });

  test('rejects collections from another category', () => {
    expect(
      getMarketplaceCollection(
        'photography',
        'floral-design'
      )
    ).toBeUndefined();
  });
});

describe('Service marketplace destinations', () => {
  test.each(categories)(
    'builds the category destination for %s',
    (categoryId) => {
      expect(
        buildServiceMarketplaceDestination({ categoryId })
      ).toBe(
        `/services/${categoryId}?occasion=wedding`
      );
    }
  );

  test.each(collections)(
    'builds destination for $collectionId',
    ({ categoryId, collectionId }) => {
      expect(
        buildServiceMarketplaceDestination({
          categoryId,
          collectionId
        })
      ).toBe(
        `/services/${categoryId}?occasion=wedding&collection=${collectionId}`
      );
    }
  );

  test.each([
    'unknown',
    '',
    null,
    undefined,
    '__proto__',
    'constructor',
    '../login'
  ])('rejects invalid category %s', (categoryId) => {
    expect(
      buildServiceMarketplaceDestination({ categoryId })
    ).toBeNull();
  });

  test('rejects an invalid collection', () => {
    expect(
      buildServiceMarketplaceDestination({
        categoryId: 'photography',
        collectionId: 'unknown'
      })
    ).toBeNull();
  });

  test('rejects a collection from another category', () => {
    expect(
      buildServiceMarketplaceDestination({
        categoryId: 'photography',
        collectionId: 'floral-design'
      })
    ).toBeNull();
  });

  test('rejects unsupported occasions', () => {
    expect(
      buildServiceMarketplaceDestination({
        categoryId: 'photography',
        occasion: 'unknown'
      })
    ).toBeNull();
  });

  test('handles missing destination parameters', () => {
    expect(
      buildServiceMarketplaceDestination()
    ).toBeNull();
  });
});

describe('Service marketplace URL selection', () => {
  test.each(collections)(
    'reads collection $collectionId from the URL',
    ({ categoryId, collectionId }) => {
      const selection = readServiceMarketplaceSelection(
        categoryId,
        `?occasion=wedding&collection=${collectionId}`
      );

      expect(selection.isValid).toBe(true);
      expect(selection.category.id).toBe(categoryId);
      expect(selection.collection.id).toBe(collectionId);
      expect(selection.occasion).toBe('wedding');
    }
  );

  test.each(categories)(
    'supports category-only selection for %s',
    (categoryId) => {
      const selection = readServiceMarketplaceSelection(
        categoryId,
        '?occasion=wedding'
      );

      expect(selection.isValid).toBe(true);
      expect(selection.collection).toBeNull();
    }
  );

  test('defaults to wedding when occasion is missing', () => {
    const selection =
      readServiceMarketplaceSelection('photography');

    expect(selection.isValid).toBe(true);
    expect(selection.occasion).toBe('wedding');
  });

  test('rejects unknown categories', () => {
    expect(
      readServiceMarketplaceSelection('unknown').isValid
    ).toBe(false);
  });

  test('rejects unknown collections', () => {
    expect(
      readServiceMarketplaceSelection(
        'photography',
        '?collection=unknown'
      ).isValid
    ).toBe(false);
  });

  test('rejects collections from another category', () => {
    expect(
      readServiceMarketplaceSelection(
        'photography',
        '?collection=floral-design'
      ).isValid
    ).toBe(false);
  });

  test('rejects unsupported occasions', () => {
    expect(
      readServiceMarketplaceSelection(
        'photography',
        '?occasion=unknown'
      ).isValid
    ).toBe(false);
  });

  test('rejects duplicate collection parameters', () => {
    expect(
      readServiceMarketplaceSelection(
        'photography',
        '?collection=editorial-portraits&collection=wedding-films'
      ).isValid
    ).toBe(false);
  });

  test('rejects duplicate occasion parameters', () => {
    expect(
      readServiceMarketplaceSelection(
        'photography',
        '?occasion=wedding&occasion=wedding'
      ).isValid
    ).toBe(false);
  });
});

describe('Service marketplace search filters', () => {
  test('preserves all selected filters', () => {
    const destination = buildServiceMarketplaceDestination({
      categoryId: 'photography',
      collectionId: 'editorial-portraits',
      occasion: 'wedding',
      location: 'Cairo, Egypt',
      maxPrice: '15000',
      date: '2027-06-15'
    });

    const url = new URL(
      destination,
      'https://gather.example'
    );

    expect(url.pathname).toBe('/services/photography');
    expect(url.searchParams.get('occasion')).toBe('wedding');
    expect(url.searchParams.get('collection')).toBe('editorial-portraits');
    expect(url.searchParams.get('location')).toBe('Cairo, Egypt');
    expect(url.searchParams.get('maxPrice')).toBe('15000');
    expect(url.searchParams.get('date')).toBe('2027-06-15');
  });

  test('reads all selected filters from the URL', () => {
    const selection = readServiceMarketplaceSelection(
      'photography',
      '?occasion=wedding&collection=editorial-portraits&location=Cairo&maxPrice=15000&date=2027-06-15'
    );

    expect(selection.isValid).toBe(true);
    expect(selection.collection.id).toBe('editorial-portraits');

    expect(selection.filters).toEqual({
      location: 'Cairo',
      maxPrice: '15000',
      date: '2027-06-15'
    });
  });

  test('provides empty optional filters by default', () => {
    const selection = readServiceMarketplaceSelection(
      'photography',
      '?occasion=wedding'
    );

    expect(selection.isValid).toBe(true);

    expect(selection.filters).toEqual({
      location: '',
      maxPrice: '',
      date: ''
    });
  });

  test('omits empty optional filters from destinations', () => {
    expect(
      buildServiceMarketplaceDestination({
        categoryId: 'photography',
        location: '',
        maxPrice: '',
        date: ''
      })
    ).toBe('/services/photography?occasion=wedding');
  });

  test('trims unnecessary location whitespace', () => {
    const destination = buildServiceMarketplaceDestination({
      categoryId: 'photography',
      location: '  New Cairo  '
    });

    const url = new URL(
      destination,
      'https://gather.example'
    );

    expect(url.searchParams.get('location'))
      .toBe('New Cairo');
  });

  test('preserves special characters in locations', () => {
    const location = 'Cairo & Giza #1?';

    const destination = buildServiceMarketplaceDestination({
      categoryId: 'photography',
      location
    });

    const url = new URL(
      destination,
      'https://gather.example'
    );

    expect(url.searchParams.get('location')).toBe(location);
    expect(url.hash).toBe('');
  });

  test('accepts a custom location without matching providers', () => {
    const selection = readServiceMarketplaceSelection(
      'photography',
      '?location=Unknown+Location'
    );

    expect(selection.isValid).toBe(true);
    expect(selection.filters.location).toBe('Unknown Location');
  });

  test.each([
    '0',
    '12000',
    '15000.50'
  ])('accepts valid maximum price %s', (maxPrice) => {
    const selection = readServiceMarketplaceSelection(
      'photography',
      `?maxPrice=${maxPrice}`
    );

    expect(selection.isValid).toBe(true);
    expect(selection.filters.maxPrice).toBe(maxPrice);
  });

  test.each([
    '-100',
    'invalid',
    'Infinity',
    'NaN',
    '100.999',
    '1e5'
  ])('rejects invalid maximum price %s', (maxPrice) => {
    expect(
      buildServiceMarketplaceDestination({
        categoryId: 'photography',
        maxPrice
      })
    ).toBeNull();

    expect(
      readServiceMarketplaceSelection(
        'photography',
        `?maxPrice=${maxPrice}`
      ).isValid
    ).toBe(false);
  });

  test.each([
    '2027-06-15',
    '2028-02-29'
  ])('accepts valid calendar date %s', (date) => {
    const selection = readServiceMarketplaceSelection(
      'photography',
      `?date=${date}`
    );

    expect(selection.isValid).toBe(true);
    expect(selection.filters.date).toBe(date);
  });

  test.each([
    'invalid',
    '2027-02-29',
    '2027-02-30',
    '2027-13-01',
    '2027-00-01',
    '2027-1-01'
  ])('rejects invalid calendar date %s', (date) => {
    expect(
      buildServiceMarketplaceDestination({
        categoryId: 'photography',
        date
      })
    ).toBeNull();

    expect(
      readServiceMarketplaceSelection(
        'photography',
        `?date=${date}`
      ).isValid
    ).toBe(false);
  });

  test.each([
    '?location=Cairo&location=Giza',
    '?maxPrice=10000&maxPrice=20000',
    '?date=2027-06-15&date=2027-06-16'
  ])('rejects duplicate filters %s', (search) => {
    expect(
      readServiceMarketplaceSelection(
        'photography',
        search
      ).isValid
    ).toBe(false);
  });

  test('rejects excessively long locations', () => {
    const location = 'a'.repeat(101);

    expect(
      buildServiceMarketplaceDestination({
        categoryId: 'photography',
        location
      })
    ).toBeNull();

    expect(
      readServiceMarketplaceSelection(
        'photography',
        `?location=${location}`
      ).isValid
    ).toBe(false);
  });

  test('supports provider-view search destinations', () => {
    const selection = readServiceMarketplaceSelection(
      'photography',
      '?occasion=wedding&view=providers'
    );

    expect(selection.isValid).toBe(true);
    expect(selection.category.id).toBe('photography');
    expect(selection.collection).toBeNull();
  });
});

describe('Registered marketplace occasion compatibility', () => {
  test.each([
    'birthday', 'engagement', 'graduation', 'anniversary',
    'private-party', 'corporate', 'conference', 'other'
  ])('accepts the %s marketplace destination', (occasion) => {
    const destination = buildServiceMarketplaceDestination({
      categoryId: 'photography', occasion, location: 'Giza'
    });
    expect(destination).toBe(`/services/photography?occasion=${occasion}&location=Giza`);
    expect(readServiceMarketplaceSelection('photography', destination.split('?')[1]).isValid).toBe(true);
  });
});
