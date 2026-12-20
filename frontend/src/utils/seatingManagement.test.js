import {
  createEmptySeatingPlan,
  getEligibleSeatingGuests,
  normalizeSeatingPlan,
  validateSeatingTable,
  saveSeatingTable,
  removeSeatingTable,
  assignGuestToTable,
  unassignGuestFromTable,
  getGuestSeatingTable,
  getUnassignedSeatingGuests,
  getSeatingSummary
} from './seatingManagement';

function createGuests() {
  return [
    {
      id: 'guest-1',
      name: 'Guest One',
      status: 'Confirmed'
    },
    {
      id: 'guest-2',
      name: 'Guest Two',
      status: 'Pending'
    },
    {
      id: 'guest-3',
      name: 'Guest Three',
      status: 'Confirmed'
    },
    {
      id: 'guest-4',
      name: 'Guest Four',
      status: 'Declined'
    }
  ];
}

function createPlan() {
  return {
    tables: [
      {
        id: 'table-1',
        name: 'Family Table',
        capacity: 2,
        guestIds: ['guest-1']
      },
      {
        id: 'table-2',
        name: 'Friends Table',
        capacity: 1,
        guestIds: ['guest-2']
      }
    ]
  };
}

describe('Seating plan normalization', () => {
  test('creates an empty seating plan', () => {
    expect(createEmptySeatingPlan()).toEqual({
      tables: []
    });
  });

  test.each([
    null,
    undefined,
    '',
    {},
    [],
    { tables: null }
  ])('normalizes invalid plans: %p', (value) => {
    expect(normalizeSeatingPlan(value)).toEqual({
      tables: []
    });
  });

  test('preserves valid seating tables', () => {
    const plan = createPlan();

    expect(
      normalizeSeatingPlan(plan)
    ).toEqual(plan);
  });

  test('normalizes names and numeric capacities', () => {
    const result = normalizeSeatingPlan({
      tables: [
        {
          id: ' table-1 ',
          name: ' Family ',
          capacity: '8',
          guestIds: []
        }
      ]
    });

    expect(result.tables[0]).toEqual({
      id: 'table-1',
      name: 'Family',
      capacity: 8,
      guestIds: []
    });
  });

  test('ignores invalid tables', () => {
    const result = normalizeSeatingPlan({
      tables: [
        null,
        {},
        {
          id: 'invalid',
          name: '',
          capacity: 5
        },
        {
          id: 'invalid-capacity',
          name: 'Table',
          capacity: 0
        },
        ...createPlan().tables
      ]
    });

    expect(result.tables).toHaveLength(2);
  });

  test('removes duplicate table identifiers', () => {
    const plan = createPlan();

    plan.tables.push({
      ...plan.tables[0]
    });

    expect(
      normalizeSeatingPlan(plan).tables
    ).toHaveLength(2);
  });

  test('prevents assignments beyond table capacity', () => {
    const plan = {
      tables: [
        {
          id: 'table-1',
          name: 'Table One',
          capacity: 1,
          guestIds: [
            'guest-1',
            'guest-2'
          ]
        }
      ]
    };

    expect(
      normalizeSeatingPlan(plan).tables[0].guestIds
    ).toEqual(['guest-1']);
  });

  test('removes duplicate guest assignments', () => {
    const plan = createPlan();

    plan.tables[1].guestIds = ['guest-1'];

    const result = normalizeSeatingPlan(plan);

    expect(result.tables[0].guestIds).toEqual([
      'guest-1'
    ]);

    expect(result.tables[1].guestIds).toEqual([]);
  });

  test('removes assignments for unavailable guests', () => {
    const plan = createPlan();

    plan.tables[0].guestIds = [
      'guest-1',
      'missing-guest'
    ];

    expect(
      normalizeSeatingPlan(
        plan,
        createGuests()
      ).tables[0].guestIds
    ).toEqual(['guest-1']);
  });

  test('removes assignments for declined guests', () => {
    const plan = createPlan();

    plan.tables[0].guestIds = ['guest-4'];

    expect(
      normalizeSeatingPlan(
        plan,
        createGuests()
      ).tables[0].guestIds
    ).toEqual([]);
  });

  test('does not mutate the original plan', () => {
    const plan = createPlan();

    const original = JSON.parse(
      JSON.stringify(plan)
    );

    normalizeSeatingPlan(plan, createGuests());

    expect(plan).toEqual(original);
  });
});

describe('Eligible seating guests', () => {
  test('includes confirmed and pending guests', () => {
    expect(
      getEligibleSeatingGuests(createGuests())
        .map((guest) => guest.id)
    ).toEqual([
      'guest-1',
      'guest-2',
      'guest-3'
    ]);
  });

  test('excludes declined guests case insensitively', () => {
    expect(
      getEligibleSeatingGuests([
        {
          id: 'guest-1',
          status: 'DECLINED'
        }
      ])
    ).toEqual([]);
  });

  test('ignores invalid guest records', () => {
    expect(
      getEligibleSeatingGuests([
        null,
        {},
        ...createGuests()
      ])
    ).toHaveLength(3);
  });

  test('ignores duplicate guest identifiers', () => {
    const guests = createGuests();

    expect(
      getEligibleSeatingGuests([
        ...guests,
        guests[0]
      ])
    ).toHaveLength(3);
  });
});

