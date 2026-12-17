import {
  DEFAULT_EVENT_FILTERS,
  EVENT_STATUS_OPTIONS,
  EVENT_TYPE_OPTIONS,
  EVENT_SORT_OPTIONS,
  filterAndSortEvents,
  hasActiveEventFilters
} from './eventFilters';

function createEvents() {
  return [
    {
      id: 'event-1',
      status: 'DRAFT',
      event: {
        title: 'Summer Wedding',
        description: 'Outdoor garden celebration',
        type: 'WEDDING',
        city: 'Cairo',
        address: 'Main Street',
        startDate: '2027-06-15T10:00:00Z'
      },
      venue: {
        externalVenueName: 'Royal Garden',
        externalVenueCity: 'Giza',
        externalVenueAddress: 'Garden Road'
      },
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-10T10:00:00Z'
    },
    {
      id: 'event-2',
      status: 'PLANNED',
      event: {
        title: 'Birthday Party',
        description: 'Family celebration',
        type: 'BIRTHDAY',
        city: 'Alexandria',
        startDate: '2027-03-10T10:00:00Z'
      },
      createdAt: '2026-12-03T10:00:00Z',
      updatedAt: '2026-12-12T10:00:00Z'
    },
    {
      id: 'event-3',
      status: 'COMPLETED',
      event: {
        title: 'Annual Conference',
        description: 'Business meeting',
        type: 'BUSINESS',
        city: 'Cairo',
        startDate: '2026-11-10T10:00:00Z'
      },
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-15T10:00:00Z'
    },
    {
      id: 'event-4',
      status: 'DRAFT',
      event: {
        title: 'Winter Wedding',
        description: 'Indoor celebration',
        type: 'WEDDING',
        city: 'Giza',
        startDate: '2027-01-20T10:00:00Z'
      },
      createdAt: '2026-12-05T10:00:00Z',
      updatedAt: '2026-12-14T10:00:00Z'
    }
  ];
}

function getIds(events) {
  return events.map((record) => record.id);
}

describe('Event filter configuration', () => {
  test('provides the correct default filters', () => {
    expect(DEFAULT_EVENT_FILTERS).toEqual({
      search: '',
      status: 'ALL',
      type: 'ALL',
      sort: 'RECENT'
    });
  });

  test('protects the default filters from modification', () => {
    expect(Object.isFrozen(DEFAULT_EVENT_FILTERS)).toBe(true);
  });

  test('provides all supported status options', () => {
    expect(EVENT_STATUS_OPTIONS.map((option) => option.value))
      .toEqual(['ALL', 'DRAFT', 'PLANNED', 'COMPLETED']);
  });

  test('provides all supported event type options', () => {
    expect(EVENT_TYPE_OPTIONS.map((option) => option.value))
      .toEqual([
        'ALL',
        'WEDDING',
        'BIRTHDAY',
        'ENGAGEMENT',
        'BUSINESS',
        'CONFERENCE',
        'GRADUATION',
        'ANNIVERSARY',
        'PRIVATE_PARTY',
        'OTHER'
      ]);
  });

  test('provides all supported sorting options', () => {
    expect(EVENT_SORT_OPTIONS.map((option) => option.value))
      .toEqual(['RECENT', 'UPCOMING', 'OLDEST', 'NAME']);
  });
});

describe('Event search', () => {
  test.each([
    ['Summer Wedding', ['event-1']],
    ['SUMMER WEDDING', ['event-1']],
    ['  summer wedding  ', ['event-1']],
    ['summer', ['event-1']],
    ['outdoor garden', ['event-1']],
    ['Alexandria', ['event-2']],
    ['Main Street', ['event-1']],
    ['Royal Garden', ['event-1']],
    ['Garden Road', ['event-1']],
    ['summer Giza', ['event-1']],
    ['business', ['event-3']],
    ['completed', ['event-3']],
    ['wedding', ['event-4', 'event-1']],
    ['summer   cairo', ['event-1']],
    ['nonexistent event', []],
    ['summer Alexandria', []]
  ])('searches for "%s"', (search, expected) => {
    const result = filterAndSortEvents(
      createEvents(),
      { search }
    );

    expect(getIds(result)).toEqual(expected);
  });

  test('returns all events for an empty search', () => {
    expect(
      filterAndSortEvents(createEvents(), { search: '' })
    ).toHaveLength(4);
  });

  test('returns all events for a whitespace-only search', () => {
    expect(
      filterAndSortEvents(createEvents(), { search: '   ' })
    ).toHaveLength(4);
  });
});

