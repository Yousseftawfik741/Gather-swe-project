import {
  getEventOccasionKey,
  getEventOccasionLabel
} from './eventOccasions';

import {
  EVENT_TYPE_OPTIONS,
  filterAndSortEvents
} from './eventFilters';

const occasions = [
  ['wedding', 'WEDDING', 'WEDDING', 'Wedding'],
  ['birthday', 'BIRTHDAY', 'BIRTHDAY', 'Birthday'],
  ['engagement', 'ENGAGEMENT', 'ENGAGEMENT', 'Engagement'],
  ['graduation', 'GRADUATION', 'GRADUATION', 'Graduation'],
  ['anniversary', 'OTHER', 'ANNIVERSARY', 'Anniversary'],
  ['private-party', 'OTHER', 'PRIVATE_PARTY', 'Private Party'],
  ['corporate', 'BUSINESS', 'BUSINESS', 'Corporate Event'],
  ['conference', 'CONFERENCE', 'CONFERENCE', 'Conference'],
  ['other', 'OTHER', 'OTHER', 'Special Occasion']
];

function createRecord(id, type, occasion = '') {
  return {
    id,
    status: 'DRAFT',
    event: {
      title: `Event ${id}`,
      type,
      occasion
    }
  };
}

describe('Event occasion display', () => {
  test.each(occasions)(
    'displays the correct occasion for %s',
    (occasion, type, expectedKey, expectedLabel) => {
      const event = {
        type,
        occasion
      };

      expect(getEventOccasionKey(event)).toBe(expectedKey);

      expect(getEventOccasionLabel(event)).toBe(
        expectedLabel
      );

      expect(event.type).toBe(type);
    }
  );

  test('preserves legacy corporate events', () => {
    const event = {
      type: 'CORPORATE'
    };

    expect(getEventOccasionKey(event)).toBe('BUSINESS');

    expect(getEventOccasionLabel(event)).toBe(
      'Corporate Event'
    );
  });

  test('preserves legacy other events', () => {
    expect(
      getEventOccasionLabel({
        type: 'OTHER'
      })
    ).toBe('Special Occasion');
  });

  test('ignores an unsupported occasion', () => {
    expect(
      getEventOccasionKey({
        type: 'BIRTHDAY',
        occasion: 'unknown'
      })
    ).toBe('BIRTHDAY');
  });

  test('ignores an incompatible occasion', () => {
    expect(
      getEventOccasionLabel({
        type: 'WEDDING',
        occasion: 'anniversary'
      })
    ).toBe('Wedding');
  });

  test('handles a missing event', () => {
    expect(getEventOccasionKey(null)).toBe('');

    expect(getEventOccasionLabel(null)).toBe(
      'Special Occasion'
    );
  });

  test('handles empty event types', () => {
    expect(
      getEventOccasionLabel(
        { type: '' },
        { fallback: 'Not specified' }
      )
    ).toBe('Not specified');
  });

  test('supports a custom other celebration label', () => {
    expect(
      getEventOccasionLabel(
        { type: 'OTHER' },
        { otherLabel: 'Other celebration' }
      )
    ).toBe('Other celebration');
  });

  test('supports a custom corporate label', () => {
    expect(
      getEventOccasionLabel(
        { type: 'BUSINESS' },
        { corporateLabel: 'Corporate event' }
      )
    ).toBe('Corporate event');
  });
});

describe('My Events occasion filters', () => {
  const records = [
    createRecord('1', 'OTHER', 'anniversary'),
    createRecord('2', 'OTHER', 'private-party'),
    createRecord('3', 'OTHER'),
    createRecord('4', 'BUSINESS', 'corporate'),
    createRecord('5', 'GRADUATION', 'graduation'),
    createRecord('6', 'BIRTHDAY', 'birthday'),
    createRecord('7', 'ENGAGEMENT', 'engagement'),
    createRecord('8', 'WEDDING', 'wedding'),
    createRecord('9', 'CONFERENCE', 'conference')
  ];

  test('includes Anniversary in event type options', () => {
    expect(EVENT_TYPE_OPTIONS).toContainEqual({
      value: 'ANNIVERSARY',
      label: 'Anniversary'
    });
  });

  test('includes Private Party in event type options', () => {
    expect(EVENT_TYPE_OPTIONS).toContainEqual({
      value: 'PRIVATE_PARTY',
      label: 'Private Party'
    });
  });

  test('filters anniversaries separately', () => {
    expect(
      filterAndSortEvents(records, {
        type: 'ANNIVERSARY'
      })
    ).toEqual([records[0]]);
  });

  test('filters private parties separately', () => {
    expect(
      filterAndSortEvents(records, {
        type: 'PRIVATE_PARTY'
      })
    ).toEqual([records[1]]);
  });

  test('filters generic other celebrations separately', () => {
    expect(
      filterAndSortEvents(records, {
        type: 'OTHER'
      })
    ).toEqual([records[2]]);
  });

  test('filters corporate events by BUSINESS', () => {
    expect(
      filterAndSortEvents(records, {
        type: 'BUSINESS'
      })
    ).toEqual([records[3]]);
  });

  test('finds anniversary events by their occasion label', () => {
    expect(
      filterAndSortEvents(records, {
        search: 'anniversary'
      })
    ).toEqual([records[0]]);
  });

  test('finds private parties using a space-separated search', () => {
    expect(
      filterAndSortEvents(records, {
        search: 'private party'
      })
    ).toEqual([records[1]]);
  });

  test('finds corporate events by their display label', () => {
    expect(
      filterAndSortEvents(records, {
        search: 'corporate event'
      })
    ).toEqual([records[3]]);
  });

  test('preserves all events without an active filter', () => {
    expect(
      filterAndSortEvents(records)
    ).toHaveLength(records.length);
  });

  test('combines occasion and status filters', () => {
    expect(
      filterAndSortEvents(records, {
        type: 'ANNIVERSARY',
        status: 'PLANNED'
      })
    ).toEqual([]);
  });

  test('preserves legacy corporate entries in filtering', () => {
    const legacyRecord = createRecord(
      '10',
      'CORPORATE'
    );

    expect(
      filterAndSortEvents([legacyRecord], {
        type: 'BUSINESS'
      })
    ).toEqual([legacyRecord]);
  });
});