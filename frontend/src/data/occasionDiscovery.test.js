
import {
  buildVenueRecommendations,
  corporateDiscovery,
  entertainmentDiscovery
} from './occasionDiscovery';

import { venues } from './venues';

const sampleVenues = [
  {
    id: 'hotel-1',
    name: 'Business Hotel',
    type: 'Hotels',
    city: 'Cairo',
    capacity: 250,
    images: ['/hotel.jpg']
  },
  {
    id: 'garden-1',
    name: 'Garden Venue',
    type: 'Gardens',
    city: 'Giza',
    capacity: 150,
    images: ['/garden.jpg']
  },
  {
    id: 'conference-1',
    name: 'Conference Hall',
    type: 'Conference Halls',
    city: 'Cairo',
    capacity: 500,
    images: ['/conference.jpg']
  }
];

describe('Occasion venue recommendations', () => {
  test('selects matching corporate venue types', () => {
    const result = buildVenueRecommendations(
      sampleVenues,
      ['Hotels', 'Conference Halls'],
      []
    );

    expect(result).toHaveLength(2);

    expect(result.map(({ title }) => title)).toEqual([
      'Business Hotel',
      'Conference Hall'
    ]);
  });

  test('selects matching entertainment venue types', () => {
    const result = buildVenueRecommendations(
      sampleVenues,
      ['Gardens'],
      []
    );

    expect(result).toHaveLength(1);
    expect(result[0].title).toBe('Garden Venue');
  });

  test('preserves venue identifiers and images', () => {
    const result = buildVenueRecommendations(
      sampleVenues,
      ['Hotels'],
      []
    );

    expect(result[0].href).toBe('/venues/hotel-1');
    expect(result[0].image).toBe('/hotel.jpg');
  });

  test('limits recommendations to three venues', () => {
    const source = Array.from(
      { length: 5 },
      (_, index) => ({
        ...sampleVenues[0],
        id: `hotel-${index}`
      })
    );

    expect(
      buildVenueRecommendations(source, ['Hotels'], [])
    ).toHaveLength(3);
  });

  test('returns fallback cards when no venues match', () => {
    const fallback = [
      {
        id: 'browse',
        title: 'Browse Venues',
        href: '/venues'
      }
    ];

    expect(
      buildVenueRecommendations(
        sampleVenues,
        ['Unknown type'],
        fallback
      )
    ).toEqual(fallback);
  });

  test('excludes venues with missing identifiers or names', () => {
    const source = [
      {
        name: 'Missing identifier',
        type: 'Hotels'
      },
      {
        id: 'missing-name',
        type: 'Hotels',
        name: ''
      }
    ];

    expect(
      buildVenueRecommendations(source, ['Hotels'], [])
    ).toEqual([]);
  });

  test.each([
    corporateDiscovery,
    entertainmentDiscovery
  ])(
    'uses valid venue records for $id',
    (config) => {
      config.venues.forEach((recommendation) => {
        if (recommendation.href === '/venues') {
          return;
        }

        const id = decodeURIComponent(
          recommendation.href.replace('/venues/', '')
        );

        expect(
          venues.some(
            (venue) => String(venue.id) === id
          )
        ).toBe(true);
      });
    }
  );
});
