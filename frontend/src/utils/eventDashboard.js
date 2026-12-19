import { EVENT_STATUSES } from './eventCollectionStorage';
import { getEventOccasionLabel } from './eventOccasions';
import { getPlanningSummary } from './eventPlanningProgress';

import {
  getBudgetSummary,
  formatBudgetMoney
} from './budgetManagement';

export const DASHBOARD_BOOKING_STATUSES = Object.freeze({
  NO_SELECTION: 'NO_SELECTION',
  NOT_PREPARED: 'NOT_PREPARED',
  DRAFT_PREPARED: 'DRAFT_PREPARED'
});

const eventStatusLabels = Object.freeze({
  [EVENT_STATUSES.DRAFT]: 'Draft',
  [EVENT_STATUSES.PLANNED]: 'Planned',
  [EVENT_STATUSES.COMPLETED]: 'Completed'
});

function getText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function getArray(value) {
  return Array.isArray(value) ? value : [];
}

export function formatDashboardDate(value) {
  if (!value) {
    return 'Not selected';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Not selected';
  }

  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function getDashboardGuestSummary(guests) {
  const validGuests = getArray(guests).filter(
    (guest) => guest && typeof guest === 'object'
  );

  const confirmed = validGuests.filter(
    (guest) => guest.status === 'Confirmed'
  ).length;

  const declined = validGuests.filter(
    (guest) => guest.status === 'Declined'
  ).length;

  const pending = validGuests.filter(
    (guest) => guest.status === 'Pending'
  ).length;

  return {
    total: validGuests.length,
    confirmed,
    declined,
    pending,
    other: validGuests.length - confirmed - declined - pending
  };
}

export function getDashboardVenue(record, venueCatalog = []) {
  const venue = record?.venue || {};
  const event = record?.event || {};

  const venueId = getText(venue.venueId);

  const selectedVenue = venueId
    ? getArray(venueCatalog).find(
        (item) => item?.id === venueId
      )
    : null;

  const externalVenueName = getText(
    venue.externalVenueName
  );

  let name = 'Venue not selected';

  if (selectedVenue) {
    name = getText(selectedVenue.name) || 'Selected venue';
  } else if (venueId) {
    name = 'Selected marketplace venue';
  } else if (externalVenueName) {
    name = externalVenueName;
  }

  return {
    name,
    venueId,
    city:
      getText(selectedVenue?.city) ||
      getText(venue.externalVenueCity) ||
      getText(event.city) ||
      'Not selected',

    address:
      getText(selectedVenue?.address) ||
      getText(venue.externalVenueAddress) ||
      getText(event.address) ||
      'Not selected',

    isMarketplaceVenue: Boolean(venueId),
    isExternalVenue: !venueId && Boolean(externalVenueName),
    isSelected: Boolean(venueId || externalVenueName)
  };
}

export function getDashboardBookingSummary(record) {
  const venue = record?.venue || {};

  const hasMarketplaceVenue = Boolean(
    getText(venue.venueId)
  );

  const selectedServices = getArray(
    record?.selectedServices
  ).filter(
    (service) => getText(service)
  );

  const hasBookingSelection =
    hasMarketplaceVenue || selectedServices.length > 0;

  if (!hasBookingSelection) {
    return {
      status: DASHBOARD_BOOKING_STATUSES.NO_SELECTION,
      label: 'No booking selections',
      description: 'Select a marketplace venue or service to prepare a booking request.',
      createdAt: null,
      submitted: false
    };
  }

  const request = record?.bookingRequest;

  const hasPreparedDraft =
    Boolean(getText(request?.signature)) &&
    Boolean(getText(request?.createdAt)) &&
    Number.isFinite(Date.parse(request.createdAt));

  if (hasPreparedDraft) {
    return {
      status: DASHBOARD_BOOKING_STATUSES.DRAFT_PREPARED,
      label: 'Request draft prepared',
      description: 'Your booking request is prepared locally but has not been submitted to providers.',
      createdAt: request.createdAt,
      submitted: false
    };
  }

  return {
    status: DASHBOARD_BOOKING_STATUSES.NOT_PREPARED,
    label: 'Request not prepared',
    description: 'Review your selections in Event Builder to prepare a booking request.',
    createdAt: null,
    submitted: false
  };
}

export function getEventDashboardSummary(
  record,
  venueCatalog = []
) {
  const event = record?.event || {};

  const selectedServices = [
    ...new Set(
      getArray(record?.selectedServices)
        .filter((service) => getText(service))
        .map((service) => service.trim())
    )
  ];

  const expenses = getArray(record?.expenses).filter(
    (expense) => expense && typeof expense === 'object'
  );

  const guestCount = Number(event.guestCount);

  const plannedGuestCount =
    event.guestCount !== '' &&
    event.guestCount != null &&
    Number.isInteger(guestCount) &&
    guestCount >= 0
      ? guestCount
      : null;

  const status = Object.hasOwn(
    eventStatusLabels,
    record?.status
  )
    ? eventStatusLabels[record.status]
    : 'Draft';

  return {
    id: getText(record?.id),

    title: getText(event.title) || 'Untitled Event',

    occasion: getEventOccasionLabel(event),

    description: getText(event.description),

    status,

    startDate: formatDashboardDate(event.startDate),

    endDate: formatDashboardDate(event.endDate),

    timeZone: getText(event.timeZone) || 'Not selected',

    plannedGuestCount,

    venue: getDashboardVenue(record, venueCatalog),

    services: selectedServices,

    guests: getDashboardGuestSummary(record?.guests),

    budget: getBudgetSummary(
      event.plannedBudget,
      expenses
    ),

    planning: getPlanningSummary(record),

    booking: getDashboardBookingSummary(record)
  };
}

function formatChecklistTask(task) {
  let status = 'Pending';

  if (task.completed) {
    status = 'Completed';
  } else if (task.skipped) {
    status = 'Skipped';
  }

  return `- ${task.title}: ${status}`;
}

export function buildEventSummaryText(
  summary,
  customTasks = []
) {
  const plannedBudget = summary.budget.hasBudget
    ? formatBudgetMoney(summary.budget.budgetCents)
    : 'Not specified';

  const remainingBudget = summary.budget.hasBudget
    ? formatBudgetMoney(summary.budget.remainingCents)
    : 'Not available';

  const customChecklist = getArray(customTasks)
    .filter((task) => getText(task?.title))
    .map(formatChecklistTask);

  const selectedServices = summary.services.length
    ? summary.services.map((service) => `- ${service}`)
    : ['- No services selected'];

  const bookingDate = summary.booking.createdAt
    ? formatDashboardDate(summary.booking.createdAt)
    : 'Not applicable';

  return [
    'GATHER — EVENT SUMMARY',
    '',
    `Event: ${summary.title}`,
    `Occasion: ${summary.occasion}`,
    `Status: ${summary.status}`,
    `Description: ${summary.description || 'Not specified'}`,
    `Start: ${summary.startDate}`,
    `End: ${summary.endDate}`,
    `Time zone: ${summary.timeZone}`,
    '',
    'VENUE',
    `Name: ${summary.venue.name}`,
    `City: ${summary.venue.city}`,
    `Address: ${summary.venue.address}`,
    '',
    'SELECTED SERVICES',
    ...selectedServices,
    '',
    'GUEST SUMMARY',
    `Planned guests: ${summary.plannedGuestCount ?? 'Not specified'}`,
    `Guest list total: ${summary.guests.total}`,
    `Confirmed: ${summary.guests.confirmed}`,
    `Pending: ${summary.guests.pending}`,
    `Declined: ${summary.guests.declined}`,
    '',
    'BUDGET SUMMARY',
    `Planned budget: ${plannedBudget}`,
    `Recorded expenses: ${formatBudgetMoney(summary.budget.totalCents)}`,
    `Remaining budget: ${remainingBudget}`,
    '',
    'PLANNING CHECKLIST',
    `Planning progress: ${summary.planning.progress}%`,
    ...summary.planning.tasks.map(formatChecklistTask),
    '',
    'CUSTOM CHECKLIST',
    ...(customChecklist.length
      ? customChecklist
      : ['- No custom tasks']),
    '',
    'BOOKING REQUEST',
    `Status: ${summary.booking.label}`,
    `Prepared at: ${bookingDate}`,
    'Provider submission: Not submitted',
    '',
    'Generated from your Gather event planning records.'
  ].join('\n');
}

export function getEventSummaryFilename(title) {
  const safeTitle = getText(title)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .join('-')
    .slice(0, 60);

  return `gather-event-${safeTitle || 'summary'}.txt`;
}

export function downloadEventSummary(summary, customTasks = []) {
  const content = buildEventSummaryText(
    summary,
    customTasks
  );

  const file = new Blob(
    [content],
    { type: 'text/plain;charset=utf-8' }
  );

  const url = URL.createObjectURL(file);
  const link = document.createElement('a');

  try {
    link.href = url;
    link.download = getEventSummaryFilename(summary.title);

    document.body.appendChild(link);

    link.click();
  } finally {
    link.remove();
    URL.revokeObjectURL(url);
  }
}