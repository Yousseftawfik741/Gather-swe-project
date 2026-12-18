import {
  getEventById,
  saveEventRecord
} from './eventCollectionStorage';

import {
  GUEST_STATUSES,
  validateGuest
} from './guestManagement';

const CSV_HEADERS = [
  'name',
  'email',
  'group',
  'status'
];

const MAX_CSV_LENGTH = 250000;
const MAX_IMPORT_GUESTS = 500;

const FORMULA_PREFIXES = new Set([
  '=',
  '+',
  '-',
  '@',
  '\t',
  '\r',
  '\n',
  '\uFF1D',
  '\uFF0B',
  '\uFF0D',
  '\uFF20'
]);

function escapeCsvValue(value) {
  let text = String(value ?? '');

  if (
    FORMULA_PREFIXES.has(text.charAt(0)) ||
    FORMULA_PREFIXES.has(
      text.trimStart().charAt(0)
    )
  ) {
    text = `'${text}`;
  }

  return `"${text.replaceAll('"', '""')}"`;
}

export function createGuestCsv(guests = []) {
  const rows = guests.map((guest) =>
    CSV_HEADERS.map((header) =>
      escapeCsvValue(guest[header])
    ).join(',')
  );

  return [
    CSV_HEADERS.join(','),
    ...rows
  ].join('\r\n');
}

function completeCsvField(parser) {
  parser.row.push(parser.field);
  parser.field = '';
  parser.state = 'unquoted';
}

function completeCsvRow(parser) {
  completeCsvField(parser);

  if (
    parser.row.some((value) => value.trim())
  ) {
    parser.rows.push(parser.row);
  }

  parser.row = [];
}

function consumeQuotedCharacter(
  parser,
  character,
  nextCharacter
) {
  if (character !== '"') {
    parser.field += character;
    return 0;
  }

  if (nextCharacter === '"') {
    parser.field += '"';
    return 1;
  }

  parser.state = 'closed';

  return 0;
}

function consumeUnquotedCharacter(
  parser,
  character,
  nextCharacter
) {
  if (character === ',') {
    completeCsvField(parser);
    return 0;
  }

  if (
    character === '\n' ||
    character === '\r'
  ) {
    completeCsvRow(parser);

    return character === '\r' &&
      nextCharacter === '\n'
      ? 1
      : 0;
  }

  if (parser.state === 'closed') {
    throw new Error('Invalid quoted CSV field.');
  }

  if (character === '"') {
    if (parser.field.length > 0) {
      throw new Error('Invalid CSV quotation.');
    }

    parser.state = 'quoted';

    return 0;
  }

  parser.field += character;

  return 0;
}

function readCsvRows(source) {
  const parser = {
    rows: [],
    row: [],
    field: '',
    state: 'unquoted'
  };

  let index = 0;

  while (index < source.length) {
    const consumeCharacter =
      parser.state === 'quoted'
        ? consumeQuotedCharacter
        : consumeUnquotedCharacter;

    const skipped = consumeCharacter(
      parser,
      source[index],
      source[index + 1]
    );

    index += skipped + 1;
  }

  if (parser.state === 'quoted') {
    throw new Error(
      'An imported CSV field is not closed.'
    );
  }

  completeCsvRow(parser);

  return parser.rows;
}

function normalizeImportedStatus(value) {
  const status = value.trim();

  if (!status) {
    return 'Pending';
  }

  return GUEST_STATUSES.find(
    (item) =>
      item.toLowerCase() === status.toLowerCase()
  ) || status;
}

function createImportedGuest(row) {
  return {
    name: row[0].trim(),

    email: row[1]
      .trim()
      .toLowerCase(),

    group: row[2].trim(),

    status: normalizeImportedStatus(row[3])
  };
}

function hasValidCsvHeaders(headers) {
  if (headers.length !== CSV_HEADERS.length) {
    return false;
  }

  return CSV_HEADERS.every(
    (header, index) =>
      headers[index].trim().toLowerCase() === header
  );
}

function validateImportedRows(guestRows) {
  const guests = [];

  for (
    let index = 0;
    index < guestRows.length;
    index += 1
  ) {
    const row = guestRows[index];

    if (row.length !== CSV_HEADERS.length) {
      return {
        success: false,
        error:
          `Guest row ${index + 1} must contain four fields.`
      };
    }

    const guest = createImportedGuest(row);
    const error = validateGuest(guest);

    if (error) {
      return {
        success: false,
        error: `Guest row ${index + 1}: ${error}`
      };
    }

    guests.push(guest);
  }

  return {
    success: true,
    guests
  };
}

