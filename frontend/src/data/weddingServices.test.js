
import fs from 'fs';
import path from 'path';

import defaultServices, {
  weddingMarketplaceIntroduction,
  weddingServices,
  weddingMarketplaceClosing,
  getWeddingServiceById,
  getWeddingCollectionById
} from './weddingServices';

const expectedServices = [
  ['photography', '01', 3],
  ['decoration', '02', 5],
  ['catering', '03', 3],
  ['planning', '04', 4],
  ['entertainment', '05', 4]
];

const expectedImages = [
  ['planning', 'palace-reception.jpg'],
  ['planning', 'planning-portfolio.jpg'],
  ['planning', 'lake-como-ceremony.jpg'],
  ['planning', 'italian-palace-production.jpg'],
  ['planning', 'personalized-menu.jpg'],
  ['entertainment', 'palace-celebration.png'],
  ['entertainment', 'live-harpist.png'],
  ['entertainment', 'wedding-fireworks.png'],
  ['entertainment', 'garden-dj.png'],
  ['entertainment', 'champagne-tower.png']
];

const allCollections = weddingServices.flatMap(
  (service) =>
    service.collections.map((collection) => ({
      serviceId: service.id,
      ...collection
    }))
);

const allImages = [
  ...weddingMarketplaceIntroduction.images,
  ...weddingServices.map((service) => service.image),
  ...allCollections.map((collection) => collection.image)
];

describe('Wedding marketplace data', () => {
  test('exports the same services as the default export', () => {
    expect(defaultServices).toBe(weddingServices);
  });

  test('contains exactly five service categories', () => {
    expect(weddingServices).toHaveLength(5);
  });

  test('contains exactly nineteen collections', () => {
    expect(allCollections).toHaveLength(19);
  });

  test('preserves the intended service order', () => {
    expect(weddingServices.map((service) => service.id))
      .toEqual(expectedServices.map(([id]) => id));
  });

  test('uses unique service identifiers', () => {
    const ids = weddingServices.map((service) => service.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  test('uses unique collection identifiers', () => {
    const ids = allCollections.map((collection) => collection.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  test.each(expectedServices)(
    'validates the %s service chapter and collection count',
    (id, chapter, count) => {
      const service = getWeddingServiceById(id);

      expect(service).toBeDefined();
      expect(service.chapter).toBe(chapter);
      expect(service.collections).toHaveLength(count);
    }
  );

  test.each(weddingServices)(
    'contains all required fields for $id',
    (service) => {
      const requiredFields = [
        'id',
        'chapter',
        'eyebrow',
        'name',
        'navigationLabel',
        'title',
        'description',
        'theme',
        'layout',
        'icon',
        'image',
        'imageAlt',
        'actionLabel'
      ];

      requiredFields.forEach((field) => {
        expect(typeof service[field]).toBe('string');
        expect(service[field].trim()).not.toBe('');
      });
    }
  );

  test.each(allCollections)(
    'contains complete collection data for $id',
    (collection) => {
      ['id', 'title', 'description', 'image'].forEach(
        (field) => {
          expect(typeof collection[field]).toBe('string');
          expect(collection[field].trim()).not.toBe('');
        }
      );
    }
  );

  test('uses the intended service themes and layouts', () => {
    expect(
      weddingServices.map(({ theme, layout }) => [
        theme,
        layout
      ])
    ).toEqual([
      ['light', 'image-left'],
      ['light', 'image-right'],
      ['dark', 'panoramic'],
      ['light', 'image-left'],
      ['light', 'image-right']
    ]);
  });

  test('contains four introduction photographs', () => {
    expect(weddingMarketplaceIntroduction.images)
      .toHaveLength(4);
  });

  test('contains complete introduction content', () => {
    expect(weddingMarketplaceIntroduction.eyebrow)
      .not.toBe('');

    expect(weddingMarketplaceIntroduction.title)
      .toBe('Every detail, beautifully imagined.');

    expect(weddingMarketplaceIntroduction.description)
      .not.toBe('');
  });

  test('contains complete closing content', () => {
    expect(weddingMarketplaceClosing.eyebrow)
      .not.toBe('');

    expect(weddingMarketplaceClosing.title)
      .toBe('Something beautiful begins here.');

    expect(weddingMarketplaceClosing.description)
      .not.toBe('');

    expect(weddingMarketplaceClosing.actionLabel)
      .toBe('Start planning your wedding');
  });
});

describe('Wedding marketplace lookup utilities', () => {
  test.each(weddingServices)(
    'finds the $id service',
    (service) => {
      expect(getWeddingServiceById(service.id))
        .toBe(service);
    }
  );

  test.each(allCollections)(
    'finds the $id collection',
    ({ serviceId, id }) => {
      const collection = getWeddingCollectionById(
        serviceId,
        id
      );

      expect(collection).toBeDefined();
      expect(collection.id).toBe(id);
    }
  );

  test.each(['unknown', '', null, undefined])(
    'returns undefined for invalid service %s',
    (id) => {
      expect(getWeddingServiceById(id)).toBeUndefined();
    }
  );

  test('returns undefined for an unknown collection', () => {
    expect(
      getWeddingCollectionById('planning', 'unknown')
    ).toBeUndefined();
  });

  test('returns undefined for an unknown parent service', () => {
    expect(
      getWeddingCollectionById(
        'unknown',
        'concept-development'
      )
    ).toBeUndefined();
  });

  test('does not return collections from another service', () => {
    expect(
      getWeddingCollectionById(
        'photography',
        'concept-development'
      )
    ).toBeUndefined();
  });
});

describe('Wedding marketplace photographs', () => {
  test('contains twenty-eight active image references', () => {
    expect(allImages).toHaveLength(28);
  });

  test('does not reuse identical image paths', () => {
    expect(new Set(allImages).size).toBe(allImages.length);
  });

  test.each(expectedImages)(
    'preserves the approved %s photograph %s',
    (category, filename) => {
      expect(
        allImages.some((image) =>
          image.endsWith(`/${category}/${filename}`)
        )
      ).toBe(true);
    }
  );

  test.each(allImages)(
    'references an existing local photograph: %s',
    (image) => {
      const marker = '/images/wedding-marketplace/';
      const markerIndex = image.indexOf(marker);

      expect(markerIndex).toBeGreaterThanOrEqual(0);

      const relativePath = image.slice(markerIndex + 1);

      const absolutePath = path.join(
        process.cwd(),
        'public',
        relativePath
      );

      expect(fs.existsSync(absolutePath)).toBe(true);
      expect(fs.statSync(absolutePath).isFile()).toBe(true);
      expect(fs.statSync(absolutePath).size)
        .toBeGreaterThan(0);
    }
  );
});
