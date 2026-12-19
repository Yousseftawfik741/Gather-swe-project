import {
  DASHBOARD_BOOKING_STATUSES,
  formatDashboardDate,
  getDashboardGuestSummary,
  getDashboardVenue,
  getDashboardBookingSummary,
  getEventDashboardSummary,
  buildEventSummaryText,
  getEventSummaryFilename,
  downloadEventSummary
} from './eventDashboard';

import { EVENT_STATUSES } from './eventCollectionStorage';

const venueCatalog = [
  {
    id: 'venue-001',
    name: 'The Grand Garden',
    city: 'Cairo',
    address: 'New Cairo'
  }
];

const record = {
  id: 'event-1',

  status: EVENT_STATUSES.PLANNED,

  event: {
    title: 'Garden Wedding',
    description: 'An outdoor wedding celebration',
    type: 'WEDDING',
    occasion: 'wedding',
    startDate: '2027-01-20T16:00:00',
    endDate: '2027-01-20T23:00:00',
    timeZone: 'Africa/Cairo',
    city: 'Cairo',
    guestCount: '150',
    plannedBudget: '100000'
  },

  venue: {
    venueId: 'venue-001'
  },

  selectedServices: [
    'Photography',
    'Catering',
    'Decoration'
  ],

  expenses: [
    {
      id: 'expense-1',
      category: 'Venue',
      description: 'Venue reservation',
      amount: '45000'
    },
    {
      id: 'expense-2',
      category: 'Photography',
      description: 'Photography package',
      amount: '10000'
    }
  ],

  guests: [
    {
      id: 'guest-1',
      name: 'Private Guest One',
      email: 'private-one@example.com',
      status: 'Confirmed'
    },
    {
      id: 'guest-2',
      name: 'Private Guest Two',
      email: 'private-two@example.com',
      status: 'Pending'
    },
    {
      id: 'guest-3',
      name: 'Private Guest Three',
      email: 'private-three@example.com',
      status: 'Declined'
    }
  ]
};

describe('Dashboard date formatting', () => {
  test('formats a valid event date', () => {
    expect(
      formatDashboardDate('2027-01-20T16:00:00')
    ).toContain('2027');
  });

  test.each([
    '',
    null,
    undefined,
    'invalid-date'
  ])('handles invalid date %p', (value) => {
    expect(
      formatDashboardDate(value)
    ).toBe('Not selected');
  });
});

describe('Dashboard guest statistics', () => {
  test('calculates guest attendance statistics', () => {
    expect(
      getDashboardGuestSummary(record.guests)
    ).toEqual({
      total: 3,
      confirmed: 1,
      declined: 1,
      pending: 1,
      other: 0
    });
  });

  test('handles an empty guest list', () => {
    expect(
      getDashboardGuestSummary([])
    ).toEqual({
      total: 0,
      confirmed: 0,
      declined: 0,
      pending: 0,
      other: 0
    });
  });

  test('handles missing guest information', () => {
    expect(
      getDashboardGuestSummary(null).total
    ).toBe(0);
  });
});

describe('Dashboard venue information', () => {
  test('resolves the selected marketplace venue', () => {
    const result = getDashboardVenue(
      record,
      venueCatalog
    );

    expect(result.name).toBe('The Grand Garden');
    expect(result.city).toBe('Cairo');
    expect(result.address).toBe('New Cairo');
    expect(result.isMarketplaceVenue).toBe(true);
    expect(result.isSelected).toBe(true);
  });

  test('supports an external venue', () => {
    const result = getDashboardVenue({
      venue: {
        externalVenueName: 'Private Garden',
        externalVenueCity: 'Giza',
        externalVenueAddress: 'Example address'
      }
    });

    expect(result.name).toBe('Private Garden');
    expect(result.city).toBe('Giza');
    expect(result.isExternalVenue).toBe(true);
    expect(result.isSelected).toBe(true);
  });

  test('handles a missing venue', () => {
    const result = getDashboardVenue({
      event: {
        city: 'Cairo'
      }
    });

    expect(result.isSelected).toBe(false);
    expect(result.name).toBe('Venue not selected');
    expect(result.city).toBe('Cairo');
  });

  test('handles an unavailable marketplace venue record', () => {
    const result = getDashboardVenue(
      {
        venue: {
          venueId: 'unknown-venue'
        }
      },
      venueCatalog
    );

    expect(result.name).toBe(
      'Selected marketplace venue'
    );

    expect(result.isMarketplaceVenue).toBe(true);
  });
});

