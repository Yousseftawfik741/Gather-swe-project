import {
  DECORATION_THEMES,
  VENUE_PACKAGES,
  SERVICE_CATEGORIES,
  normalizePlanningOptions,
  getServicePackages,
  getPlanningEstimate,
  formatPlanningMoney,
  getPlanningOptionsFields,
  createBookingRequestDraft
} from './eventPlanningOptions';

import {
  createEmptyEventDraft,
  saveEventDraft,
  loadEventDraft,
  hasEventDraftContent
} from './eventDraftStorage';

import {
  saveEventRecord,
  getEventById,
  EVENT_STATUSES
} from './eventCollectionStorage';

const venue = {
  venueId: 'venue-001'
};

const catalog = [
  {
    id: 'venue-001',
    name: 'Example venue',
    price: '45000.25',
    currency: 'EGP'
  }
];

const options = {
  themeId: 'garden',
  venuePackage: {
    venueId: 'venue-001',
    packageId: 'setup'
  },
  servicePackages: {
    Photography: 'enhanced'
  }
};

const record = {
  ...createEmptyEventDraft(),
  id: 'test-event',
  status: EVENT_STATUSES.DRAFT,

  event: {
    ...createEmptyEventDraft().event,
    title: 'Wedding',
    type: 'WEDDING',
    plannedBudget: '70000',
    city: 'Cairo',
    startDate: '2027-06-15T10:00',
    endDate: '2027-06-15T18:00'
  },

  venue: {
    ...createEmptyEventDraft().venue,
    ...venue
  },

  selectedServices: ['Photography'],
  planningOptions: options
};

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

describe('Planning options', () => {
  test('provides six distinct themes', () => {
    expect(
      new Set(
        DECORATION_THEMES.map((item) => item.id)
      ).size
    ).toBe(6);
  });

  test('provides venue package preferences', () => {
    expect(VENUE_PACKAGES).toHaveLength(3);
  });

  test('provides packages for every service', () => {
    SERVICE_CATEGORIES.forEach((service) => {
      expect(getServicePackages(service)).toHaveLength(3);
    });
  });

  test('preserves valid selections', () => {
    expect(
      normalizePlanningOptions(
        options,
        venue,
        ['Photography']
      )
    ).toEqual(options);
  });

  test('drops packages for deselected services', () => {
    expect(
      normalizePlanningOptions(
        options,
        venue,
        []
      ).servicePackages
    ).toEqual({});
  });

  test('drops a venue preference when venue changes', () => {
    expect(
      normalizePlanningOptions(
        options,
        { venueId: 'venue-002' },
        ['Photography']
      ).venuePackage
    ).toBeNull();
  });

  test('rejects unrecognized theme and package IDs', () => {
    expect(
      normalizePlanningOptions({
        themeId: 'unknown',

        servicePackages: {
          Photography: 'unknown'
        },

        venuePackage: {
          venueId: 'venue-001',
          packageId: 'unknown'
        }
      }, venue, ['Photography'])
    ).toEqual({
      themeId: '',
      servicePackages: {},
      venuePackage: null
    });
  });

  test('handles missing or invalid option data', () => {
    expect(
      normalizePlanningOptions(null, null, null)
    ).toEqual({
      themeId: '',
      servicePackages: {},
      venuePackage: null
    });
  });

  test('adapts sample rates to birthday events', () => {
    expect(
      getServicePackages(
        'Photography',
        { type: 'BIRTHDAY' }
      )[0].cents
    ).toBe(250000);
  });

  test('does not price unsupported services', () => {
    expect(
      getServicePackages('Unknown')
    ).toEqual([]);
  });
});