describe('Seating table validation', () => {
  test('accepts valid table information', () => {
    expect(
      validateSeatingTable(createPlan(), {
        name: 'VIP Table',
        capacity: 10
      }).valid
    ).toBe(true);
  });

  test('requires a table name', () => {
    const result = validateSeatingTable(
      createPlan(),
      {
        name: ' ',
        capacity: 5
      }
    );

    expect(result.valid).toBe(false);
    expect(result.errors.name).toBeDefined();
  });

  test('rejects excessively long table names', () => {
    const result = validateSeatingTable(
      createPlan(),
      {
        name: 'A'.repeat(81),
        capacity: 5
      }
    );

    expect(result.valid).toBe(false);
    expect(result.errors.name).toBeDefined();
  });

  test.each([
    0,
    -1,
    101,
    1.5,
    '',
    'invalid',
    null,
    Infinity
  ])('rejects invalid capacity: %p', (capacity) => {
    const result = validateSeatingTable(
      createPlan(),
      {
        name: 'VIP Table',
        capacity
      }
    );

    expect(result.valid).toBe(false);
    expect(result.errors.capacity).toBeDefined();
  });

  test.each([1, 100, '8'])(
    'accepts valid capacity: %p',
    (capacity) => {
      expect(
        validateSeatingTable(createPlan(), {
          name: 'VIP Table',
          capacity
        }).valid
      ).toBe(true);
    }
  );

  test('prevents duplicate table names', () => {
    const result = validateSeatingTable(
      createPlan(),
      {
        name: 'family table',
        capacity: 5
      }
    );

    expect(result.valid).toBe(false);
    expect(result.errors.name).toBeDefined();
  });

  test('allows preserving the current table name', () => {
    expect(
      validateSeatingTable(
        createPlan(),
        {
          name: 'Family Table',
          capacity: 5
        },
        'table-1'
      ).valid
    ).toBe(true);
  });

  test('prevents reducing capacity below assigned guests', () => {
    const plan = createPlan();

    plan.tables[0].guestIds = [
      'guest-1',
      'guest-3'
    ];

    const result = validateSeatingTable(
      plan,
      {
        name: 'Family Table',
        capacity: 1
      },
      'table-1'
    );

    expect(result.valid).toBe(false);
    expect(result.errors.capacity).toBeDefined();
  });
});

describe('Seating table management', () => {
  test('creates a new seating table', () => {
    const result = saveSeatingTable(
      createPlan(),
      {
        name: 'VIP Table',
        capacity: '8'
      }
    );

    expect(result.success).toBe(true);

    expect(result.plan.tables[2]).toEqual({
      id: 'table-3',
      name: 'VIP Table',
      capacity: 8,
      guestIds: []
    });
  });

  test('creates a unique table identifier', () => {
    const plan = createPlan();

    const result = saveSeatingTable(
      plan,
      {
        name: 'New Table',
        capacity: 4
      }
    );

    const ids = result.plan.tables.map(
      (table) => table.id
    );

    expect(new Set(ids).size).toBe(ids.length);
  });

  test('updates tables without losing assigned guests', () => {
    const result = saveSeatingTable(
      createPlan(),
      {
        name: 'Family and Friends',
        capacity: 8
      },
      'table-1'
    );

    expect(result.success).toBe(true);

    expect(result.plan.tables[0]).toEqual({
      id: 'table-1',
      name: 'Family and Friends',
      capacity: 8,
      guestIds: ['guest-1']
    });
  });

  test('rejects unknown table updates', () => {
    expect(
      saveSeatingTable(
        createPlan(),
        {
          name: 'Unknown',
          capacity: 5
        },
        'missing-table'
      ).success
    ).toBe(false);
  });

  test('rejects invalid table creation', () => {
    const plan = createPlan();

    const result = saveSeatingTable(
      plan,
      {
        name: '',
        capacity: 0
      }
    );

    expect(result.success).toBe(false);
    expect(result.plan).toEqual(plan);
  });

  test('removes a selected table', () => {
    const result = removeSeatingTable(
      createPlan(),
      'table-1'
    );

    expect(result.success).toBe(true);
    expect(result.plan.tables).toHaveLength(1);
    expect(result.plan.tables[0].id).toBe('table-2');
  });

  test('releases guest assignments when a table is removed', () => {
    const result = removeSeatingTable(
      createPlan(),
      'table-1'
    );

    expect(
      getUnassignedSeatingGuests(
        result.plan,
        createGuests()
      ).map((guest) => guest.id)
    ).toContain('guest-1');
  });

  test('rejects removing an unknown table', () => {
    expect(
      removeSeatingTable(
        createPlan(),
        'missing-table'
      ).success
    ).toBe(false);
  });
});

