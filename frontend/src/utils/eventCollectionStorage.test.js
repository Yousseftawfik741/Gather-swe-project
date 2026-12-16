
import {
  EVENT_STATUSES,
  createEventRecord,
  loadEventCollection,
  getEventById,
  saveEventRecord,
  updateEventStatus
} from './eventCollectionStorage';

const STORAGE_KEY = 'gather.events.collection.v1';

let nextId;
let originalCrypto;

function createSampleEvent(title = 'Sample Wedding') {
  const record = createEventRecord();

  return {
    ...record,
    event: {
      ...record.event,
      title,
      type: 'WEDDING',
      city: 'Cairo',
      startDate: '2027-06-15T18:00',
      endDate: '2027-06-15T23:00',
      guestCount: '100',
      plannedBudget: '50000'
    }
  };
}

beforeEach(() => {
  window.localStorage.clear();

  nextId = 0;

  originalCrypto = Object.getOwnPropertyDescriptor(
    window,
    'crypto'
  );

  Object.defineProperty(window, 'crypto', {
    configurable: true,
    value: {
      randomUUID: jest.fn(() => `event-${++nextId}`)
    }
  });
});

afterEach(() => {
  jest.restoreAllMocks();

  if (originalCrypto) {
    Object.defineProperty(
      window,
      'crypto',
      originalCrypto
    );
  } else {
    Reflect.deleteProperty(window, 'crypto');
  }

  window.localStorage.clear();
});