describe('Estimates', () => {
  test('adds venue and sample service amount using integer cents', () => {
    const result = getPlanningEstimate(record, catalog);

    expect(result.totalCents).toBe(6300025);
    expect(result.remainingCents).toBe(699975);
    expect(result.unpricedCount).toBe(1);
  });

  test('does not add manual expenses to estimates', () => {
    expect(
      getPlanningEstimate({
        ...record,
        expenses: [{ amount: '100000' }]
      }, catalog).totalCents
    ).toBe(6300025);
  });

  test('makes external venues unpriced', () => {
    const estimate = getPlanningEstimate({
      ...record,

      venue: {
        externalVenueName: 'External venue'
      },

      selectedServices: []
    }, catalog);

    expect(estimate.totalCents).toBe(0);
    expect(estimate.unpricedCount).toBe(1);
  });

  test.each([
    undefined,
    'invalid',
    -1,
    '10.123'
  ])('does not accept invalid venue price %s', (price) => {
    expect(
      getPlanningEstimate(record, [
        {
          ...catalog[0],
          price
        }
      ]).lines[0].cents
    ).toBeNull();
  });

  test('does not convert prices in unknown currencies', () => {
    expect(
      getPlanningEstimate(record, [
        {
          ...catalog[0],
          currency: 'USD'
        }
      ]).lines[0].cents
    ).toBeNull();
  });

  test('requires a quote when a service has no selected package', () => {
    const result = getPlanningEstimate({
      ...record,
      planningOptions: {},
      selectedServices: ['Catering']
    }, catalog);

    expect(
      result.lines.find(
        (line) => line.id === 'service-Catering'
      ).cents
    ).toBeNull();
  });

  test('does not count duplicate service categories twice', () => {
    expect(
      getPlanningEstimate({
        ...record,
        selectedServices: [
          'Photography',
          'Photography'
        ]
      }, catalog).totalCents
    ).toBe(6300025);
  });

  test('identifies an estimate over budget', () => {
    expect(
      getPlanningEstimate({
        ...record,
        event: {
          plannedBudget: '100'
        }
      }, catalog).overBudget
    ).toBe(true);
  });

  test('does not assume an unspecified budget is zero', () => {
    expect(
      getPlanningEstimate({
        ...record,
        event: {}
      }, catalog).remainingCents
    ).toBeNull();
  });

  test('formats cents as EGP', () => {
    expect(
      formatPlanningMoney(125050)
    ).toBe('EGP 1,250.50');
  });
});

describe('Booking request storage', () => {
  test('does not create a booking draft without selections', () => {
    expect(
      createBookingRequestDraft(
        createEmptyEventDraft()
      )
    ).toBeNull();
  });

  test('saves a booking request draft with a timestamp', () => {
    const request = createBookingRequestDraft(
      record,
      new Date('2027-01-01T00:00:00Z')
    );

    expect(request.createdAt).toBe(
      '2027-01-01T00:00:00.000Z'
    );

    expect(
      getPlanningOptionsFields({
        ...record,
        bookingRequest: request
      }).bookingRequest
    ).toEqual(request);
  });

  test('invalidates a booking draft when event dates change', () => {
    const request = createBookingRequestDraft(record);

    expect(
      getPlanningOptionsFields({
        ...record,

        event: {
          ...record.event,
          startDate: '2027-06-16T10:00'
        },

        bookingRequest: request
      }).bookingRequest
    ).toBeUndefined();
  });

  test('invalidates a booking draft when service selection changes', () => {
    const request = createBookingRequestDraft(record);

    expect(
      getPlanningOptionsFields({
        ...record,
        selectedServices: ['Catering'],
        bookingRequest: request
      }).bookingRequest
    ).toBeUndefined();
  });

  test('round trips options and booking drafts in the event collection', () => {
    const bookingRequest = createBookingRequestDraft(record);

    expect(
      saveEventRecord({
        ...record,
        bookingRequest
      }).success
    ).toBe(true);

    const result = getEventById(record.id).event;

    expect(result.planningOptions).toEqual(options);
    expect(result.bookingRequest).toEqual(bookingRequest);
    expect(result.status).toBe(EVENT_STATUSES.DRAFT);
  });

  test('preserves choices through later expense updates', () => {
    const bookingRequest = createBookingRequestDraft(record);

    const saved = saveEventRecord({
      ...record,
      bookingRequest
    }).event;

    expect(
      saveEventRecord({
        ...saved,

        expenses: [
          {
            id: 'expense-1',
            category: 'Venue',
            description: 'Deposit',
            amount: '100'
          }
        ]
      }).success
    ).toBe(true);

    expect(
      getEventById(record.id).event.planningOptions
    ).toEqual(options);

    expect(
      getEventById(record.id).event.bookingRequest
    ).toEqual(bookingRequest);
  });

  test('preserves planning options in legacy draft storage', () => {
    expect(saveEventDraft(record).success).toBe(true);

    expect(
      loadEventDraft().draft.planningOptions
    ).toEqual(options);
  });

  test('keeps existing empty draft shape unchanged', () => {
    expect(
      getPlanningOptionsFields(
        createEmptyEventDraft()
      )
    ).toEqual({});

    expect(
      hasEventDraftContent(
        createEmptyEventDraft()
      )
    ).toBe(false);
  });

  test('recognizes a theme-only draft as content', () => {
    expect(
      hasEventDraftContent({
        ...createEmptyEventDraft(),

        planningOptions: {
          themeId: 'classic'
        }
      })
    ).toBe(true);
  });
});