import {
  getPlanningChecklist,
  getPlanningSummary,
  getPlanningProgress
} from './eventPlanningProgress';

import { EVENT_STATUSES } from './eventCollectionStorage';

function createRecord(overrides = {}) {
  return {
    status: EVENT_STATUSES.DRAFT,
    event: {
      title: '',
      type: '',
      city: '',
      startDate: '',
      endDate: '',
      plannedBudget: ''
    },
    venue: {
      externalVenueName: '',
      externalVenueAddress: '',
      externalVenueCity: ''
    },
    selectedServices: [],
    guests: [],
    ...overrides
  };
}

function createValidDetails(overrides = {}) {
  return {
    title: 'Wedding Celebration',
    type: 'WEDDING',
    city: 'Cairo',
    startDate: '2027-06-15T10:00:00',
    endDate: '2027-06-15T18:00:00',
    plannedBudget: '',
    ...overrides
  };
}

function createValidVenue(overrides = {}) {
  return {
    externalVenueName: 'Garden Venue',
    externalVenueAddress: 'Main Street',
    externalVenueCity: 'Cairo',
    ...overrides
  };
}

function getTask(record, id) {
  return getPlanningChecklist(record).find(
    (task) => task.id === id
  );
}

describe('Planning checklist', () => {
  test('returns six planning tasks', () => {
    expect(getPlanningChecklist(createRecord())).toHaveLength(6);
  });

  test('returns tasks in the correct order', () => {
    expect(
      getPlanningChecklist(createRecord()).map((task) => task.id)
    ).toEqual([
      'details',
      'venue',
      'services',
      'budget',
      'guests',
      'review'
    ]);
  });

  test('marks details and review as required', () => {
    const tasks = getPlanningChecklist(createRecord());

    expect(
      tasks.filter((task) => !task.optional).map((task) => task.id)
    ).toEqual(['details', 'review']);
  });

  test('marks four planning tasks as optional', () => {
    const tasks = getPlanningChecklist(createRecord());

    expect(
      tasks.filter((task) => task.optional).map((task) => task.id)
    ).toEqual(['venue', 'services', 'budget', 'guests']);
  });

  test('marks all tasks incomplete for an empty draft', () => {
    expect(
      getPlanningChecklist(createRecord()).every(
        (task) => !task.completed
      )
    ).toBe(true);
  });

  test('does not skip optional tasks in a draft', () => {
    expect(
      getPlanningChecklist(createRecord()).every(
        (task) => !task.skipped
      )
    ).toBe(true);
  });

  test('handles a missing event record', () => {
    expect(getPlanningChecklist(undefined)).toHaveLength(6);
    expect(getPlanningProgress(undefined)).toBe(0);
  });
});

describe('Event details completion', () => {
  test('completes valid event details', () => {
    const record = createRecord({
      event: createValidDetails()
    });

    expect(getTask(record, 'details').completed).toBe(true);
  });

  test.each(['title', 'type', 'city'])(
    'rejects a missing %s',
    (field) => {
      const record = createRecord({
        event: createValidDetails({ [field]: '' })
      });

      expect(getTask(record, 'details').completed).toBe(false);
    }
  );

  test('rejects whitespace-only titles', () => {
    const record = createRecord({
      event: createValidDetails({ title: '   ' })
    });

    expect(getTask(record, 'details').completed).toBe(false);
  });

  test('rejects an invalid start date', () => {
    const record = createRecord({
      event: createValidDetails({ startDate: 'invalid' })
    });

    expect(getTask(record, 'details').completed).toBe(false);
  });

  test('rejects an invalid end date', () => {
    const record = createRecord({
      event: createValidDetails({ endDate: 'invalid' })
    });

    expect(getTask(record, 'details').completed).toBe(false);
  });

  test('rejects an end date before the start date', () => {
    const record = createRecord({
      event: createValidDetails({
        endDate: '2027-06-14T18:00:00'
      })
    });

    expect(getTask(record, 'details').completed).toBe(false);
  });

  test('rejects equal start and end dates', () => {
    const record = createRecord({
      event: createValidDetails({
        endDate: '2027-06-15T10:00:00'
      })
    });

    expect(getTask(record, 'details').completed).toBe(false);
  });
});

