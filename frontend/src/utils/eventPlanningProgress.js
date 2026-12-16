
import { EVENT_STATUSES } from './eventCollectionStorage';

function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasValidDates(startDate, endDate) {
  if (!hasText(startDate) || !hasText(endDate)) {
    return false;
  }

  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();

  return (
    Number.isFinite(start) &&
    Number.isFinite(end) &&
    end > start
  );
}

export function getPlanningChecklist(record) {
  const event = record?.event || {};
  const venue = record?.venue || {};

  const isFinalized =
    record?.status === EVENT_STATUSES.PLANNED ||
    record?.status === EVENT_STATUSES.COMPLETED;

  const hasEventDetails =
    hasText(event.title) &&
    hasText(event.type) &&
    hasText(event.city) &&
    hasValidDates(event.startDate, event.endDate);

  const hasMarketplaceVenue = hasText(venue.venueId);

  const hasExternalVenue =
    hasText(venue.externalVenueName) &&
    hasText(venue.externalVenueAddress) &&
    hasText(venue.externalVenueCity);

  const hasVenue =
    hasMarketplaceVenue || hasExternalVenue;

  const hasServices =
    Array.isArray(record?.selectedServices) &&
    record.selectedServices.length > 0;

  const hasBudget =
    hasText(event.plannedBudget) &&
    Number.isFinite(Number(event.plannedBudget)) &&
    Number(event.plannedBudget) >= 0;

  const hasGuests =
    Array.isArray(record?.guests) &&
    record.guests.length > 0;

  const tasks = [
    {
      id: 'details',
      title: 'Complete event details',
      description: 'Add your event information and dates.',
      completed: hasEventDetails,
      optional: false
    },
    {
      id: 'venue',
      title: 'Select your venue',
      description: 'Find the perfect setting for your event.',
      completed: hasVenue,
      optional: true
    },
    {
      id: 'services',
      title: 'Choose your services',
      description: 'Select the services you need.',
      completed: hasServices,
      optional: true
    },
    {
      id: 'budget',
      title: 'Set your budget',
      description: 'Decide how much you want to spend.',
      completed: hasBudget,
      optional: true
    },
    {
      id: 'guests',
      title: 'Prepare your guest list',
      description: 'Organize everyone attending your event.',
      completed: hasGuests,
      optional: true
    },
    {
      id: 'review',
      title: 'Review your event plan',
      description: 'Finalize your planning details.',
      completed: isFinalized,
      optional: false
    }
  ];

  return tasks.map((task) => ({
    ...task,
    skipped:
      isFinalized &&
      task.optional &&
      !task.completed
  }));
}

export function getPlanningSummary(record) {
  const tasks = getPlanningChecklist(record);

  const completedCount = tasks.filter(
    (task) => task.completed
  ).length;

  const skippedCount = tasks.filter(
    (task) => task.skipped
  ).length;

  const resolvedCount =
    completedCount + skippedCount;

  const totalCount = tasks.length;

  const progress = Math.round(
    (resolvedCount / totalCount) * 100
  );

  return {
    tasks,
    completedCount,
    skippedCount,
    resolvedCount,
    totalCount,
    progress,
    isComplete: resolvedCount === totalCount
  };
}

export function getPlanningProgress(record) {
  return getPlanningSummary(record).progress;
}
