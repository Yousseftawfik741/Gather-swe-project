import {
  createEmptyEventDraft,
  loadEventDraft,
  hasEventDraftContent,
  normalizeEventFields,
  normalizeVenueFields
} from './eventDraftStorage';

import {
  getPlanningOptionsFields
} from './eventPlanningOptions';

import {
  createEmptySeatingPlan,
  normalizeSeatingPlan
} from './seatingManagement';

const STORAGE_KEY = 'gather.events.collection.v1';
const STORAGE_VERSION = 1;
const LEGACY_EVENT_ID = 'legacy-event-draft';

export const EVENT_STATUSES = Object.freeze({
  DRAFT: 'DRAFT',
  PLANNED: 'PLANNED',
  COMPLETED: 'COMPLETED'
});

const validStatuses = new Set(
  Object.values(EVENT_STATUSES)
);

function isObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function isValidDate(value) {
  return (
    typeof value === 'string' &&
    !Number.isNaN(new Date(value).getTime())
  );
}

function normalizeStep(value) {
  if (!Number.isInteger(value)) {
    return 0;
  }

  return Math.min(Math.max(value, 0), 5);
}

function normalizeServices(services) {
  if (!Array.isArray(services)) {
    return [];
  }

  return [
    ...new Set(
      services.filter(
        (service) =>
          typeof service === 'string' &&
          service.trim().length > 0
      )
    )
  ];
}

function normalizeExpenses(expenses) {
  if (!Array.isArray(expenses)) {
    return [];
  }

  return expenses.filter(
    (expense) =>
      isObject(expense) &&
      typeof expense.id === 'string' &&
      typeof expense.category === 'string' &&
      typeof expense.description === 'string' &&
      expense.amount !== '' &&
      Number.isFinite(Number(expense.amount)) &&
      Number(expense.amount) > 0
  );
}

function normalizeGuests(guests) {
  if (!Array.isArray(guests)) {
    return [];
  }

  const validGuestStatuses = new Set([
    'Pending',
    'Confirmed',
    'Declined'
  ]);

  return guests.filter(
    (guest) =>
      isObject(guest) &&
      typeof guest.id === 'string' &&
      typeof guest.name === 'string' &&
      guest.name.trim().length > 0 &&
      typeof guest.email === 'string' &&
      typeof guest.group === 'string' &&
      validGuestStatuses.has(guest.status)
  );
}

function normalizeEventRecord(record) {
  if (
    !isObject(record) ||
    typeof record.id !== 'string' ||
    !record.id.trim() ||
    !isObject(record.event)
  ) {
    return null;
  }

  const currentStep = normalizeStep(record.currentStep);

  const highestStep = Math.max(
    currentStep,
    normalizeStep(record.highestStep)
  );

  const createdAt = isValidDate(record.createdAt)
    ? record.createdAt
    : null;

  const updatedAt = isValidDate(record.updatedAt)
    ? record.updatedAt
    : createdAt;

  const event = normalizeEventFields(record.event);
  const venue = normalizeVenueFields(record.venue);
  const selectedServices = normalizeServices(
    record.selectedServices
  );

  const guests = normalizeGuests(record.guests);

  return {
    id: record.id,

    status: validStatuses.has(record.status)
      ? record.status
      : EVENT_STATUSES.DRAFT,

    event,
    venue,
    selectedServices,

    expenses: normalizeExpenses(record.expenses),
    guests,

    ...getPlanningOptionsFields({
      ...record,
      event,
      venue,
      selectedServices
    }),

    seatingPlan: normalizeSeatingPlan(
      record.seatingPlan,
      guests
    ),

    currentStep,
    highestStep,
    createdAt,
    updatedAt,

    savedAt: isValidDate(record.savedAt)
      ? record.savedAt
      : updatedAt
  };
}

function normalizeCollection(records) {
  if (!Array.isArray(records)) {
    return [];
  }

  const uniqueRecords = new Map();

  records.forEach((record) => {
    const normalized = normalizeEventRecord(record);

    if (
      normalized &&
      !uniqueRecords.has(normalized.id)
    ) {
      uniqueRecords.set(
        normalized.id,
        normalized
      );
    }
  });

  return Array.from(uniqueRecords.values());
}