describe('Dashboard booking information', () => {
  test('identifies an event without booking selections', () => {
    const booking = getDashboardBookingSummary({});

    expect(booking.status).toBe(
      DASHBOARD_BOOKING_STATUSES.NO_SELECTION
    );

    expect(booking.submitted).toBe(false);
  });

  test('identifies a booking request that is not prepared', () => {
    const booking = getDashboardBookingSummary(record);

    expect(booking.status).toBe(
      DASHBOARD_BOOKING_STATUSES.NOT_PREPARED
    );
  });

  test('identifies a prepared booking request draft', () => {
    const booking = getDashboardBookingSummary({
      ...record,
      bookingRequest: {
        signature: 'sample-signature',
        createdAt: '2026-12-19T12:00:00.000Z'
      }
    });

    expect(booking.status).toBe(
      DASHBOARD_BOOKING_STATUSES.DRAFT_PREPARED
    );

    expect(booking.label).toBe(
      'Request draft prepared'
    );

    expect(booking.submitted).toBe(false);
  });

  test('rejects an invalid booking draft timestamp', () => {
    const booking = getDashboardBookingSummary({
      ...record,
      bookingRequest: {
        signature: 'sample-signature',
        createdAt: 'invalid'
      }
    });

    expect(booking.status).toBe(
      DASHBOARD_BOOKING_STATUSES.NOT_PREPARED
    );
  });

  test('does not treat an external venue as a marketplace booking', () => {
    const booking = getDashboardBookingSummary({
      venue: {
        externalVenueName: 'Private Garden'
      },
      selectedServices: []
    });

    expect(booking.status).toBe(
      DASHBOARD_BOOKING_STATUSES.NO_SELECTION
    );
  });

  test('recognizes selected services without a venue', () => {
    const booking = getDashboardBookingSummary({
      selectedServices: ['Photography']
    });

    expect(booking.status).toBe(
      DASHBOARD_BOOKING_STATUSES.NOT_PREPARED
    );
  });
});

describe('Individual event dashboard summary', () => {
  test('provides the main event information', () => {
    const summary = getEventDashboardSummary(
      record,
      venueCatalog
    );

    expect(summary.id).toBe('event-1');
    expect(summary.title).toBe('Garden Wedding');
    expect(summary.status).toBe('Planned');
    expect(summary.plannedGuestCount).toBe(150);
  });

  test('provides selected service information', () => {
    const summary = getEventDashboardSummary(
      record,
      venueCatalog
    );

    expect(summary.services).toEqual([
      'Photography',
      'Catering',
      'Decoration'
    ]);
  });

  test('removes repeated service selections', () => {
    const summary = getEventDashboardSummary({
      ...record,
      selectedServices: [
        'Photography',
        ' Photography ',
        'Catering',
        ''
      ]
    });

    expect(summary.services).toEqual([
      'Photography',
      'Catering'
    ]);
  });

  test('calculates the budget summary', () => {
    const summary = getEventDashboardSummary(
      record,
      venueCatalog
    );

    expect(summary.budget.budgetCents).toBe(10000000);
    expect(summary.budget.totalCents).toBe(5500000);
    expect(summary.budget.remainingCents).toBe(4500000);
  });

  test('includes the existing planning checklist', () => {
    const summary = getEventDashboardSummary(
      record,
      venueCatalog
    );

    expect(summary.planning.tasks).toHaveLength(6);
    expect(summary.planning.progress).toBe(100);
  });

  test('handles a new incomplete event', () => {
    const summary = getEventDashboardSummary({
      event: {},
      status: EVENT_STATUSES.DRAFT
    });

    expect(summary.title).toBe('Untitled Event');
    expect(summary.status).toBe('Draft');
    expect(summary.plannedGuestCount).toBeNull();
    expect(summary.services).toEqual([]);
    expect(summary.planning.progress).toBe(0);
  });

  test('identifies a completed event', () => {
    const summary = getEventDashboardSummary({
      ...record,
      status: EVENT_STATUSES.COMPLETED
    });

    expect(summary.status).toBe('Completed');
  });

  test('handles a missing planned guest count', () => {
    const summary = getEventDashboardSummary({
      ...record,
      event: {
        ...record.event,
        guestCount: ''
      }
    });

    expect(summary.plannedGuestCount).toBeNull();
  });
});

