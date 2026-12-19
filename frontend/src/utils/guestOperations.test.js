import {
  createGuestCsv,
  parseGuestCsv,
  importGuestCsv,
  getAttendanceStatistics,
  markGuestPresent,
  undoGuestCheckIn
} from './guestOperations';

import {
  getEventById,
  saveEventRecord
} from './eventCollectionStorage';

jest.mock('./eventCollectionStorage');

const guests = [
  {
    id: 'guest-1',
    name: 'Demo Guest One',
    email: 'one@example.com',
    group: 'Family',
    status: 'Confirmed'
  },
  {
    id: 'guest-2',
    name: 'Demo Guest Two',
    email: 'two@example.com',
    group: 'Friends',
    status: 'Pending'
  }
];

const HEADER = 'name,email,group,status';

let originalCryptoDescriptor;
let idCounter;

beforeAll(() => {
  originalCryptoDescriptor =
    Object.getOwnPropertyDescriptor(
      window,
      'crypto'
    );

  Object.defineProperty(window, 'crypto', {
    configurable: true,

    value: {
      randomUUID: () => {
        idCounter += 1;
        return `imported-guest-${idCounter}`;
      }
    }
  });
});

afterAll(() => {
  if (originalCryptoDescriptor) {
    Object.defineProperty(
      window,
      'crypto',
      originalCryptoDescriptor
    );
  } else {
    Reflect.deleteProperty(window, 'crypto');
  }
});

beforeEach(() => {
  jest.clearAllMocks();

  idCounter = 0;

  getEventById.mockReturnValue({
    success: true,
    found: true,

    event: {
      id: 'event-1',
      status: 'DRAFT',

      event: {
        title: 'Demo Celebration'
      },

      guests
    }
  });

  saveEventRecord.mockImplementation(
    (event) => ({
      success: true,
      event
    })
  );
});

describe('guest CSV export', () => {
  test('exports the correct CSV headers', () => {
    expect(
      createGuestCsv([])
    ).toBe(HEADER);
  });

  test('exports guest information', () => {
    const result = createGuestCsv(guests);

    expect(result).toContain(
      '"Demo Guest One","one@example.com","Family","Confirmed"'
    );
  });

  test('preserves commas and quotes', () => {
    const result = createGuestCsv([
      {
        name: 'Guest, "Demo"',
        email: '',
        group: 'Friends',
        status: 'Pending'
      }
    ]);

    const parsed = parseGuestCsv(result);

    expect(parsed.success).toBe(true);

    expect(parsed.guests[0].name).toBe(
      'Guest, "Demo"'
    );
  });

  test('prefixes formula-like values', () => {
    const result = createGuestCsv([
      {
        name: '=1+1',
        email: '',
        group: 'Demo',
        status: 'Pending'
      }
    ]);

    expect(result).toContain(
      `"'=1+1"`
    );
  });
});

describe('guest CSV parsing', () => {
  test('parses a valid guest list', () => {
    const csv = [
      HEADER,
      'Guest A,a@example.com,Family,Confirmed'
    ].join('\n');

    const result = parseGuestCsv(csv);

    expect(result).toEqual({
      success: true,

      guests: [
        {
          name: 'Guest A',
          email: 'a@example.com',
          group: 'Family',
          status: 'Confirmed'
        }
      ]
    });
  });

  test('supports Windows CSV line endings', () => {
    const result = parseGuestCsv(
      `${HEADER}\r\nGuest A,,Family,Pending\r\n`
    );

    expect(result.success).toBe(true);
    expect(result.guests).toHaveLength(1);
  });

  test('supports a UTF-8 byte order mark', () => {
    const result = parseGuestCsv(
      `\uFEFF${HEADER}\nGuest A,,,Pending`
    );

    expect(result.success).toBe(true);
  });

  test('supports case-insensitive RSVP statuses', () => {
    const result = parseGuestCsv(
      `${HEADER}\nGuest A,,,confirmed`
    );

    expect(result.guests[0].status).toBe(
      'Confirmed'
    );
  });

  test('defaults an empty RSVP status to Pending', () => {
    const result = parseGuestCsv(
      `${HEADER}\nGuest A,,,`
    );

    expect(result.guests[0].status).toBe(
      'Pending'
    );
  });

  test('rejects incorrect headers', () => {
    const result = parseGuestCsv(
      'wrong,header\nGuest A,Pending'
    );

    expect(result.success).toBe(false);
  });

  test('rejects missing guest names', () => {
    const result = parseGuestCsv(
      `${HEADER}\n,a@example.com,Family,Pending`
    );

    expect(result.success).toBe(false);

    expect(result.error).toContain(
      'Enter a guest name.'
    );
  });

  test('rejects invalid email addresses', () => {
    const result = parseGuestCsv(
      `${HEADER}\nGuest A,invalid-email,Family,Pending`
    );

    expect(result.success).toBe(false);
  });

  test('rejects invalid RSVP statuses', () => {
    const result = parseGuestCsv(
      `${HEADER}\nGuest A,,,Unknown`
    );

    expect(result.success).toBe(false);
  });

  test('rejects incomplete quoted fields', () => {
    const result = parseGuestCsv(
      `${HEADER}\n"Guest A,,Family,Pending`
    );

    expect(result.success).toBe(false);
  });

  test('rejects incorrect column counts', () => {
    const result = parseGuestCsv(
      `${HEADER}\nGuest A,Family`
    );

    expect(result.success).toBe(false);
  });

  test('rejects empty guest lists', () => {
    expect(
      parseGuestCsv(HEADER).success
    ).toBe(false);
  });

  test('rejects more than 500 guests', () => {
    const rows = Array.from(
      { length: 501 },

      (_, index) =>
        `Guest ${index},,,Pending`
    );

    const result = parseGuestCsv(
      [HEADER, ...rows].join('\n')
    );

    expect(result.success).toBe(false);
  });
});

