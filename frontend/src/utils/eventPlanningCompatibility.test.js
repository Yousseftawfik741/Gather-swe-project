import {
  validateEventDetails,
  validateEventBudget,
  validateEventGuests
} from './eventBuilderValidation';

import {
  EVENT_STATUSES,
  getEventById,
  loadEventCollection,
  saveEventRecord
} from './eventCollectionStorage';

import {
  createEmptyEventDraft,
  hasEventDraftContent
} from './eventDraftStorage';

const validEventDetails = {
  title: 'Test Celebration',
  type: 'BIRTHDAY',
  occasion: 'birthday',
  startDate: '2027-06-15T10:00:00Z',
  endDate: '2027-06-15T18:00:00Z',
  city: 'Cairo',
  timeZone: 'Africa/Cairo',
  guestCount: '',
  plannedBudget: ''
};

function createDraftRecord(id, eventFields = {}) {
  const draft = createEmptyEventDraft();

  return {
    ...draft,
    id,
    status: EVENT_STATUSES.DRAFT,
    createdAt: '2026-12-17T10:00:00Z',
    updatedAt: '2026-12-17T10:00:00Z',
    event: {
      ...draft.event,
      ...eventFields
    }
  };
}

describe('Backend guest count compatibility', () => {
  test.each([
    '',
    '0',
    '1',
    '2147483646',
    '2147483647'
  ])('accepts guest count "%s"', (guestCount) => {
    const event = {
      ...validEventDetails,
      guestCount
    };

    expect(
      validateEventDetails(event).guestCount
    ).toBeUndefined();

    expect(
      validateEventGuests(guestCount, []).guestCount
    ).toBeUndefined();
  });

  test.each([
    [
      '-1',
      'Please enter a valid whole number of guests.'
    ],
    [
      '0.5',
      'Please enter a valid whole number of guests.'
    ],
    [
      '2147483648',
      'Guest count cannot exceed 2,147,483,647.'
    ],
    [
      'Infinity',
      'Please enter a valid whole number of guests.'
    ],
    [
      'invalid',
      'Please enter a valid whole number of guests.'
    ]
  ])('rejects guest count "%s"', (guestCount, message) => {
    const event = {
      ...validEventDetails,
      guestCount
    };

    expect(
      validateEventDetails(event).guestCount
    ).toBe(message);

    expect(
      validateEventGuests(guestCount, []).guestCount
    ).toBe(message);
  });
});

describe('Backend budget compatibility', () => {
  test.each([
    '',
    '0',
    '0.01',
    '1.2',
    '1.23',
    '9999999999.98',
    '9999999999.99'
  ])('accepts planned budget "%s"', (plannedBudget) => {
    const event = {
      ...validEventDetails,
      plannedBudget
    };

    expect(
      validateEventDetails(event).plannedBudget
    ).toBeUndefined();

    expect(
      validateEventBudget(plannedBudget, []).plannedBudget
    ).toBeUndefined();
  });

  test.each([
    [
      '-0.01',
      'Please enter a valid non-negative budget.'
    ],
    [
      '0.001',
      'Budget must have at most two decimal places.'
    ],
    [
      '1.234',
      'Budget must have at most two decimal places.'
    ],
    [
      '10000000000',
      'Budget cannot exceed 9,999,999,999.99.'
    ],
    [
      'Infinity',
      'Please enter a valid non-negative budget.'
    ],
    [
      'invalid',
      'Please enter a valid non-negative budget.'
    ]
  ])('rejects planned budget "%s"', (
    plannedBudget,
    message
  ) => {
    const event = {
      ...validEventDetails,
      plannedBudget
    };

    expect(
      validateEventDetails(event).plannedBudget
    ).toBe(message);

    expect(
      validateEventBudget(plannedBudget, []).plannedBudget
    ).toBe(message);
  });

  test('validates guest count and planned budget together', () => {
    const errors = validateEventDetails({
      ...validEventDetails,
      guestCount: '2147483648',
      plannedBudget: '10000000000'
    });

    expect(errors.guestCount).toBe(
      'Guest count cannot exceed 2,147,483,647.'
    );

    expect(errors.plannedBudget).toBe(
      'Budget cannot exceed 9,999,999,999.99.'
    );
  });
});

