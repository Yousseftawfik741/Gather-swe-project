const MAX_GUEST_COUNT = 2147483647;
const MAX_PLANNED_BUDGET = 9999999999.99;

const validEventTypes = new Set([
  'WEDDING',
  'BIRTHDAY',
  'ENGAGEMENT',
  'BUSINESS',
  'CONFERENCE',
  'GRADUATION',
  'OTHER'
]);

const validGuestStatuses = new Set([
  'Pending',
  'Confirmed',
  'Declined'
]);

function hasText(value) {
  return typeof value === 'string' &&
    value.trim().length > 0;
}

function hasValue(value) {
  return value !== undefined &&
    value !== null &&
    String(value).trim() !== '';
}

function isValidDate(value) {
  return hasText(value) &&
    !Number.isNaN(new Date(value).getTime());
}

function isNonNegativeNumber(value) {
  return (
    (typeof value === 'number' ||
      typeof value === 'string') &&
    hasValue(value) &&
    Number.isFinite(Number(value)) &&
    Number(value) >= 0
  );
}

function isNonNegativeInteger(value) {
  return isNonNegativeNumber(value) &&
    Number.isInteger(Number(value));
}

function isPositiveNumber(value) {
  return hasValue(value) &&
    Number.isFinite(Number(value)) &&
    Number(value) > 0;
}

function validateGuestCount(value) {
  if (!hasValue(value)) {
    return '';
  }

  if (!isNonNegativeInteger(value)) {
    return 'Please enter a valid whole number of guests.';
  }

  if (Number(value) > MAX_GUEST_COUNT) {
    return 'Guest count cannot exceed 2,147,483,647.';
  }

  return '';
}

function validatePlannedBudget(value) {
  if (!hasValue(value)) {
    return '';
  }

  if (!isNonNegativeNumber(value)) {
    return 'Please enter a valid non-negative budget.';
  }

  if (Number(value) > MAX_PLANNED_BUDGET) {
    return 'Budget cannot exceed 9,999,999,999.99.';
  }

  if (!/^\d+(\.\d{1,2})?$/.test(String(Number(value)))) {
    return 'Budget must have at most two decimal places.';
  }

  return '';
}

export function validateEventDetails(event) {
  const errors = {};

  if (!hasText(event.title)) {
    errors.title = 'Please enter your event name.';
  }

  if (!validEventTypes.has(event.type)) {
    errors.type = 'Please select your event occasion.';
  }

  if (!isValidDate(event.startDate)) {
    errors.startDate = 'Please enter a valid start date.';
  }

  if (!isValidDate(event.endDate)) {
    errors.endDate = 'Please enter a valid end date.';
  }

  if (
    isValidDate(event.startDate) &&
    isValidDate(event.endDate) &&
    new Date(event.endDate).getTime() <=
      new Date(event.startDate).getTime()
  ) {
    errors.endDate =
      'The end date must be after the start date.';
  }

  if (!hasText(event.city)) {
    errors.city = 'Please enter your event city.';
  }

  const guestCountError = validateGuestCount(
    event.guestCount
  );

  if (guestCountError) {
    errors.guestCount = guestCountError;
  }

  const budgetError = validatePlannedBudget(
    event.plannedBudget
  );

  if (budgetError) {
    errors.plannedBudget = budgetError;
  }

  return errors;
}

export function validateEventVenue(venue) {
  const errors = {};

  const hasExternalVenue =
    hasText(venue.externalVenueName) ||
    hasText(venue.externalVenueAddress) ||
    hasText(venue.externalVenueCity);

  if (!hasExternalVenue) {
    return errors;
  }

  if (!hasText(venue.externalVenueName)) {
    errors.externalVenueName =
      'Please enter the external venue name.';
  }

  if (!hasText(venue.externalVenueAddress)) {
    errors.externalVenueAddress =
      'Please enter the external venue address.';
  }

  if (!hasText(venue.externalVenueCity)) {
    errors.externalVenueCity =
      'Please enter the external venue city.';
  }

  return errors;
}

export function validateEventServices(selectedServices) {
  const errors = {};

  if (!Array.isArray(selectedServices)) {
    errors.services = 'Invalid service selection.';
    return errors;
  }

  if (
    selectedServices.some(
      (service) => !hasText(service)
    )
  ) {
    errors.services =
      'One or more selected services are invalid.';
  }

  if (
    new Set(selectedServices).size !==
    selectedServices.length
  ) {
    errors.services =
      'Duplicate services are not allowed.';
  }

  return errors;
}

export function validateEventBudget(
  plannedBudget,
  expenses
) {
  const errors = {};

  const budgetError = validatePlannedBudget(
    plannedBudget
  );

  if (budgetError) {
    errors.plannedBudget = budgetError;
  }

  if (!Array.isArray(expenses)) {
    errors.expenses = 'Invalid expense list.';
    return errors;
  }

  const hasInvalidExpense = expenses.some(
    (expense) =>
      !hasText(expense.category) ||
      !hasText(expense.description) ||
      !isPositiveNumber(expense.amount)
  );

  if (hasInvalidExpense) {
    errors.expenses =
      'Every expense must have a category, description and positive amount.';
  }

  return errors;
}

export function validateEventGuests(
  guestCount,
  guests
) {
  const errors = {};

  const guestCountError = validateGuestCount(
    guestCount
  );

  if (guestCountError) {
    errors.guestCount = guestCountError;
  }

  if (!Array.isArray(guests)) {
    errors.guests = 'Invalid guest list.';
    return errors;
  }

  const hasInvalidGuest = guests.some(
    (guest) =>
      !hasText(guest.name) ||
      !validGuestStatuses.has(guest.status)
  );

  if (hasInvalidGuest) {
    errors.guests =
      'Every guest must have a valid name and RSVP status.';
    return errors;
  }

  const guestEmails = guests
    .filter((guest) => hasText(guest.email))
    .map((guest) =>
      guest.email.trim().toLowerCase()
    );

  if (
    new Set(guestEmails).size !==
    guestEmails.length
  ) {
    errors.guests =
      'Duplicate guest email addresses are not allowed.';
  }

  return errors;
}

export function validateEventStep(
  step,
  {
    event,
    venue,
    selectedServices,
    expenses,
    guests
  }
) {
  switch (step) {
    case 0:
      return validateEventDetails(event);

    case 1:
      return validateEventVenue(venue);

    case 2:
      return validateEventServices(
        selectedServices
      );

    case 3:
      return validateEventBudget(
        event.plannedBudget,
        expenses
      );

    case 4:
      return validateEventGuests(
        event.guestCount,
        guests
      );

    default:
      return {};
  }
}

export function validateCompleteEvent(eventData) {
  const errors = {};

  for (let step = 0; step < 5; step += 1) {
    const stepErrors = validateEventStep(
      step,
      eventData
    );

    if (Object.keys(stepErrors).length > 0) {
      errors[step] = stepErrors;
    }
  }

  return errors;
}

export function hasValidationErrors(errors) {
  return Object.keys(errors).length > 0;
}