describe('guest CSV import', () => {
  test('imports guests without replacing existing guests', () => {
    const result = importGuestCsv(
      'event-1',

      `${HEADER}\nNew Guest,new@example.com,Friends,Pending`
    );

    expect(result.success).toBe(true);
    expect(result.importedCount).toBe(1);
    expect(result.event.guests).toHaveLength(3);
    expect(result.event.guests[0]).toEqual(guests[0]);
  });

  test('preserves event information', () => {
    const result = importGuestCsv(
      'event-1',

      `${HEADER}\nNew Guest,,,Pending`
    );

    expect(result.event.event.title).toBe(
      'Demo Celebration'
    );

    expect(result.event.status).toBe('DRAFT');
  });

  test('skips existing duplicate guests', () => {
    const result = importGuestCsv(
      'event-1',

      `${HEADER}\nDemo Guest One,ONE@example.com,Family,Confirmed`
    );

    expect(result.importedCount).toBe(0);
    expect(result.skippedCount).toBe(1);
    expect(saveEventRecord).not.toHaveBeenCalled();
  });

  test('skips duplicate rows within the import', () => {
    const csv = [
      HEADER,
      'New Guest,new@example.com,Family,Pending',
      'New Guest,new@example.com,Family,Pending'
    ].join('\n');

    const result = importGuestCsv(
      'event-1',
      csv
    );

    expect(result.importedCount).toBe(1);
    expect(result.skippedCount).toBe(1);
  });

  test('assigns unique identifiers to imported guests', () => {
    const csv = [
      HEADER,
      'Guest A,,,Pending',
      'Guest B,,,Pending'
    ].join('\n');

    const result = importGuestCsv(
      'event-1',
      csv
    );

    expect(
      new Set(
        result.event.guests.map(
          (guest) => guest.id
        )
      ).size
    ).toBe(4);
  });

  test('does not save partially invalid imports', () => {
    const csv = [
      HEADER,
      'Valid Guest,,,Pending',
      ',,,Pending'
    ].join('\n');

    const result = importGuestCsv(
      'event-1',
      csv
    );

    expect(result.success).toBe(false);
    expect(saveEventRecord).not.toHaveBeenCalled();
  });

  test('handles missing events', () => {
    getEventById.mockReturnValue({
      success: true,
      found: false,
      event: null
    });

    const result = importGuestCsv(
      'unknown-event',

      `${HEADER}\nNew Guest,,,Pending`
    );

    expect(result.success).toBe(false);
    expect(saveEventRecord).not.toHaveBeenCalled();
  });

  test('propagates storage failures', () => {
    saveEventRecord.mockReturnValue({
      success: false,
      error: 'Unable to save.'
    });

    const result = importGuestCsv(
      'event-1',

      `${HEADER}\nNew Guest,,,Pending`
    );

    expect(result).toEqual({
      success: false,
      error: 'Unable to save.'
    });
  });
});

describe('attendance management', () => {
  test('calculates attendance statistics', () => {
    expect(
      getAttendanceStatistics(
        guests,
        ['guest-1']
      )
    ).toEqual({
      total: 2,
      confirmed: 1,
      present: 1,
      awaiting: 0
    });
  });

  test('handles an empty guest list', () => {
    expect(
      getAttendanceStatistics([], [])
    ).toEqual({
      total: 0,
      confirmed: 0,
      present: 0,
      awaiting: 0
    });
  });

  test('checks in a confirmed guest', () => {
    expect(
      markGuestPresent(
        guests,
        [],
        'guest-1'
      )
    ).toEqual({
      success: true,
      checkedInIds: ['guest-1']
    });
  });

  test('prevents duplicate check-ins', () => {
    const result = markGuestPresent(
      guests,
      ['guest-1'],
      'guest-1'
    );

    expect(result.success).toBe(false);

    expect(result.error).toBe(
      'This guest has already checked in.'
    );
  });

  test('rejects pending guests', () => {
    const result = markGuestPresent(
      guests,
      [],
      'guest-2'
    );

    expect(result.success).toBe(false);
  });

  test('rejects unknown guests', () => {
    const result = markGuestPresent(
      guests,
      [],
      'unknown-guest'
    );

    expect(result.success).toBe(false);
  });

  test('reverses a demonstration check-in', () => {
    expect(
      undoGuestCheckIn(
        ['guest-1'],
        'guest-1'
      )
    ).toEqual({
      success: true,
      checkedInIds: []
    });
  });

  test('rejects reversing an absent check-in', () => {
    expect(
      undoGuestCheckIn(
        [],
        'guest-1'
      ).success
    ).toBe(false);
  });

  test('ignores attendance identifiers outside the guest list', () => {
    const result = getAttendanceStatistics(
      guests,
      ['unknown-guest']
    );

    expect(result.present).toBe(0);
  });
});