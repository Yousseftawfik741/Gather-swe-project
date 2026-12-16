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

const collections =
  serviceMarketplaceCategories.flatMap(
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
      const category =
        getMarketplaceCategory(categoryId);

      expect(category).toBeDefined();
      expect(category.marketplace.heading).toBeTruthy();
      expect(category.marketplace.eyebrow).toBeTruthy();
      expect(category.marketplace.listingHeading)
        .toBeTruthy();
      expect(category.marketplace.listingDescription)
        .toBeTruthy();
      expect(category.marketplace.closingHeading)
        .toBeTruthy();
      expect(category.image).toBeTruthy();
    }
  );

  test.each(collections)(
    'finds collection $collectionId',
    ({ categoryId, collectionId }) => {
      expect(
        getMarketplaceCollection(
          categoryId,
          collectionId
        )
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
        buildServiceMarketplaceDestination({
          categoryId
        })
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
  ])(
    'rejects invalid category %s',
    (categoryId) => {
      expect(
        buildServiceMarketplaceDestination({
          categoryId
        })
      ).toBeNull();
    }
  );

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
      const selection =
        readServiceMarketplaceSelection(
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
      const selection =
        readServiceMarketplaceSelection(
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