describe('Guest seating assignments', () => {
  test('assigns an available guest to a table', () => {
    const result = assignGuestToTable(
      createPlan(),
      createGuests(),
      'guest-3',
      'table-1'
    );

    expect(result.success).toBe(true);

    expect(result.plan.tables[0].guestIds).toEqual([
      'guest-1',
      'guest-3'
    ]);
  });

  test('prevents duplicate guest assignments', () => {
    const result = assignGuestToTable(
      createPlan(),
      createGuests(),
      'guest-1',
      'table-1'
    );

    expect(result.success).toBe(true);

    expect(result.plan.tables[0].guestIds).toEqual([
      'guest-1'
    ]);
  });

  test('moves a guest between tables', () => {
    const result = assignGuestToTable(
      createPlan(),
      createGuests(),
      'guest-2',
      'table-1'
    );

    expect(result.success).toBe(true);

    expect(result.plan.tables[0].guestIds).toEqual([
      'guest-1',
      'guest-2'
    ]);

    expect(result.plan.tables[1].guestIds).toEqual([]);
  });

  test('prevents assigning guests to a full table', () => {
    const result = assignGuestToTable(
      createPlan(),
      createGuests(),
      'guest-3',
      'table-2'
    );

    expect(result.success).toBe(false);

    expect(result.error).toBe(
      'This table has no available seats.'
    );
  });

  test('preserves an existing assignment when a move fails', () => {
    const plan = createPlan();

    const result = assignGuestToTable(
      plan,
      createGuests(),
      'guest-1',
      'table-2'
    );

    expect(result.success).toBe(false);
    expect(result.plan).toEqual(plan);
  });

  test('rejects declined guests', () => {
    expect(
      assignGuestToTable(
        createPlan(),
        createGuests(),
        'guest-4',
        'table-1'
      ).success
    ).toBe(false);
  });

  test('rejects unknown guests', () => {
    expect(
      assignGuestToTable(
        createPlan(),
        createGuests(),
        'missing-guest',
        'table-1'
      ).success
    ).toBe(false);
  });

  test('rejects unknown tables', () => {
    expect(
      assignGuestToTable(
        createPlan(),
        createGuests(),
        'guest-3',
        'missing-table'
      ).success
    ).toBe(false);
  });

  test('unassigns a guest from their table', () => {
    const result = unassignGuestFromTable(
      createPlan(),
      'guest-1'
    );

    expect(result.success).toBe(true);

    expect(result.plan.tables[0].guestIds).toEqual([]);
  });

  test('rejects an empty guest identifier', () => {
    expect(
      unassignGuestFromTable(
        createPlan(),
        ''
      ).success
    ).toBe(false);
  });

  test('finds the current table for a guest', () => {
    expect(
      getGuestSeatingTable(
        createPlan(),
        'guest-1'
      ).id
    ).toBe('table-1');
  });

  test('returns null for unassigned guests', () => {
    expect(
      getGuestSeatingTable(
        createPlan(),
        'guest-3'
      )
    ).toBeNull();
  });

  test('returns only eligible unassigned guests', () => {
    expect(
      getUnassignedSeatingGuests(
        createPlan(),
        createGuests()
      ).map((guest) => guest.id)
    ).toEqual(['guest-3']);
  });

  test('does not mutate existing assignments', () => {
    const plan = createPlan();

    const original = JSON.parse(
      JSON.stringify(plan)
    );

    assignGuestToTable(
      plan,
      createGuests(),
      'guest-3',
      'table-1'
    );

    expect(plan).toEqual(original);
  });
});

describe('Seating statistics', () => {
  test('calculates table and guest statistics', () => {
    expect(
      getSeatingSummary(
        createPlan(),
        createGuests()
      )
    ).toEqual({
      tableCount: 2,
      eligibleGuests: 3,
      totalCapacity: 3,
      assignedGuests: 2,
      unassignedGuests: 1,
      availableSeats: 1,
      fullTables: 1
    });
  });

  test('calculates empty seating statistics', () => {
    expect(
      getSeatingSummary(
        createEmptySeatingPlan(),
        []
      )
    ).toEqual({
      tableCount: 0,
      eligibleGuests: 0,
      totalCapacity: 0,
      assignedGuests: 0,
      unassignedGuests: 0,
      availableSeats: 0,
      fullTables: 0
    });
  });

  test('updates statistics after assigning a guest', () => {
    const result = assignGuestToTable(
      createPlan(),
      createGuests(),
      'guest-3',
      'table-1'
    );

    expect(
      getSeatingSummary(
        result.plan,
        createGuests()
      )
    ).toMatchObject({
      assignedGuests: 3,
      unassignedGuests: 0,
      availableSeats: 0,
      fullTables: 2
    });
  });

  test('updates statistics after removing a table', () => {
    const result = removeSeatingTable(
      createPlan(),
      'table-1'
    );

    expect(
      getSeatingSummary(
        result.plan,
        createGuests()
      )
    ).toMatchObject({
      tableCount: 1,
      assignedGuests: 1,
      unassignedGuests: 2,
      totalCapacity: 1
    });
  });
});