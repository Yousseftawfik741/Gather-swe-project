export const MIN_TABLE_CAPACITY = 1;
export const MAX_TABLE_CAPACITY = 100;
export const MAX_TABLE_NAME_LENGTH = 80;

function getText(value) {
  return typeof value === 'string'
    ? value.trim()
    : '';
}

function getArray(value) {
  return Array.isArray(value) ? value : [];
}

function getCapacity(value) {
  if (
    typeof value !== 'number' &&
    typeof value !== 'string'
  ) {
    return null;
  }

  const capacity = Number(value);

  if (
    !Number.isInteger(capacity) ||
    capacity < MIN_TABLE_CAPACITY ||
    capacity > MAX_TABLE_CAPACITY
  ) {
    return null;
  }

  return capacity;
}

function failure(plan, error) {
  return {
    success: false,
    plan,
    error
  };
}

function success(plan) {
  return {
    success: true,
    plan,
    error: ''
  };
}

export function createEmptySeatingPlan() {
  return {
    tables: []
  };
}

export function getEligibleSeatingGuests(guests) {
  const seenIds = new Set();

  return getArray(guests).filter((guest) => {
    const id = getText(guest?.id);

    if (
      !id ||
      seenIds.has(id) ||
      getText(guest?.status).toLowerCase() === 'declined'
    ) {
      return false;
    }

    seenIds.add(id);

    return true;
  });
}

export function normalizeSeatingPlan(value, guests) {
  const tables = [];
  const tableIds = new Set();
  const assignedGuestIds = new Set();

  const eligibleGuestIds = Array.isArray(guests)
    ? new Set(
        getEligibleSeatingGuests(guests).map(
          (guest) => getText(guest.id)
        )
      )
    : null;

  for (const table of getArray(value?.tables)) {
    const id = getText(table?.id);
    const name = getText(table?.name);
    const capacity = getCapacity(table?.capacity);

    if (
      !id ||
      !name ||
      name.length > MAX_TABLE_NAME_LENGTH ||
      capacity === null ||
      tableIds.has(id)
    ) {
      continue;
    }

    tableIds.add(id);

    const guestIds = [];

    for (const item of getArray(table.guestIds)) {
      const guestId = getText(item);

      if (
        !guestId ||
        assignedGuestIds.has(guestId) ||
        guestIds.length >= capacity ||
        (
          eligibleGuestIds &&
          !eligibleGuestIds.has(guestId)
        )
      ) {
        continue;
      }

      assignedGuestIds.add(guestId);
      guestIds.push(guestId);
    }

    tables.push({
      id,
      name,
      capacity,
      guestIds
    });
  }

  return {
    tables
  };
}

function getNextTableId(tables) {
  const existingIds = new Set(
    tables.map((table) => table.id)
  );

  let number = 1;

  while (existingIds.has(`table-${number}`)) {
    number += 1;
  }

  return `table-${number}`;
}

export function validateSeatingTable(
  plan,
  values,
  tableId = ''
) {
  const currentPlan = normalizeSeatingPlan(plan);

  const name = getText(values?.name);
  const capacity = getCapacity(values?.capacity);
  const errors = {};

  if (!name) {
    errors.name = 'Table name is required.';
  } else if (name.length > MAX_TABLE_NAME_LENGTH) {
    errors.name =
      `Table name cannot exceed ${MAX_TABLE_NAME_LENGTH} characters.`;
  } else {
    const duplicate = currentPlan.tables.some(
      (table) =>
        table.id !== tableId &&
        table.name.toLowerCase() === name.toLowerCase()
    );

    if (duplicate) {
      errors.name = 'A table with this name already exists.';
    }
  }

  if (capacity === null) {
    errors.capacity =
      `Enter a whole number between ${MIN_TABLE_CAPACITY} and ${MAX_TABLE_CAPACITY}.`;
  }

  const existingTable = currentPlan.tables.find(
    (table) => table.id === tableId
  );

  if (
    existingTable &&
    capacity !== null &&
    capacity < existingTable.guestIds.length
  ) {
    errors.capacity =
      'Capacity cannot be lower than the number of assigned guests.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    values: {
      name,
      capacity
    }
  };
}

