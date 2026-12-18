import {
  createEmptyEventDraft,
  normalizeEventFields,
  loadEventDraft,
  saveEventDraft
} from './eventDraftStorage';

const STORAGE_KEY = 'gather.event-builder.draft.v1';

beforeEach(() => {
  window.localStorage.clear();
});

describe('Legacy event type compatibility', () => {
  test('converts CORPORATE to BUSINESS', () => {
    const event = normalizeEventFields({
      type: 'CORPORATE'
    });

    expect(event.type).toBe('BUSINESS');
  });

  test('preserves existing event information during migration', () => {
    const event = normalizeEventFields({
      title: 'Annual Company Meeting',
      type: 'CORPORATE',
      city: 'Cairo',
      guestCount: '150',
      plannedBudget: '50000'
    });

    expect(event).toMatchObject({
      title: 'Annual Company Meeting',
      type: 'BUSINESS',
      city: 'Cairo',
      guestCount: '150',
      plannedBudget: '50000'
    });
  });

  test.each([
    'WEDDING',
    'BIRTHDAY',
    'ENGAGEMENT',
    'BUSINESS',
    'CONFERENCE',
    'GRADUATION',
    'OTHER'
  ])('preserves the supported event type %s', (type) => {
    expect(normalizeEventFields({ type }).type).toBe(type);
  });

  test('preserves an empty event type', () => {
    expect(normalizeEventFields({ type: '' }).type).toBe('');
  });

  test('restores a legacy corporate draft as a business event', () => {
    const draft = createEmptyEventDraft();

    draft.event.title = 'Company Celebration';
    draft.event.type = 'CORPORATE';
    draft.venue.venueId = 'venue-001';
    draft.currentStep = 2;
    draft.highestStep = 3;

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        data: draft
      })
    );

    const result = loadEventDraft();

    expect(result.success).toBe(true);
    expect(result.found).toBe(true);
    expect(result.draft.event.type).toBe('BUSINESS');
    expect(result.draft.event.title).toBe('Company Celebration');
    expect(result.draft.venue.venueId).toBe('venue-001');
    expect(result.draft.currentStep).toBe(2);
    expect(result.draft.highestStep).toBe(3);
  });

  test('saves legacy corporate events using the BUSINESS type', () => {
    const draft = createEmptyEventDraft();

    draft.event.title = 'Business Meeting';
    draft.event.type = 'CORPORATE';

    const result = saveEventDraft(draft);

    expect(result.success).toBe(true);
    expect(result.draft.event.type).toBe('BUSINESS');

    const stored = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY)
    );

    expect(stored.data.event.type).toBe('BUSINESS');
    expect(stored.data.event.title).toBe('Business Meeting');
  });
});