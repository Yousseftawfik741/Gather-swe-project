import { getPlanningOptionsFields } from './eventPlanningOptions';

const STORAGE_KEY = 'gather.event-builder.draft.v1';
const STORAGE_VERSION = 1;

const initialEvent = {
  title: '',
  description: '',
  type: '',
  occasion: '',
  startDate: '',
  endDate: '',
  timeZone: 'Africa/Cairo',
  city: '',
  address: '',
  guestCount: '',
  plannedBudget: ''
};

const initialVenue = {
  venueId: '',
  externalVenueName: '',
  externalVenueAddress: '',
  externalVenueCity: ''
};

function isObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function normalizeStep(value) {
  if (!Number.isInteger(value)) {
    return 0;
  }

  return Math.min(Math.max(value, 0), 5);
}

function normalizeFields(defaults, values) {
  const normalized = { ...defaults };

  if (!isObject(values)) {
    return normalized;
  }

  Object.keys(defaults).forEach((field) => {
    if (typeof values[field] === 'string') {
      normalized[field] = values[field];
    }
  });

  return normalized;
}

export function normalizeEventFields(event) {
  const normalized = normalizeFields(initialEvent, event);

  if (normalized.type.trim().toUpperCase() === 'CORPORATE') {
    normalized.type = 'BUSINESS';
  }

  return normalized;
}

export function normalizeVenueFields(venue) {
  return normalizeFields(initialVenue, venue);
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

  const validStatuses = new Set([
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
      validStatuses.has(guest.status)
  );
}

export function createEmptyEventDraft() {
  return {
    event: { ...initialEvent },
    venue: { ...initialVenue },
    selectedServices: [],
    expenses: [],
    guests: [],
    currentStep: 0,
    highestStep: 0,
    savedAt: null
  };
}

function normalizeDraft(draft) {
  if (!isObject(draft)) {
    return createEmptyEventDraft();
  }

  const currentStep = normalizeStep(draft.currentStep);

  const highestStep = Math.max(
    currentStep,
    normalizeStep(draft.highestStep)
  );

  const event = normalizeEventFields(draft.event);
  const venue = normalizeVenueFields(draft.venue);
  const selectedServices = normalizeServices(draft.selectedServices);

  return {
    event,
    venue,
    selectedServices,

    expenses: normalizeExpenses(draft.expenses),
    guests: normalizeGuests(draft.guests),

    currentStep,
    highestStep,

    ...getPlanningOptionsFields({
      ...draft,
      event,
      venue,
      selectedServices
    }),

    savedAt:
      typeof draft.savedAt === 'string' &&
      !Number.isNaN(new Date(draft.savedAt).getTime())
        ? draft.savedAt
        : null
  };
}

export function loadEventDraft() {
  try {
    const storedDraft = window.localStorage.getItem(STORAGE_KEY);

    if (!storedDraft) {
      return {
        success: true,
        found: false,
        draft: createEmptyEventDraft()
      };
    }

    const parsedDraft = JSON.parse(storedDraft);

    if (
      !isObject(parsedDraft) ||
      parsedDraft.version !== STORAGE_VERSION ||
      !isObject(parsedDraft.data)
    ) {
      return {
        success: false,
        found: true,
        draft: createEmptyEventDraft(),
        error: 'The saved draft could not be restored.'
      };
    }

    return {
      success: true,
      found: true,
      draft: normalizeDraft(parsedDraft.data)
    };
  } catch {
    return {
      success: false,
      found: false,
      draft: createEmptyEventDraft(),
      error: 'Unable to access your saved event draft.'
    };
  }
}

export function saveEventDraft(draft) {
  try {
    if (!isObject(draft)) {
      return {
        success: false,
        error: 'Invalid event draft information.'
      };
    }

    const savedAt = new Date().toISOString();

    const normalizedDraft = normalizeDraft({
      ...draft,
      savedAt
    });

    const storageData = {
      version: STORAGE_VERSION,
      data: normalizedDraft
    };

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(storageData)
    );

    return {
      success: true,
      savedAt,
      draft: normalizedDraft
    };
  } catch {
    return {
      success: false,
      error: 'Your event draft could not be saved.'
    };
  }
}

export function hasEventDraftContent(draft) {
  if (!isObject(draft)) {
    return false;
  }

  const normalizedDraft = normalizeDraft(draft);

  const hasEventDetails = Object.entries(
    normalizedDraft.event
  ).some(
    ([field, value]) =>
      field !== 'timeZone' &&
      value.trim().length > 0
  );

  const hasVenueDetails = Object.values(
    normalizedDraft.venue
  ).some(
    (value) => value.trim().length > 0
  );

  return (
    hasEventDetails ||
    hasVenueDetails ||
    normalizedDraft.selectedServices.length > 0 ||
    normalizedDraft.expenses.length > 0 ||
    normalizedDraft.guests.length > 0 ||
    Boolean(normalizedDraft.planningOptions)
  );
}

export function formatDraftSavedTime(savedAt) {
  if (!savedAt) {
    return '';
  }

  const date = new Date(savedAt);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}