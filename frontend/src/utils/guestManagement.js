import {
  getEventById,
  saveEventRecord
} from './eventCollectionStorage';

export const GUEST_STATUSES = Object.freeze([
  'Pending',
  'Confirmed',
  'Declined'
]);

export const EMPTY_GUEST = Object.freeze({
  name: '',
  email: '',
  group: '',
  status: 'Pending'
});

function isValidEmail(email) {
  const atIndex = email.indexOf('@');

  if (
    atIndex <= 0 ||
    atIndex !== email.lastIndexOf('@') ||
    /\s/u.test(email)
  ) {
    return false;
  }

  const domain = email.slice(atIndex + 1);
  const dotIndex = domain.lastIndexOf('.');

  return (
    dotIndex > 0 &&
    dotIndex < domain.length - 1 &&
    !domain.startsWith('.') &&
    !domain.includes('..')
  );
}

export function validateGuest(guest) {
  const name = guest.name?.trim() || '';
  const email = guest.email?.trim() || '';
  const group = guest.group?.trim() || '';

  if (!name) {
    return 'Enter a guest name.';
  }

  if (name.length > 100) {
    return 'Guest names cannot exceed 100 characters.';
  }

  if (email.length > 254) {
    return 'The email address is too long.';
  }

  if (email && !isValidEmail(email)) {
    return 'Enter a valid email address.';
  }

  if (group.length > 80) {
    return 'Group names cannot exceed 80 characters.';
  }

  if (!GUEST_STATUSES.includes(guest.status)) {
    return 'Select a valid RSVP status.';
  }

  return '';
}

export function getGuestStatistics(guests = []) {
  return {
    total: guests.length,

    confirmed: guests.filter(
      (guest) => guest.status === 'Confirmed'
    ).length,

    pending: guests.filter(
      (guest) => guest.status === 'Pending'
    ).length,

    declined: guests.filter(
      (guest) => guest.status === 'Declined'
    ).length
  };
}

export function getGuestGroups(guests = []) {
  return [
    ...new Set(
      guests
        .map((guest) => guest.group.trim())
        .filter(Boolean)
    )
  ].sort((first, second) =>
    first.localeCompare(second)
  );
}

export function filterGuests(
  guests = [],
  filters = {}
) {
  const search = (filters.search || '')
    .trim()
    .toLowerCase();

  const status = filters.status || 'All';
  const group = filters.group || '';

  return guests.filter((guest) => {
    const searchableText = [
      guest.name,
      guest.email,
      guest.group
    ].join(' ').toLowerCase();

    return (
      searchableText.includes(search) &&
      (
        status === 'All' ||
        guest.status === status
      ) &&
      (
        !group ||
        guest.group.trim() === group
      )
    );
  });
}

function loadGuestEvent(eventId) {
  const result = getEventById(eventId);

  if (!result.success) {
    return result;
  }

  if (!result.found) {
    return {
      success: false,
      error: 'The requested event could not be found.'
    };
  }

  return result;
}

export function saveGuest(
  eventId,
  guest,
  guestId = ''
) {
  const error = validateGuest(guest);

  if (error) {
    return {
      success: false,
      error
    };
  }

  const result = loadGuestEvent(eventId);

  if (!result.success) {
    return result;
  }

  const record = result.event;
  const guests = record.guests || [];

  const existingGuest = guests.find(
    (item) => item.id === guestId
  );

  if (guestId && !existingGuest) {
    return {
      success: false,
      error: 'The selected guest could not be found.'
    };
  }

  const updatedGuest = {
    ...existingGuest,

    id: guestId || window.crypto.randomUUID(),

    name: guest.name.trim(),

    email: (guest.email || '')
      .trim()
      .toLowerCase(),

    group: (guest.group || '').trim(),

    status: guest.status
  };

  const updatedGuests = guestId
    ? guests.map((item) =>
        item.id === guestId
          ? updatedGuest
          : item
      )
    : [...guests, updatedGuest];

  return saveEventRecord({
    ...record,
    guests: updatedGuests
  });
}

export function removeGuest(eventId, guestId) {
  const result = loadGuestEvent(eventId);

  if (!result.success) {
    return result;
  }

  const record = result.event;
  const guests = record.guests || [];

  if (!guests.some((guest) =>
    guest.id === guestId
  )) {
    return {
      success: false,
      error: 'The selected guest could not be found.'
    };
  }

  return saveEventRecord({
    ...record,

    guests: guests.filter(
      (guest) => guest.id !== guestId
    )
  });
}

export function renameGuestGroup(
  eventId,
  currentGroup,
  newGroup
) {
  const currentName = currentGroup.trim();
  const nextName = newGroup.trim();

  if (!currentName || !nextName) {
    return {
      success: false,
      error: 'Enter a valid group name.'
    };
  }

  if (nextName.length > 80) {
    return {
      success: false,
      error: 'Group names cannot exceed 80 characters.'
    };
  }

  const result = loadGuestEvent(eventId);

  if (!result.success) {
    return result;
  }

  const record = result.event;
  const guests = record.guests || [];

  if (!guests.some((guest) =>
    guest.group.trim() === currentName
  )) {
    return {
      success: false,
      error: 'The selected group could not be found.'
    };
  }

  if (currentName === nextName) {
    return {
      success: true,
      event: record
    };
  }

  if (guests.some((guest) =>
    guest.group.trim().toLowerCase() ===
    nextName.toLowerCase() &&
    guest.group.trim() !== currentName
  )) {
    return {
      success: false,
      error: 'A group with this name already exists.'
    };
  }

  return saveEventRecord({
    ...record,

    guests: guests.map((guest) =>
      guest.group.trim() === currentName
        ? {
            ...guest,
            group: nextName
          }
        : guest
    )
  });
}