describe('Status and type filtering', () => {
  test.each([
    ['DRAFT', ['event-4', 'event-1']],
    ['PLANNED', ['event-2']],
    ['COMPLETED', ['event-3']],
    ['ALL', ['event-4', 'event-2', 'event-1', 'event-3']]
  ])('filters events by %s status', (status, expected) => {
    const result = filterAndSortEvents(
      createEvents(),
      { status }
    );

    expect(getIds(result)).toEqual(expected);
  });

  test.each([
    ['WEDDING', ['event-4', 'event-1']],
    ['BIRTHDAY', ['event-2']],
    ['BUSINESS', ['event-3']],
    ['OTHER', []],
    ['ALL', ['event-4', 'event-2', 'event-1', 'event-3']]
  ])('filters events by %s type', (type, expected) => {
    const result = filterAndSortEvents(
      createEvents(),
      { type }
    );

    expect(getIds(result)).toEqual(expected);
  });
});

describe('Event sorting', () => {
  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(
      new Date('2026-12-16T00:00:00Z').getTime()
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('sorts recently updated events first by default', () => {
    expect(
      getIds(filterAndSortEvents(createEvents()))
    ).toEqual([
      'event-4',
      'event-2',
      'event-1',
      'event-3'
    ]);
  });

  test('sorts upcoming events by their start dates', () => {
    const result = filterAndSortEvents(
      createEvents(),
      { sort: 'UPCOMING' }
    );

    expect(getIds(result)).toEqual([
      'event-4',
      'event-2',
      'event-1',
      'event-3'
    ]);
  });

  test('sorts oldest created events first', () => {
    const result = filterAndSortEvents(
      createEvents(),
      { sort: 'OLDEST' }
    );

    expect(getIds(result)).toEqual([
      'event-3',
      'event-1',
      'event-2',
      'event-4'
    ]);
  });

  test('sorts event names alphabetically', () => {
    const result = filterAndSortEvents(
      createEvents(),
      { sort: 'NAME' }
    );

    expect(getIds(result)).toEqual([
      'event-3',
      'event-2',
      'event-1',
      'event-4'
    ]);
  });

  test('uses savedAt when updatedAt is missing', () => {
    const events = createEvents();

    events[0].updatedAt = null;
    events[0].savedAt = '2026-12-15T10:00:00Z';

    expect(
      filterAndSortEvents(events)[0].id
    ).toBe('event-1');
  });

  test('places invalid upcoming dates after valid dates', () => {
    const events = createEvents();

    events[0].event.startDate = 'invalid';

    const result = filterAndSortEvents(
      events,
      { sort: 'UPCOMING' }
    );

    expect(getIds(result).slice(0, 2)).toEqual([
      'event-4',
      'event-2'
    ]);
  });

  test('places completed events after upcoming events', () => {
    const events = createEvents();

    events[2].event.startDate = '2027-01-01T10:00:00Z';

    const result = filterAndSortEvents(
      events,
      { sort: 'UPCOMING' }
    );

    expect(result[result.length - 1].id).toBe('event-3');
  });

  test('places past draft events after upcoming events', () => {
    const events = createEvents();

    events[0].event.startDate = '2026-01-01T10:00:00Z';

    const result = filterAndSortEvents(
      events,
      { sort: 'UPCOMING' }
    );

    expect(getIds(result).slice(0, 2)).toEqual([
      'event-4',
      'event-2'
    ]);
  });

  test('places missing creation dates after valid dates', () => {
    const events = createEvents();

    events[0].createdAt = null;

    const result = filterAndSortEvents(
      events,
      { sort: 'OLDEST' }
    );

    expect(result[result.length - 1].id).toBe('event-1');
  });

  test('uses untitled event for missing event names', () => {
    const events = createEvents();

    events[0].event.title = '';

    const result = filterAndSortEvents(
      events,
      { sort: 'NAME' }
    );

    expect(getIds(result)).toEqual([
      'event-3',
      'event-2',
      'event-1',
      'event-4'
    ]);
  });

  test('falls back to recent sorting for unknown sort values', () => {
    const result = filterAndSortEvents(
      createEvents(),
      { sort: 'UNKNOWN' }
    );

    expect(getIds(result)).toEqual([
      'event-4',
      'event-2',
      'event-1',
      'event-3'
    ]);
  });
});

describe('Combined event filters', () => {
  test('combines search and status filters', () => {
    const result = filterAndSortEvents(
      createEvents(),
      {
        search: 'wedding',
        status: 'DRAFT'
      }
    );

    expect(getIds(result)).toEqual([
      'event-4',
      'event-1'
    ]);
  });

  test('combines status and type filters', () => {
    const result = filterAndSortEvents(
      createEvents(),
      {
        status: 'PLANNED',
        type: 'BIRTHDAY'
      }
    );

    expect(getIds(result)).toEqual(['event-2']);
  });

  test('combines search, status, type and sorting', () => {
    const result = filterAndSortEvents(
      createEvents(),
      {
        search: 'celebration',
        status: 'DRAFT',
        type: 'WEDDING',
        sort: 'NAME'
      }
    );

    expect(getIds(result)).toEqual([
      'event-1',
      'event-4'
    ]);
  });

  test('returns no results for conflicting filters', () => {
    const result = filterAndSortEvents(
      createEvents(),
      {
        status: 'COMPLETED',
        type: 'WEDDING'
      }
    );

    expect(result).toEqual([]);
  });
});

describe('Invalid data and collection preservation', () => {
  test('handles an empty event collection', () => {
    expect(filterAndSortEvents([])).toEqual([]);
  });

  test('handles a missing event collection', () => {
    expect(filterAndSortEvents()).toEqual([]);
  });

  test.each([null, {}, 'invalid', 123])(
    'handles an invalid event collection',
    (events) => {
      expect(filterAndSortEvents(events)).toEqual([]);
    }
  );

  test('ignores records without event information', () => {
    const events = [
      null,
      undefined,
      {},
      { id: 'invalid', event: null },
      ...createEvents()
    ];

    expect(filterAndSortEvents(events)).toHaveLength(4);
  });

  test('does not modify the original event collection', () => {
    const events = createEvents();
    const original = JSON.parse(JSON.stringify(events));

    filterAndSortEvents(events, {
      search: 'wedding',
      sort: 'NAME'
    });

    expect(events).toEqual(original);
  });

  test('returns a new array instead of the original array', () => {
    const events = createEvents();

    expect(filterAndSortEvents(events)).not.toBe(events);
  });
});

describe('Active event filter detection', () => {
  test('returns false for default filters', () => {
    expect(hasActiveEventFilters()).toBe(false);
  });

  test('returns false for an empty filter object', () => {
    expect(hasActiveEventFilters({})).toBe(false);
  });

  test('returns false for whitespace-only search', () => {
    expect(
      hasActiveEventFilters({ search: '   ' })
    ).toBe(false);
  });

  test.each([
    { search: 'wedding' },
    { status: 'DRAFT' },
    { type: 'BIRTHDAY' },
    { sort: 'NAME' },
    { sort: 'OLDEST' },
    { sort: 'UPCOMING' }
  ])('detects active filters: %j', (filters) => {
    expect(hasActiveEventFilters(filters)).toBe(true);
  });

  test('detects multiple active filters', () => {
    expect(
      hasActiveEventFilters({
        search: 'wedding',
        status: 'DRAFT',
        type: 'WEDDING',
        sort: 'NAME'
      })
    ).toBe(true);
  });

  test('returns false after resetting filters', () => {
    expect(
      hasActiveEventFilters({
        ...DEFAULT_EVENT_FILTERS
      })
    ).toBe(false);
  });
});