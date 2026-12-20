import {
  createEmptyEventDraft
} from './eventDraftStorage';

import {
  EVENT_STATUSES,
  getEventById,
  loadEventCollection,
  saveEventRecord,
  updateEventStatus
} from './eventCollectionStorage';

import {
  createEmptySeatingPlan,
  saveSeatingTable,
  assignGuestToTable
} from './seatingManagement';

function createGuests() {
  return [
    {
      id: 'guest-1',
      name: 'Guest One',
      email: '',
      group: 'Family',
      status: 'Confirmed'
    },
    {
      id: 'guest-2',
      name: 'Guest Two',
      email: '',
      group: 'Friends',
      status: 'Pending'
    }
  ];
}

function createRecord(id = 'event-1') {
  const draft = createEmptyEventDraft();

  return {
    ...draft,
    id,
    status: EVENT_STATUSES.DRAFT,
    event: {
      ...draft.event,
      title: 'Sample Celebration'
    },
    guests: createGuests(),
    seatingPlan: createEmptySeatingPlan()
  };
}

function createRecordWithSeating(id = 'event-1') {
  const record = createRecord(id);

  const table = saveSeatingTable(
    record.seatingPlan,
    {
      name: 'Family Table',
      capacity: 4
    }
  );

  const assignment = assignGuestToTable(
    table.plan,
    record.guests,
    'guest-1',
    'table-1'
  );

  return {
    ...record,
    seatingPlan: assignment.plan
  };
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
});

describe('Event seating persistence', () => {
  test('saves and restores an empty seating plan', () => {
    const result = saveEventRecord(
      createRecord()
    );

    expect(result.success).toBe(true);

    expect(
      getEventById('event-1').event.seatingPlan
    ).toEqual({
      tables: []
    });
  });

  test('saves seating tables in the event record', () => {
    const record = createRecordWithSeating();

    const result = saveEventRecord(record);

    expect(result.success).toBe(true);

    expect(
      getEventById(record.id).event.seatingPlan
    ).toEqual(record.seatingPlan);
  });

  test('preserves seating assignments after reading storage again', () => {
    saveEventRecord(
      createRecordWithSeating()
    );

    const collection = loadEventCollection();

    expect(collection.success).toBe(true);

    expect(
      collection.events[0].seatingPlan.tables[0].guestIds
    ).toEqual(['guest-1']);
  });

  test('keeps seating plans separate for individual events', () => {
    saveEventRecord(
      createRecordWithSeating('event-1')
    );

    saveEventRecord(
      createRecord('event-2')
    );

    expect(
      getEventById('event-1').event.seatingPlan.tables
    ).toHaveLength(1);

    expect(
      getEventById('event-2').event.seatingPlan.tables
    ).toHaveLength(0);
  });

  test('supports older records without seating information', () => {
    const record = createRecord();

    delete record.seatingPlan;

    localStorage.setItem(
      'gather.events.collection.v1',
      JSON.stringify({
        version: 1,
        events: [record]
      })
    );

    const result = getEventById(record.id);

    expect(result.success).toBe(true);

    expect(result.event.seatingPlan).toEqual({
      tables: []
    });
  });

  test('preserves seating when event updates omit seating information', () => {
    const record = createRecordWithSeating();

    saveEventRecord(record);

    const updatedRecord = {
      ...getEventById(record.id).event,
      event: {
        ...record.event,
        title: 'Updated Celebration'
      }
    };

    delete updatedRecord.seatingPlan;

    const result = saveEventRecord(updatedRecord);

    expect(result.success).toBe(true);

    expect(result.event.event.title).toBe(
      'Updated Celebration'
    );

    expect(result.event.seatingPlan).toEqual(
      record.seatingPlan
    );
  });

  test('preserves seating while updating the planned budget', () => {
    const record = createRecordWithSeating();

    saveEventRecord(record);

    const current = getEventById(record.id).event;

    const result = saveEventRecord({
      ...current,
      event: {
        ...current.event,
        plannedBudget: '25000'
      }
    });

    expect(result.success).toBe(true);

    expect(result.event.event.plannedBudget).toBe(
      '25000'
    );

    expect(result.event.seatingPlan).toEqual(
      record.seatingPlan
    );
  });

  test('preserves seating while changing event status', () => {
    const record = createRecordWithSeating();

    saveEventRecord(record);

    const result = updateEventStatus(
      record.id,
      EVENT_STATUSES.PLANNED
    );

    expect(result.success).toBe(true);

    expect(result.event.status).toBe(
      EVENT_STATUSES.PLANNED
    );

    expect(result.event.seatingPlan).toEqual(
      record.seatingPlan
    );
  });

  test('removes assignments when a guest is deleted', () => {
    const record = createRecordWithSeating();

    saveEventRecord(record);

    const current = getEventById(record.id).event;

    const result = saveEventRecord({
      ...current,
      guests: current.guests.filter(
        (guest) => guest.id !== 'guest-1'
      )
    });

    expect(result.success).toBe(true);

    expect(
      result.event.seatingPlan.tables[0].guestIds
    ).toEqual([]);

    expect(result.event.guests).toHaveLength(1);
  });

  test('removes assignments when a guest declines', () => {
    const record = createRecordWithSeating();

    saveEventRecord(record);

    const current = getEventById(record.id).event;

    const result = saveEventRecord({
      ...current,
      guests: current.guests.map((guest) =>
        guest.id === 'guest-1'
          ? {
              ...guest,
              status: 'Declined'
            }
          : guest
      )
    });

    expect(result.success).toBe(true);

    expect(
      result.event.seatingPlan.tables[0].guestIds
    ).toEqual([]);

    expect(result.event.guests).toHaveLength(2);
  });

  test('preserves guests and expenses while saving seating', () => {
    const record = createRecordWithSeating();

    const expenses = [
      {
        id: 'expense-1',
        category: 'Venue',
        description: 'Venue deposit',
        amount: '1000'
      }
    ];

    const result = saveEventRecord({
      ...record,
      expenses
    });

    expect(result.success).toBe(true);

    expect(result.event.guests).toEqual(
      record.guests
    );

    expect(result.event.expenses).toEqual(expenses);

    expect(result.event.seatingPlan).toEqual(
      record.seatingPlan
    );
  });

  test('allows intentionally clearing a seating plan', () => {
    const record = createRecordWithSeating();

    saveEventRecord(record);

    const current = getEventById(record.id).event;

    const result = saveEventRecord({
      ...current,
      seatingPlan: createEmptySeatingPlan()
    });

    expect(result.success).toBe(true);

    expect(result.event.seatingPlan).toEqual({
      tables: []
    });

    expect(result.event.guests).toHaveLength(2);
  });

  test('preserves existing seating when storage saving fails', () => {
    const record = createRecordWithSeating();

    saveEventRecord(record);

    const current = getEventById(record.id).event;

    const storageSpy = jest.spyOn(
      Storage.prototype,
      'setItem'
    ).mockImplementation(() => {
      throw new Error('Storage unavailable');
    });

    const result = saveEventRecord({
      ...current,
      seatingPlan: createEmptySeatingPlan()
    });

    expect(result.success).toBe(false);

    storageSpy.mockRestore();

    expect(
      getEventById(record.id).event.seatingPlan
    ).toEqual(record.seatingPlan);
  });
});