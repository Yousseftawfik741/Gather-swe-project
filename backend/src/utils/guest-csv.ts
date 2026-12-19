export const MAX_GUEST_CSV_BYTES = 1024 * 1024;
export const MAX_GUEST_CSV_ROWS = 500;
export const GUEST_IMPORT_HEADERS = ["name", "email", "phone", "group"] as const;

export type GuestCsvIssue = {
  row: number;
  field: string;
  message: string;
};

export class GuestCsvError extends Error {
  constructor(public readonly issues: GuestCsvIssue[]) {
    super("Invalid guest CSV");
    this.name = "GuestCsvError";
  }
}

export type GuestCsvImportRow = {
  row: number;
  name: string;
  email: string | null;
  phone: string | null;
  groupName: string | null;
};

function csvError(row: number, field: string, message: string): never {
  throw new GuestCsvError([{ row, field, message }]);
}

function readCsvRecords(bytes: Uint8Array): string[][] {
  if (bytes.byteLength > MAX_GUEST_CSV_BYTES) {
    csvError(0, "file", "CSV exceeds the 1 MiB limit");
  }

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    csvError(0, "file", "CSV must contain valid UTF-8");
  }

  const records: string[][] = [];
  let cells: string[] = [];
  let field = "";
  let state: "start" | "plain" | "quoted" | "closed" = "start";

  function endField() {
    if (cells.length >= GUEST_IMPORT_HEADERS.length) {
      csvError(records.length + 1, "row", "Expected exactly four columns");
    }
    cells.push(field);
    field = "";
    state = "start";
  }

  function endRecord() {
    endField();
    records.push(cells);
    cells = [];
    if (records.length > MAX_GUEST_CSV_ROWS + 1) {
      csvError(records.length, "file", "CSV exceeds the 500 guest row limit");
    }
  }

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (state === "quoted") {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          state = "closed";
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === ",") {
      endField();
      continue;
    }

    if (ch === "\n" || ch === "\r") {
      if (ch === "\r") {
        if (text[i + 1] !== "\n") {
          csvError(records.length + 1, "row", "Use LF or CRLF line endings");
        }
        i++;
      }
      endRecord();
      continue;
    }

    if (ch === '"') {
      if (state !== "start") {
        csvError(records.length + 1, "row", "Unexpected quote in CSV field");
      }
      state = "quoted";
      continue;
    }

    if (state === "closed") {
      csvError(records.length + 1, "row", "Unexpected characters after quoted CSV field");
    }

    field += ch;
    state = "plain";
  }

  if (state === "quoted") {
    csvError(records.length + 1, "row", "Unclosed quoted field");
  }

  if (cells.length > 0 || state !== "start") {
    endRecord();
  }

  return records;
}

const hasControl = (value: string) => /[\p{Cc}\u2028\u2029]/u.test(value);
const emailPattern = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;
const phonePattern = /^\+?[0-9() .-]+$/;

export function parseGuestCsv(bytes: Uint8Array): GuestCsvImportRow[] {
  const [headers, ...records] = readCsvRecords(bytes);

  if (!headers ||
      headers.length !== GUEST_IMPORT_HEADERS.length ||
      headers.some((header, index) => header !== GUEST_IMPORT_HEADERS[index])) {
    csvError(1, "header", "Expected header: name,email,phone,group");
  }

  if (!records.length) {
    csvError(2, "file", "CSV must contain at least one guest");
  }

  const issues: GuestCsvIssue[] = [];
  const accepted: GuestCsvImportRow[] = [];
  const seen = new Map<string, number>();

  for (const [index, cells] of records.entries()) {
    const row = index + 2;
    const addIssue = (field: string, message: string) => issues.push({ row, field, message });

    if (cells.length !== GUEST_IMPORT_HEADERS.length) {
      addIssue("row", "Expected exactly four columns");
      continue;
    }

    const issueCount = issues.length;
    const [name, email, phone, groupName] = cells.map((value) => value.trim());

    if (!name || name.length > 200 || hasControl(cells[0])) {
      addIssue("name", "Name must contain 1–200 characters without control characters");
    }
    if (hasControl(cells[1]) || (email && (email.length > 254 || !emailPattern.test(email)))) {
      addIssue("email", "Invalid email address");
    }
    if (hasControl(cells[2]) || (phone && (phone.length > 40 || !phonePattern.test(phone) || phone.replace(/\D/g, "").length < 3))) {
      addIssue("phone", "Invalid phone number");
    }
    if (groupName.length > 100 || hasControl(cells[3])) {
      addIssue("group", "Group must contain at most 100 characters without control characters");
    }

    if (issues.length !== issueCount) continue;

    const entry: GuestCsvImportRow = {
      row,
      name,
      email: email || null,
      phone: phone || null,
      groupName: groupName || null
    };
    const key = JSON.stringify([
      entry.name,
      entry.email?.toLowerCase() ?? null,
      entry.phone,
      entry.groupName?.toLowerCase() ?? null
    ]);
    const previous = seen.get(key);

    if (previous !== undefined) {
      addIssue("row", "Duplicate of row " + previous);
      continue;
    }

    seen.set(key, row);
    accepted.push(entry);
  }

  if (issues.length) throw new GuestCsvError(issues);
  return accepted;
}

export type GuestCsvExportRow = {
  name: string;
  email?: string | null;
  phone?: string | null;
  groupName: string | null;
  rsvpStatus: "PENDING" | "ACCEPTED" | "DECLINED";
  checkedInAt: Date | null;
};

export function escapeCsvCell(value: string | null): string {
  let safe = value ?? "";

  if (/^[\p{White_Space}\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]/u.test(safe) ||
      /^[\t\r\n]/.test(safe)) {
    safe = "'" + safe;
  }

  return '"' + safe.replace(/"/g, '""') + '"';
}

export function buildGuestCsv(
  guests: readonly GuestCsvExportRow[],
  options: { includeContacts?: boolean } = {}
): string {
  const includeContacts = options.includeContacts === true;
  const headers = includeContacts
    ? ["name", "email", "phone", "group", "rsvpStatus", "checkedInAt"]
    : ["name", "group", "rsvpStatus", "checkedInAt"];

  const rows = guests.map((guest) => {
    const values = [
      guest.name,
      ...(includeContacts ? [guest.email ?? null, guest.phone ?? null] : []),
      guest.groupName,
      guest.rsvpStatus,
      guest.checkedInAt?.toISOString() ?? null
    ];
    return values.map(escapeCsvCell).join(",");
  });

  return "\uFEFF" + [headers.join(","), ...rows].join("\r\n") + "\r\n";
}
