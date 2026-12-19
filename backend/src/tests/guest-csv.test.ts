import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildGuestCsv,
  escapeCsvCell,
  GuestCsvError,
  MAX_GUEST_CSV_BYTES,
  MAX_GUEST_CSV_ROWS,
  parseGuestCsv
} from "../utils/guest-csv";

const header = "name,email,phone,group\r\n";
const parse = (value: string) => parseGuestCsv(Buffer.from(value, "utf8"));

function assertCsvError(value: string, row: number, field: string) {
  assert.throws(() => parse(value), (error: unknown) =>
    error instanceof GuestCsvError &&
    error.issues.some((issue) => issue.row === row && issue.field === field)
  );
}

test("imports UTF-8 BOM, CRLF, commas and escaped quotes", () => {
  assert.deepEqual(parse('\uFEFF' + header + '"ياسمين, ""Yasmin""",yasmin@example.com,+201234567890,Family\r\n'), [{
    row: 2,
    name: 'ياسمين, "Yasmin"',
    email: "yasmin@example.com",
    phone: "+201234567890",
    groupName: "Family"
  }]);
});

test("accepts LF, trims fields and maps blank optional fields to null", () => {
  assert.deepEqual(parse("name,email,phone,group\n  Yasmin  ,,,  "), [{
    row: 2,
    name: "Yasmin",
    email: null,
    phone: null,
    groupName: null
  }]);
});

test("rejects missing, repeated, reordered and additional headers", () => {
  for (const invalid of [
    "",
    "name,email,group,phone\nYasmin,,,",
    "name,email,email,group\nYasmin,,,",
    "name,email,phone\nYasmin,,",
    "name,email,phone,group,status\nYasmin,,,,"
  ]) {
    assertCsvError(invalid, 1, invalid.includes("status") ? "row" : "header");
  }
});

test("rejects empty imports, blank rows and incorrect column counts", () => {
  assertCsvError(header, 2, "file");
  assertCsvError(header + "\r\n", 2, "row");
  assertCsvError(header + "Yasmin,,", 2, "row");
  assertCsvError(header + "Yasmin,,,,", 2, "row");
});

test("rejects malformed quote sequences and unsupported record endings", () => {
  assertCsvError(header + '"Yasmin,,,', 2, "row");
  assertCsvError(header + 'Yas"min,,,', 2, "row");
  assertCsvError(header + '"Yasmin"x,,,', 2, "row");
  assertCsvError(header + "Yasmin,,,\r", 2, "row");
});

test("collects field errors for multiple rows before returning any data", () => {
  const csv = header + ",bad-email,nope,\r\n" + "X".repeat(201) + ",,," + "G".repeat(101);
  assert.throws(() => parse(csv), (error: unknown) => {
    assert.ok(error instanceof GuestCsvError);
    assert.deepEqual(error.issues.map(({ row, field }) => [row, field]), [
      [2, "name"], [2, "email"], [2, "phone"], [3, "name"], [3, "group"]
    ]);
    return true;
  });
});

test("rejects embedded record newlines and control characters in guest fields", () => {
  assertCsvError(header + '"Yas\nmin",,,', 2, "name");
  assertCsvError(header + 'Yasmin,"\t",,', 2, "email");
  assertCsvError(header + "Yasmin,,\u0000,", 2, "phone");
  assertCsvError(header + 'Yasmin,,,"Group\r\nName"', 2, "group");
});

test("rejects exact normalized batch duplicates but allows shared household contacts", () => {
  assertCsvError(header + "Yasmin,A@example.com,+201234567890,Family\r\nYasmin,a@example.com,+201234567890,family", 3, "row");
  assert.equal(parse(header + "Yasmin,a@example.com,+201234567890,Family\r\nOther,a@example.com,+201234567890,Family").length, 2);
});

test("accepts 500 rows and rejects 501", () => {
  const records = Array.from({ length: MAX_GUEST_CSV_ROWS }, (_, i) => "Guest " + i + ",,,");
  assert.equal(parse(header + records.join("\n")).length, MAX_GUEST_CSV_ROWS);
  assertCsvError(header + [...records, "Last,,,"].join("\n"), 502, "file");
});

test("rejects oversized byte content and malformed UTF-8", () => {
  assert.throws(() => parseGuestCsv(Buffer.alloc(MAX_GUEST_CSV_BYTES + 1)), GuestCsvError);
  assert.throws(() => parseGuestCsv(Buffer.from([0xc3, 0x28])), GuestCsvError);
});

test("quotes CSV values and prevents formula execution including hidden prefixes", () => {
  assert.equal(escapeCsvCell('Guest, "A"'), '"Guest, ""A"""');
  assert.equal(escapeCsvCell(null), '""');
  for (const value of ["=1+1", "+20123456", "-1", "@SUM(A1)", " \t=10", "\u0000@x", "\uFEFF+1", "＝1", "\nplain"]) {
    assert.equal(escapeCsvCell(value), '"\'' + value + '"');
  }
  assert.equal(escapeCsvCell("Alice"), '"Alice"');
});

test("exports a minimal allowlist and never serializes credential or contact fields by default", () => {
  const record = {
    name: "=Guest",
    email: "guest@example.com",
    phone: "+201234567890",
    groupName: "Family",
    rsvpStatus: "ACCEPTED" as const,
    checkedInAt: new Date("2032-07-15T10:00:00.000Z"),
    qrTokenHash: "secret-hash",
    token: "secret-token"
  };
  const exportText = buildGuestCsv([record]);
  assert.equal(exportText, "\uFEFFname,group,rsvpStatus,checkedInAt\r\n" +
    '"\'=Guest","Family","ACCEPTED","2032-07-15T10:00:00.000Z"\r\n');
  assert.ok(!exportText.includes("secret"));
  const contacts = buildGuestCsv([record], { includeContacts: true });
  assert.ok(contacts.includes("guest@example.com"));
  assert.ok(contacts.includes('"\'+201234567890"'));
  assert.ok(!contacts.includes("secret"));
});

test("exports empty guest lists with headers only", () => {
  assert.equal(buildGuestCsv([]), "\uFEFFname,group,rsvpStatus,checkedInAt\r\n");
});