function includeLegacyDraft(records) {
  const alreadyIncluded = records.some(
    (record) => record.id === LEGACY_EVENT_ID
  );

  if (alreadyIncluded) {
    return {
      success: true,
      events: records
    };
  }

  const result = loadEventDraft();

  if (!result.success) {
    return {
      success: true,
      events: records,
      warning: result.error
    };
  }

  if (
    !result.found ||
    !hasEventDraftContent(result.draft)
  ) {
    return {
      success: true,
      events: records
    };
  }

  const legacyRecord = normalizeEventRecord({
    ...result.draft,
    id: LEGACY_EVENT_ID,
    status: EVENT_STATUSES.DRAFT,
    createdAt: result.draft.savedAt,
    updatedAt: result.draft.savedAt
  });

  return {
    success: true,
    events: legacyRecord
      ? [...records, legacyRecord]
      : records
  };
}

export function createEventRecord() {
  const timestamp = new Date().toISOString();

  return {
    ...createEmptyEventDraft(),
    id: window.crypto.randomUUID(),
    status: EVENT_STATUSES.DRAFT,
    seatingPlan: createEmptySeatingPlan(),
    createdAt: timestamp,
    updatedAt: timestamp
  };
}

export function loadEventCollection() {
  try {
    const storedCollection =
      window.localStorage.getItem(STORAGE_KEY);

    if (!storedCollection) {
      return includeLegacyDraft([]);
    }

    const parsedCollection = JSON.parse(
      storedCollection
    );

    if (
      !isObject(parsedCollection) ||
      parsedCollection.version !== STORAGE_VERSION ||
      !Array.isArray(parsedCollection.events)
    ) {
      return {
        success: false,
        events: [],
        error: 'Your saved events could not be restored.'
      };
    }

    const events = normalizeCollection(
      parsedCollection.events
    );

    if (events.length !== parsedCollection.events.length) {
      return {
        success: false,
        events,
        error: 'Some saved events contain invalid or duplicate information.'
      };
    }

    return includeLegacyDraft(events);
  } catch {
    return {
      success: false,
      events: [],
      error: 'Unable to access your saved events.'
    };
  }
}

export function getEventById(eventId) {
  if (
    typeof eventId !== 'string' ||
    !eventId.trim()
  ) {
    return {
      success: false,
      event: null,
      error: 'Invalid event identifier.'
    };
  }

  const result = loadEventCollection();

  if (!result.success) {
    return {
      success: false,
      event: null,
      error: result.error
    };
  }

  const event = result.events.find(
    (record) => record.id === eventId
  );

  return {
    success: true,
    found: Boolean(event),
    event: event || null
  };
}

export function saveEventRecord(record) {
  try {
    if (
      !isObject(record) ||
      typeof record.id !== 'string' ||
      !record.id.trim() ||
      !isObject(record.event) ||
      !validStatuses.has(record.status)
    ) {
      return {
        success: false,
        error: 'Invalid event information.'
      };
    }

    const result = loadEventCollection();

    if (!result.success) {
      return {
        success: false,
        error: result.error
      };
    }

    const existingRecord = result.events.find(
      (event) => event.id === record.id
    );

    const timestamp = new Date().toISOString();

    const normalizedRecord = normalizeEventRecord({
      ...record,

      seatingPlan:
        record.seatingPlan ??
        existingRecord?.seatingPlan ??
        createEmptySeatingPlan(),

      createdAt:
        existingRecord?.createdAt ||
        (
          isValidDate(record.createdAt)
            ? record.createdAt
            : timestamp
        ),

      updatedAt: timestamp,
      savedAt: timestamp
    });

    if (!normalizedRecord) {
      return {
        success: false,
        error: 'Invalid event information.'
      };
    }

    const isExistingDraft =
      existingRecord?.status === EVENT_STATUSES.DRAFT &&
      normalizedRecord.status === EVENT_STATUSES.DRAFT;

    if (
      !hasEventDraftContent(normalizedRecord) &&
      !isExistingDraft
    ) {
      return {
        success: false,
        error: 'Enter some event information before saving.'
      };
    }

    const updatedEvents = existingRecord
      ? result.events.map((event) =>
          event.id === normalizedRecord.id
            ? normalizedRecord
            : event
        )
      : [...result.events, normalizedRecord];

    const storageData = {
      version: STORAGE_VERSION,
      events: updatedEvents
    };

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(storageData)
    );

    return {
      success: true,
      event: normalizedRecord,
      events: updatedEvents,
      savedAt: timestamp
    };
  } catch {
    return {
      success: false,
      error: 'Your event could not be saved.'
    };
  }
}

export function updateEventStatus(eventId, status) {
  if (!validStatuses.has(status)) {
    return {
      success: false,
      error: 'Invalid event status.'
    };
  }

  const result = getEventById(eventId);

  if (!result.success) {
    return {
      success: false,
      error: result.error
    };
  }

  if (!result.found) {
    return {
      success: false,
      error: 'The requested event could not be found.'
    };
  }

  return saveEventRecord({
    ...result.event,
    status
  });
}