describe('Optional planning tasks', () => {
  test('completes a valid venue selection', () => {
    const record = createRecord({
      venue: createValidVenue()
    });

    expect(getTask(record, 'venue').completed).toBe(true);
  });

  test('rejects incomplete venue information', () => {
    const record = createRecord({
      venue: createValidVenue({
        externalVenueAddress: ''
      })
    });

    expect(getTask(record, 'venue').completed).toBe(false);
  });

  test('completes service selection when services exist', () => {
    const record = createRecord({
      selectedServices: ['photography']
    });

    expect(getTask(record, 'services').completed).toBe(true);
  });

  test('rejects invalid service collections', () => {
    const record = createRecord({
      selectedServices: 'photography'
    });

    expect(getTask(record, 'services').completed).toBe(false);
  });

  test.each(['0', '1000', '2500.50'])(
    'accepts a valid budget of %s',
    (plannedBudget) => {
      const record = createRecord({
        event: createValidDetails({ plannedBudget })
      });

      expect(getTask(record, 'budget').completed).toBe(true);
    }
  );

  test.each(['', '   ', '-100', 'invalid', 'Infinity'])(
    'rejects an invalid budget of "%s"',
    (plannedBudget) => {
      const record = createRecord({
        event: createValidDetails({ plannedBudget })
      });

      expect(getTask(record, 'budget').completed).toBe(false);
    }
  );

  test('completes guest preparation when guests exist', () => {
    const record = createRecord({
      guests: [
        {
          id: 'guest-1',
          name: 'Ahmed',
          email: '',
          group: 'Friends',
          status: 'Pending'
        }
      ]
    });

    expect(getTask(record, 'guests').completed).toBe(true);
  });
});

describe('Planning progress calculations', () => {
  test('returns zero progress for an empty draft', () => {
    const summary = getPlanningSummary(createRecord());

    expect(summary).toMatchObject({
      completedCount: 0,
      skippedCount: 0,
      resolvedCount: 0,
      totalCount: 6,
      progress: 0,
      isComplete: false
    });
  });

  test('returns 17 percent after completing event details', () => {
    const record = createRecord({
      event: createValidDetails()
    });

    expect(getPlanningProgress(record)).toBe(17);
  });

  test('returns 50 percent after completing three tasks', () => {
    const record = createRecord({
      event: createValidDetails({
        plannedBudget: '10000'
      }),
      venue: createValidVenue()
    });

    expect(getPlanningProgress(record)).toBe(50);
  });

  test('returns 83 percent before final review', () => {
    const record = createRecord({
      event: createValidDetails({
        plannedBudget: '10000'
      }),
      venue: createValidVenue(),
      selectedServices: ['photography'],
      guests: [{ id: 'guest-1', name: 'Ahmed' }]
    });

    const summary = getPlanningSummary(record);

    expect(summary.completedCount).toBe(5);
    expect(summary.progress).toBe(83);
    expect(summary.isComplete).toBe(false);
  });

  test.each([
    EVENT_STATUSES.PLANNED,
    EVENT_STATUSES.COMPLETED
  ])(
    'returns 100 percent for a finalized %s event',
    (status) => {
      const record = createRecord({
        status,
        event: createValidDetails()
      });

      const summary = getPlanningSummary(record);

      expect(summary).toMatchObject({
        completedCount: 2,
        skippedCount: 4,
        resolvedCount: 6,
        totalCount: 6,
        progress: 100,
        isComplete: true
      });

      expect(getTask(record, 'review').completed).toBe(true);
      expect(getTask(record, 'venue').skipped).toBe(true);
    }
  );
});