export function parseGuestCsv(text) {
  if (
    typeof text !== 'string' ||
    !text.trim()
  ) {
    return {
      success: false,
      error: 'Enter or select a CSV guest list.'
    };
  }

  if (text.length > MAX_CSV_LENGTH) {
    return {
      success: false,
      error: 'The CSV file is too large.'
    };
  }

  try {
    const source = text.startsWith('\uFEFF')
      ? text.slice(1)
      : text;

    const rows = readCsvRows(source);

    if (
      !rows.length ||
      !hasValidCsvHeaders(rows[0])
    ) {
      return {
        success: false,
        error:
          'CSV headers must be: name,email,group,status.'
      };
    }

    const guestRows = rows.slice(1);

    if (guestRows.length === 0) {
      return {
        success: false,
        error: 'The CSV file contains no guests.'
      };
    }

    if (guestRows.length > MAX_IMPORT_GUESTS) {
      return {
        success: false,
        error: 'Import a maximum of 500 guests at a time.'
      };
    }

    return validateImportedRows(guestRows);
  } catch (error) {
    return {
      success: false,
      error:
        error.message ||
        'Unable to read the CSV file.'
    };
  }
}

function getGuestIdentity(guest) {
  return JSON.stringify([
    guest.name.trim().toLowerCase(),
    guest.email.trim().toLowerCase()
  ]);
}

function prepareImportedGuests(
  existingGuests,
  importedGuests
) {
  const knownGuests = new Set(
    existingGuests.map(getGuestIdentity)
  );

  const usedIds = new Set(
    existingGuests.map((guest) => guest.id)
  );

  const additions = [];

  let skippedCount = 0;

  importedGuests.forEach((guest) => {
    const identity = getGuestIdentity(guest);

    if (knownGuests.has(identity)) {
      skippedCount += 1;
      return;
    }

    const id = window.crypto.randomUUID();

    if (
      typeof id !== 'string' ||
      !id.trim() ||
      usedIds.has(id)
    ) {
      throw new Error(
        'Unable to generate a unique guest identifier.'
      );
    }

    knownGuests.add(identity);
    usedIds.add(id);

    additions.push({
      ...guest,
      id
    });
  });

  return {
    additions,
    skippedCount
  };
}

export function importGuestCsv(eventId, text) {
  const parsed = parseGuestCsv(text);

  if (!parsed.success) {
    return parsed;
  }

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

  try {
    const record = result.event;
    const existingGuests = record.guests || [];

    const {
      additions,
      skippedCount
    } = prepareImportedGuests(
      existingGuests,
      parsed.guests
    );

    if (additions.length === 0) {
      return {
        success: true,
        event: record,
        importedCount: 0,
        skippedCount
      };
    }

    const saved = saveEventRecord({
      ...record,

      guests: [
        ...existingGuests,
        ...additions
      ]
    });

    if (!saved.success) {
      return saved;
    }

    return {
      ...saved,
      importedCount: additions.length,
      skippedCount
    };
  } catch (error) {
    return {
      success: false,
      error:
        error.message ||
        'Unable to import the guest list.'
    };
  }
}

export function getAttendanceStatistics(
  guests = [],
  checkedInIds = []
) {
  const checkedIn = new Set(checkedInIds);

  return {
    total: guests.length,

    confirmed: guests.filter(
      (guest) => guest.status === 'Confirmed'
    ).length,

    present: guests.filter(
      (guest) => checkedIn.has(guest.id)
    ).length,

    awaiting: guests.filter(
      (guest) =>
        guest.status === 'Confirmed' &&
        !checkedIn.has(guest.id)
    ).length
  };
}

export function markGuestPresent(
  guests,
  checkedInIds,
  guestId
) {
  const guest = guests.find(
    (item) => item.id === guestId
  );

  if (!guest) {
    return {
      success: false,
      error: 'The selected guest could not be found.'
    };
  }

  if (checkedInIds.includes(guestId)) {
    return {
      success: false,
      error: 'This guest has already checked in.'
    };
  }

  if (guest.status !== 'Confirmed') {
    return {
      success: false,
      error: 'Only confirmed guests can check in.'
    };
  }

  return {
    success: true,

    checkedInIds: [
      ...checkedInIds,
      guestId
    ]
  };
}

export function undoGuestCheckIn(
  checkedInIds,
  guestId
) {
  if (!checkedInIds.includes(guestId)) {
    return {
      success: false,
      error: 'This guest has not checked in.'
    };
  }

  return {
    success: true,

    checkedInIds: checkedInIds.filter(
      (id) => id !== guestId
    )
  };
}