describe('Event collection storage', () => {
  test('creates an empty event collection', () => {
    expect(loadEventCollection()).toEqual({
      success: true,
      events: []
    });
  });

  test('creates events with unique identifiers', () => {
    const first = createEventRecord();
    const second = createEventRecord();

    expect(first.id).toBeTruthy();
    expect(second.id).toBeTruthy();
    expect(first.id).not.toBe(second.id);
  });

  test('creates new events with draft status', () => {
    const record = createEventRecord();

    expect(record.status).toBe(EVENT_STATUSES.DRAFT);
    expect(record.currentStep).toBe(0);
    expect(record.highestStep).toBe(0);
  });

  test('creates events with valid timestamps', () => {
    const record = createEventRecord();

    expect(
      Number.isNaN(Date.parse(record.createdAt))
    ).toBe(false);

    expect(record.updatedAt).toBe(record.createdAt);
  });

  test('saves an event draft successfully', () => {
    const record = createSampleEvent();
    const result = saveEventRecord(record);

    expect(result.success).toBe(true);
    expect(result.event.id).toBe(record.id);
    expect(result.event.event.title).toBe('Sample Wedding');
    expect(result.savedAt).toBeTruthy();
  });

  test('restores a previously saved event', () => {
    const record = createSampleEvent();

    saveEventRecord(record);

    const result = loadEventCollection();

    expect(result.success).toBe(true);
    expect(result.events).toHaveLength(1);
    expect(result.events[0].id).toBe(record.id);
    expect(result.events[0].event).toEqual(record.event);
  });

  test('stores multiple independent events', () => {
    const first = createSampleEvent('Wedding');
    const second = createSampleEvent('Birthday');

    saveEventRecord(first);
    saveEventRecord(second);

    const result = loadEventCollection();

    expect(result.success).toBe(true);
    expect(result.events).toHaveLength(2);

    expect(
      result.events.map((record) => record.event.title)
    ).toEqual(['Wedding', 'Birthday']);
  });

  test('retrieves a specific event by its identifier', () => {
    const first = createSampleEvent('Wedding');
    const second = createSampleEvent('Corporate Event');

    saveEventRecord(first);
    saveEventRecord(second);

    const result = getEventById(second.id);

    expect(result.success).toBe(true);
    expect(result.found).toBe(true);
    expect(result.event.id).toBe(second.id);
    expect(result.event.event.title).toBe('Corporate Event');
  });

  test('handles a missing event identifier', () => {
    expect(getEventById('missing-event')).toEqual({
      success: true,
      found: false,
      event: null
    });
  });

  test.each(['', '   ', null, undefined, 123])(
    'rejects an invalid event identifier: %p',
    (identifier) => {
      const result = getEventById(identifier);

      expect(result.success).toBe(false);
      expect(result.event).toBeNull();
      expect(result.error).toBeTruthy();
    }
  );

  test('updates an event without creating a duplicate', () => {
    const record = createSampleEvent();

    saveEventRecord(record);

    const result = saveEventRecord({
      ...record,
      event: {
        ...record.event,
        title: 'Updated Wedding'
      }
    });

    expect(result.success).toBe(true);

    const collection = loadEventCollection();

    expect(collection.events).toHaveLength(1);
    expect(collection.events[0].event.title).toBe(
      'Updated Wedding'
    );
  });

  test('preserves other events when updating one event', () => {
    const first = createSampleEvent('Wedding');
    const second = createSampleEvent('Birthday');

    saveEventRecord(first);
    saveEventRecord(second);

    saveEventRecord({
      ...first,
      event: {
        ...first.event,
        title: 'Updated Wedding'
      }
    });

    const result = getEventById(second.id);

    expect(result.success).toBe(true);
    expect(result.event.event.title).toBe('Birthday');
    expect(loadEventCollection().events).toHaveLength(2);
  });

  test('preserves the original creation timestamp', () => {
    const record = {
      ...createSampleEvent(),
      createdAt: '2026-12-01T10:00:00.000Z'
    };

    saveEventRecord(record);

    const result = saveEventRecord({
      ...record,
      createdAt: '2026-12-15T10:00:00.000Z'
    });

    expect(result.success).toBe(true);
    expect(result.event.createdAt).toBe(
      '2026-12-01T10:00:00.000Z'
    );
  });

  test('preserves the current and highest planning steps', () => {
    const record = {
      ...createSampleEvent(),
      currentStep: 2,
      highestStep: 4
    };

    saveEventRecord(record);

    const result = getEventById(record.id);

    expect(result.event.currentStep).toBe(2);
    expect(result.event.highestStep).toBe(4);
  });

  test('normalizes planning steps outside the valid range', () => {
    const record = {
      ...createSampleEvent(),
      currentStep: 20,
      highestStep: -5
    };

    const result = saveEventRecord(record);

    expect(result.success).toBe(true);
    expect(result.event.currentStep).toBe(5);
    expect(result.event.highestStep).toBe(5);
  });

  test('preserves external venue information', () => {
    const record = {
      ...createSampleEvent(),
      venue: {
        venueId: '',
        externalVenueName: 'Sample Venue',
        externalVenueAddress: 'Sample Address',
        externalVenueCity: 'Cairo'
      }
    };

    saveEventRecord(record);

    expect(getEventById(record.id).event.venue).toEqual(
      record.venue
    );
  });

  test('preserves marketplace venue identifiers', () => {
    const record = {
      ...createSampleEvent(),
      venue: {
        venueId: 'venue-123',
        externalVenueName: '',
        externalVenueAddress: '',
        externalVenueCity: ''
      }
    };

    saveEventRecord(record);

    expect(getEventById(record.id).event.venue).toEqual(
      record.venue
    );
  });

  test('restores old venue records without a marketplace identifier', () => {
    const record = createSampleEvent();

    record.venue = {
      externalVenueName: 'Old Venue',
      externalVenueAddress: 'Old Address',
      externalVenueCity: 'Cairo'
    };

    saveEventRecord(record);

    expect(getEventById(record.id).event.venue).toEqual({
      venueId: '',
      externalVenueName: 'Old Venue',
      externalVenueAddress: 'Old Address',
      externalVenueCity: 'Cairo'
    });
  });

  test('preserves selected services', () => {
    const record = {
      ...createSampleEvent(),
      selectedServices: ['photography', 'catering']
    };

    saveEventRecord(record);

    expect(
      getEventById(record.id).event.selectedServices
    ).toEqual(['photography', 'catering']);
  });

  test('normalizes duplicate and invalid services', () => {
    const record = {
      ...createSampleEvent(),
      selectedServices: [
        'photography',
        'photography',
        '',
        '   ',
        null,
        'catering'
      ]
    };

    const result = saveEventRecord(record);

    expect(result.success).toBe(true);
    expect(result.event.selectedServices).toEqual([
      'photography',
      'catering'
    ]);
  });

  test('preserves valid event expenses', () => {
    const expenses = [
      {
        id: 'expense-1',
        category: 'Venue',
        description: 'Venue reservation',
        amount: '10000'
      }
    ];

    const record = {
      ...createSampleEvent(),
      expenses
    };

    saveEventRecord(record);

    expect(
      getEventById(record.id).event.expenses
    ).toEqual(expenses);
  });

  test('filters invalid event expenses', () => {
    const validExpense = {
      id: 'expense-1',
      category: 'Venue',
      description: 'Venue reservation',
      amount: '10000'
    };

    const record = {
      ...createSampleEvent(),
      expenses: [
        validExpense,
        {
          ...validExpense,
          id: 'expense-2',
          amount: '-100'
        },
        {
          ...validExpense,
          id: 'expense-3',
          amount: ''
        },
        null
      ]
    };

    const result = saveEventRecord(record);

    expect(result.success).toBe(true);
    expect(result.event.expenses).toEqual([validExpense]);
  });

  test('preserves valid guest information', () => {
    const guests = [
      {
        id: 'guest-1',
        name: 'Sample Guest',
        email: 'guest@example.com',
        group: 'Friends',
        status: 'Confirmed'
      }
    ];

    const record = {
      ...createSampleEvent(),
      guests
    };

    saveEventRecord(record);

    expect(
      getEventById(record.id).event.guests
    ).toEqual(guests);
  });

  test('filters invalid guest information', () => {
    const validGuest = {
      id: 'guest-1',
      name: 'Sample Guest',
      email: 'guest@example.com',
      group: 'Friends',
      status: 'Pending'
    };

    const record = {
      ...createSampleEvent(),
      guests: [
        validGuest,
        {
          ...validGuest,
          id: 'guest-2',
          name: ''
        },
        {
          ...validGuest,
          id: 'guest-3',
          status: 'Unknown'
        },
        null
      ]
    };

    const result = saveEventRecord(record);

    expect(result.success).toBe(true);
    expect(result.event.guests).toEqual([validGuest]);
  });

  test('updates a draft event to planned status', () => {
    const record = createSampleEvent();

    saveEventRecord(record);

    const result = updateEventStatus(
      record.id,
      EVENT_STATUSES.PLANNED
    );

    expect(result.success).toBe(true);
    expect(result.event.status).toBe(EVENT_STATUSES.PLANNED);

    expect(
      getEventById(record.id).event.status
    ).toBe(EVENT_STATUSES.PLANNED);
  });

  test('updates a planned event to completed status', () => {
    const record = {
      ...createSampleEvent(),
      status: EVENT_STATUSES.PLANNED
    };

    saveEventRecord(record);

    const result = updateEventStatus(
      record.id,
      EVENT_STATUSES.COMPLETED
    );

    expect(result.success).toBe(true);
    expect(result.event.status).toBe(
      EVENT_STATUSES.COMPLETED
    );
  });

  test('rejects an unsupported event status', () => {
    const record = createSampleEvent();

    saveEventRecord(record);

    const result = updateEventStatus(
      record.id,
      'UNKNOWN'
    );

    expect(result.success).toBe(false);

    expect(
      getEventById(record.id).event.status
    ).toBe(EVENT_STATUSES.DRAFT);
  });

  test('rejects status updates for missing events', () => {
    const result = updateEventStatus(
      'missing-event',
      EVENT_STATUSES.PLANNED
    );

    expect(result.success).toBe(false);
    expect(result.error).toBeTruthy();
  });

  test('rejects saving an empty event', () => {
    const result = saveEventRecord(createEventRecord());

    expect(result.success).toBe(false);
    expect(loadEventCollection().events).toHaveLength(0);
  });

  test('rejects invalid event records', () => {
    expect(saveEventRecord(null).success).toBe(false);
    expect(saveEventRecord({}).success).toBe(false);

    expect(
      saveEventRecord({
        ...createSampleEvent(),
        status: 'INVALID'
      }).success
    ).toBe(false);
  });

  test('handles corrupted collection JSON', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      'invalid-json'
    );

    const result = loadEventCollection();

    expect(result.success).toBe(false);
    expect(result.error).toBeTruthy();
  });

  test('rejects unsupported storage versions', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 999,
        events: []
      })
    );

    expect(loadEventCollection().success).toBe(false);
  });

  test('rejects duplicate stored event identifiers', () => {
    const record = createSampleEvent();

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        events: [record, record]
      })
    );

    expect(loadEventCollection().success).toBe(false);
  });

  test('preserves corrupted storage when saving fails', () => {
    const originalStorage = 'invalid-json';

    window.localStorage.setItem(
      STORAGE_KEY,
      originalStorage
    );

    const result = saveEventRecord(createSampleEvent());

    expect(result.success).toBe(false);

    expect(
      window.localStorage.getItem(STORAGE_KEY)
    ).toBe(originalStorage);
  });

  test('handles unavailable local storage', () => {
    jest
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('Storage unavailable');
      });

    expect(loadEventCollection().success).toBe(false);
  });

  test('handles storage write failures', () => {
    jest
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('Storage quota exceeded');
      });

    const result = saveEventRecord(createSampleEvent());

    expect(result.success).toBe(false);
    expect(result.error).toBeTruthy();
  });
});
