import {
  getGuestStatistics,
  getGuestGroups,
  filterGuests,
  validateGuest,
  saveGuest,
  removeGuest,
  renameGuestGroup
} from './guestManagement';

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
  },
  {
    id: 'guest-3',
    name: 'Demo Guest Three',
    email: 'three@example.com',
    group: 'Family',
    status: 'Declined'
  }
];

beforeEach(() => {
  jest.clearAllMocks();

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

describe('guest validation', () => {
  test('accepts valid guest information', () => {
    expect(validateGuest(guests[0])).toBe('');
  });

  test('rejects an empty name', () => {
    expect(
      validateGuest({
        ...guests[0],
        name: ' '
      })
    ).toBe('Enter a guest name.');
  });

  test('rejects an invalid email', () => {
    expect(
      validateGuest({
        ...guests[0],
        email: 'invalid-email'
      })
    ).toBe('Enter a valid email address.');
  });

  test('accepts an optional email address', () => {
    expect(
      validateGuest({
        ...guests[0],
        email: ''
      })
    ).toBe('');
  });

  test('rejects unsupported statuses', () => {
    expect(
      validateGuest({
        ...guests[0],
        status: 'Invalid'
      })
    ).toBe('Select a valid RSVP status.');
  });
});

describe('guest statistics', () => {
  test('calculates all RSVP totals', () => {
    expect(
      getGuestStatistics(guests)
    ).toEqual({
      total: 3,
      confirmed: 1,
      pending: 1,
      declined: 1
    });
  });

  test('handles an empty guest list', () => {
    expect(
      getGuestStatistics([])
    ).toEqual({
      total: 0,
      confirmed: 0,
      pending: 0,
      declined: 0
    });
  });
});

describe('guest groups', () => {
  test('returns unique sorted groups', () => {
    expect(
      getGuestGroups(guests)
    ).toEqual([
      'Family',
      'Friends'
    ]);
  });

  test('renames a group for all matching guests', () => {
    const result = renameGuestGroup(
      'event-1',
      'Family',
      'Relatives'
    );

    expect(result.success).toBe(true);

    expect(
      result.event.guests.map(
        (guest) => guest.group
      )
    ).toEqual([
      'Relatives',
      'Friends',
      'Relatives'
    ]);
  });

  test('rejects an existing group name', () => {
    const result = renameGuestGroup(
      'event-1',
      'Family',
      'Friends'
    );

    expect(result.success).toBe(false);
    expect(saveEventRecord).not.toHaveBeenCalled();
  });
});

describe('guest filtering', () => {
  test('searches without case sensitivity', () => {
    expect(
      filterGuests(guests, {
        search: 'GUEST ONE'
      })
    ).toEqual([guests[0]]);
  });

  test('filters by RSVP status', () => {
    expect(
      filterGuests(guests, {
        status: 'Confirmed'
      })
    ).toEqual([guests[0]]);
  });

  test('filters by group', () => {
    expect(
      filterGuests(guests, {
        group: 'Family'
      })
    ).toEqual([
      guests[0],
      guests[2]
    ]);
  });

  test('combines group and RSVP filters', () => {
    expect(
      filterGuests(guests, {
        group: 'Family',
        status: 'Declined'
      })
    ).toEqual([guests[2]]);
  });

  test('returns an empty result when nothing matches', () => {
    expect(
      filterGuests(guests, {
        search: 'Unknown Guest'
      })
    ).toEqual([]);
  });
});

describe('guest updates', () => {
  test('updates an existing guest', () => {
    const result = saveGuest(
      'event-1',
      {
        ...guests[0],
        name: 'Updated Demo Guest'
      },
      'guest-1'
    );

    expect(result.success).toBe(true);

    expect(
      result.event.guests[0].name
    ).toBe('Updated Demo Guest');

    expect(
      result.event.guests
    ).toHaveLength(3);
  });

  test('preserves other event information', () => {
    const result = saveGuest(
      'event-1',
      guests[0],
      'guest-1'
    );

    expect(result.event.event.title).toBe(
      'Demo Celebration'
    );

    expect(result.event.status).toBe('DRAFT');
  });

  test('rejects an unknown guest identifier', () => {
    const result = saveGuest(
      'event-1',
      guests[0],
      'unknown'
    );

    expect(result.success).toBe(false);
    expect(saveEventRecord).not.toHaveBeenCalled();
  });

  test('removes only the selected guest', () => {
    const result = removeGuest(
      'event-1',
      'guest-2'
    );

    expect(result.success).toBe(true);

    expect(result.event.guests).toEqual([
      guests[0],
      guests[2]
    ]);
  });

  test('rejects an unknown event', () => {
    getEventById.mockReturnValue({
      success: true,
      found: false,
      event: null
    });

    const result = removeGuest(
      'unknown-event',
      'guest-1'
    );

    expect(result.success).toBe(false);
    expect(saveEventRecord).not.toHaveBeenCalled();
  });

  test('propagates storage failures', () => {
    saveEventRecord.mockReturnValue({
      success: false,
      error: 'Unable to save.'
    });

    expect(
      saveGuest(
        'event-1',
        guests[0],
        'guest-1'
      )
    ).toEqual({
      success: false,
      error: 'Unable to save.'
    });
  });
});