export function saveSeatingTable(
  plan,
  values,
  tableId = ''
) {
  const currentPlan = normalizeSeatingPlan(plan);

  const id = getText(tableId);

  if (
    id &&
    !currentPlan.tables.some(
      (table) => table.id === id
    )
  ) {
    return failure(
      currentPlan,
      'The selected table could not be found.'
    );
  }

  const validation = validateSeatingTable(
    currentPlan,
    values,
    id
  );

  if (!validation.valid) {
    return {
      ...failure(
        currentPlan,
        'Please correct the table information.'
      ),
      errors: validation.errors
    };
  }

  if (id) {
    return success({
      tables: currentPlan.tables.map((table) =>
        table.id === id
          ? {
              ...table,
              ...validation.values
            }
          : table
      )
    });
  }

  const table = {
    id: getNextTableId(currentPlan.tables),
    ...validation.values,
    guestIds: []
  };

  return success({
    tables: [
      ...currentPlan.tables,
      table
    ]
  });
}

export function removeSeatingTable(plan, tableId) {
  const currentPlan = normalizeSeatingPlan(plan);

  const id = getText(tableId);

  if (
    !currentPlan.tables.some(
      (table) => table.id === id
    )
  ) {
    return failure(
      currentPlan,
      'The selected table could not be found.'
    );
  }

  return success({
    tables: currentPlan.tables.filter(
      (table) => table.id !== id
    )
  });
}

export function assignGuestToTable(
  plan,
  guests,
  guestId,
  tableId
) {
  const currentPlan = normalizeSeatingPlan(
    plan,
    guests
  );

  const selectedGuestId = getText(guestId);
  const selectedTableId = getText(tableId);

  const isEligibleGuest = getEligibleSeatingGuests(guests).some(
    (item) => getText(item.id) === selectedGuestId
  );

  if (!isEligibleGuest) {
    return failure(
      currentPlan,
      'Select an eligible guest.'
    );
  }

  const target = currentPlan.tables.find(
    (table) => table.id === selectedTableId
  );

  if (!target) {
    return failure(
      currentPlan,
      'Select a valid table.'
    );
  }

  if (target.guestIds.includes(selectedGuestId)) {
    return success(currentPlan);
  }

  if (target.guestIds.length >= target.capacity) {
    return failure(
      currentPlan,
      'This table has no available seats.'
    );
  }

  const tables = currentPlan.tables.map((table) => {
    const guestIds = table.guestIds.filter(
      (id) => id !== selectedGuestId
    );

    if (table.id === selectedTableId) {
      guestIds.push(selectedGuestId);
    }

    return {
      ...table,
      guestIds
    };
  });

  return success({
    tables
  });
}

export function unassignGuestFromTable(
  plan,
  guestId
) {
  const currentPlan = normalizeSeatingPlan(plan);

  const id = getText(guestId);

  if (!id) {
    return failure(
      currentPlan,
      'Select a valid guest.'
    );
  }

  return success({
    tables: currentPlan.tables.map((table) => ({
      ...table,
      guestIds: table.guestIds.filter(
        (assignedId) => assignedId !== id
      )
    }))
  });
}

export function getGuestSeatingTable(
  plan,
  guestId
) {
  const currentPlan = normalizeSeatingPlan(plan);

  const id = getText(guestId);

  return currentPlan.tables.find(
    (table) => table.guestIds.includes(id)
  ) || null;
}

export function getUnassignedSeatingGuests(
  plan,
  guests
) {
  const eligibleGuests = getEligibleSeatingGuests(
    guests
  );

  const currentPlan = normalizeSeatingPlan(
    plan,
    guests
  );

  const assignedIds = new Set(
    currentPlan.tables.flatMap(
      (table) => table.guestIds
    )
  );

  return eligibleGuests.filter(
    (guest) => !assignedIds.has(getText(guest.id))
  );
}

export function getSeatingSummary(plan, guests) {
  const eligibleGuests = getEligibleSeatingGuests(
    guests
  );

  const currentPlan = normalizeSeatingPlan(
    plan,
    guests
  );

  const totalCapacity = currentPlan.tables.reduce(
    (total, table) => total + table.capacity,
    0
  );

  const assignedGuests = currentPlan.tables.reduce(
    (total, table) => total + table.guestIds.length,
    0
  );

  return {
    tableCount: currentPlan.tables.length,
    eligibleGuests: eligibleGuests.length,
    totalCapacity,
    assignedGuests,
    unassignedGuests:
      eligibleGuests.length - assignedGuests,
    availableSeats:
      totalCapacity - assignedGuests,
    fullTables: currentPlan.tables.filter(
      (table) =>
        table.guestIds.length === table.capacity
    ).length
  };
}