describe('Event summary export', () => {
  const summary = getEventDashboardSummary(
    record,
    venueCatalog
  );

  test('includes the event information', () => {
    const text = buildEventSummaryText(summary);

    expect(text).toContain('GATHER — EVENT SUMMARY');
    expect(text).toContain('Garden Wedding');
    expect(text).toContain('The Grand Garden');
    expect(text).toContain('Photography');
  });

  test('includes budget and guest statistics', () => {
    const text = buildEventSummaryText(summary);

    expect(text).toContain('BUDGET SUMMARY');
    expect(text).toContain('Guest list total: 3');
    expect(text).toContain('Confirmed: 1');
  });

  test('includes custom checklist tasks', () => {
    const text = buildEventSummaryText(summary, [
      {
        id: 'task-1',
        title: 'Confirm flower arrangements',
        completed: true
      }
    ]);

    expect(text).toContain(
      'Confirm flower arrangements: Completed'
    );
  });

  test('excludes private guest names and email addresses', () => {
    const text = buildEventSummaryText(summary);

    expect(text).not.toContain('Private Guest One');
    expect(text).not.toContain('private-one@example.com');
  });

  test('clearly identifies that provider submission has not occurred', () => {
    const text = buildEventSummaryText(summary);

    expect(text).toContain(
      'Provider submission: Not submitted'
    );
  });

  test('creates a safe filename', () => {
    expect(
      getEventSummaryFilename('Garden Wedding!')
    ).toBe('gather-event-garden-wedding.txt');
  });

  test('removes unsupported filename characters', () => {
    expect(
      getEventSummaryFilename(' Wedding / Party: 2027 ')
    ).toBe('gather-event-wedding-party-2027.txt');
  });

  test('provides a fallback filename', () => {
    expect(
      getEventSummaryFilename('')
    ).toBe('gather-event-summary.txt');
  });

  test('limits filename length', () => {
    const filename = getEventSummaryFilename(
      'a'.repeat(200)
    );

    expect(filename.length).toBeLessThanOrEqual(77);
  });

  test('downloads the event summary and releases the temporary URL', () => {
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;

    URL.createObjectURL = jest.fn(
      () => 'blob:event-summary'
    );

    URL.revokeObjectURL = jest.fn();

    const clickSpy = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    try {
      downloadEventSummary(summary);

      expect(URL.createObjectURL).toHaveBeenCalledWith(
        expect.any(Blob)
      );

      expect(clickSpy).toHaveBeenCalledTimes(1);

      expect(URL.revokeObjectURL).toHaveBeenCalledWith(
        'blob:event-summary'
      );

      expect(
        document.querySelector(
          'a[download="gather-event-garden-wedding.txt"]'
        )
      ).not.toBeInTheDocument();
    } finally {
      clickSpy.mockRestore();

      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    }
  });
});