describe('Existing draft clearing regression', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  test('allows an existing saved draft to become empty', () => {
    const record = createDraftRecord('draft-1', {
      title: 'Previous Event',
      description: 'Previous event information',
      type: 'BIRTHDAY',
      occasion: 'birthday',
      city: 'Cairo',
      guestCount: '100',
      plannedBudget: '5000'
    });

    const firstSave = saveEventRecord(record);

    expect(firstSave.success).toBe(true);
    expect(
      hasEventDraftContent(firstSave.event)
    ).toBe(true);

    const clearedRecord = {
      ...firstSave.event,
      ...createEmptyEventDraft(),
      id: record.id,
      status: EVENT_STATUSES.DRAFT,
      createdAt: record.createdAt
    };

    const result = saveEventRecord(clearedRecord);

    expect(result.success).toBe(true);
    expect(result.event.id).toBe('draft-1');
    expect(result.event.status).toBe(
      EVENT_STATUSES.DRAFT
    );

    expect(
      hasEventDraftContent(result.event)
    ).toBe(false);
  });

  test('does not restore previously cleared information', () => {
    const record = createDraftRecord('draft-1', {
      title: 'Old Event Name',
      description: 'Old Description',
      type: 'WEDDING',
      city: 'Giza',
      guestCount: '50',
      plannedBudget: '2000'
    });

    const firstSave = saveEventRecord(record);

    expect(firstSave.success).toBe(true);

    const clearedRecord = {
      ...firstSave.event,
      ...createEmptyEventDraft(),
      id: record.id,
      status: EVENT_STATUSES.DRAFT,
      createdAt: record.createdAt
    };

    expect(
      saveEventRecord(clearedRecord).success
    ).toBe(true);

    const restored = getEventById('draft-1');

    expect(restored.success).toBe(true);
    expect(restored.found).toBe(true);

    expect(restored.event.event.title).toBe('');
    expect(restored.event.event.description).toBe('');
    expect(restored.event.event.type).toBe('');
    expect(restored.event.event.city).toBe('');
    expect(restored.event.event.guestCount).toBe('');
    expect(restored.event.event.plannedBudget).toBe('');

    expect(
      hasEventDraftContent(restored.event)
    ).toBe(false);
  });

  test('preserves the original identifier without creating duplicate drafts', () => {
    const record = createDraftRecord('draft-1', {
      title: 'Existing Draft'
    });

    const firstSave = saveEventRecord(record);

    expect(firstSave.success).toBe(true);

    const clearedRecord = {
      ...firstSave.event,
      ...createEmptyEventDraft(),
      id: record.id,
      status: EVENT_STATUSES.DRAFT,
      createdAt: record.createdAt
    };

    expect(
      saveEventRecord(clearedRecord).success
    ).toBe(true);

    const collection = loadEventCollection();

    expect(collection.success).toBe(true);
    expect(collection.events).toHaveLength(1);
    expect(collection.events[0].id).toBe('draft-1');

    expect(
      hasEventDraftContent(collection.events[0])
    ).toBe(false);
  });

  test('does not modify other events when clearing a saved draft', () => {
    const firstRecord = createDraftRecord('draft-1', {
      title: 'Draft to Clear',
      city: 'Cairo'
    });

    const secondRecord = createDraftRecord('draft-2', {
      title: 'Draft to Preserve',
      city: 'Alexandria'
    });

    const firstSave = saveEventRecord(firstRecord);
    const secondSave = saveEventRecord(secondRecord);

    expect(firstSave.success).toBe(true);
    expect(secondSave.success).toBe(true);

    const clearedRecord = {
      ...firstSave.event,
      ...createEmptyEventDraft(),
      id: firstRecord.id,
      status: EVENT_STATUSES.DRAFT,
      createdAt: firstRecord.createdAt
    };

    expect(
      saveEventRecord(clearedRecord).success
    ).toBe(true);

    const collection = loadEventCollection();

    expect(collection.success).toBe(true);
    expect(collection.events).toHaveLength(2);

    const preserved = getEventById('draft-2');

    expect(preserved.found).toBe(true);
    expect(preserved.event.event.title).toBe(
      'Draft to Preserve'
    );

    expect(preserved.event.event.city).toBe(
      'Alexandria'
    );
  });

  test('still prevents saving a completely new empty draft', () => {
    const record = createDraftRecord('empty-draft');

    const result = saveEventRecord(record);

    expect(result.success).toBe(false);
    expect(result.error).toBe(
      'Enter some event information before saving.'
    );

    const collection = loadEventCollection();

    expect(collection.success).toBe(true);
    expect(collection.events).toHaveLength(0);
  });
});