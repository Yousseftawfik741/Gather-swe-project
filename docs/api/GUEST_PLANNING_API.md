# Gather — Guest planning, invitation, attendance and checklist API

Date: 19 December 2026. This is the contract for the locally tested Day 3 backend implementation. Paths are relative to `/api`. Owners authenticate using the existing HttpOnly cookie; use `credentials: "include"` for cross-origin frontend requests. Public invitation endpoints require no account. All IDs are UUID strings. JSON successes use `{ "success": true, "data": ... }`; failures use `{ "success": false, "message": "...", "errors": ... }` when validation details are available. Credentials never belong in URL paths/query parameters or logs.

## Event and draft planning

The following routes support either parent prefix `/events/:id` or `/event-drafts/:id`. Completed drafts may expose transferred planning details as historical reads; they cannot be modified. Events in CANCELLED or COMPLETED state are read-only. Reads do not implicitly create planning records.

| Method | Suffix | Input | Success |
| --- | --- | --- | --- |
| GET | /guest-groups | optional includeArchived=true/false | 200 array |
| POST | /guest-groups | name | 201 group |
| PATCH | /guest-groups/:groupId | name | 200 group |
| DELETE | /guest-groups/:groupId | none | 200 archived group; 409 if active guests remain |
| GET | /guests | optional includeArchived, groupId, rsvpStatus, search, page, limit | 200 {guests,total,page,limit} |
| POST | /guests | name, optional email, phone, groupId | 201 guest |
| GET | /guests/:guestId | none | 200 guest |
| PATCH | /guests/:guestId | nonempty subset of create fields | 200 guest |
| DELETE | /guests/:guestId | none | 200 archived guest; 409 if checked in |
| GET | /guests/stats | none | 200 counts |
| POST | /guests/import | raw text/csv UTF-8 | 201 {importedCount} |
| GET | /guests/export | optional includeContacts=true/false | 200 text/csv attachment |
| GET | /checklist | optional includeArchived=true/false | 200 array |
| GET | /checklist/progress | none | 200 {total,completed,remaining,percentage} |
| POST | /checklist/initialize | {} | 200 {initializedCount,tasks} |
| POST | /checklist | title, optional description, dueAt, position | 201 task |
| PATCH | /checklist/:taskId | nonempty subset of task fields, optional completed:boolean | 200 task |
| DELETE | /checklist/:taskId | none | 200 archived task |

Group names are trimmed 1–100 characters and unique case-insensitively among active groups on the same list. Guest names are trimmed 1–200 chars; email is optional nullable validated email max 254; phone optional nullable max 40 with optional + and digits, parentheses, dots, whitespace or hyphens. Group selection may be null, otherwise it must reference an active group within the same planning list. Pagination defaults page 1, limit 50; page max 100000, limit max 100. Search matches guest names, case-insensitively. RSVP statuses PENDING, ACCEPTED, DECLINED are server-controlled. Guest responses contain id, name, email, phone, groupId, group{id,name,archivedAt}, rsvpStatus, archivedAt, createdAt, updatedAt, checkIn{checkedInAt}|null; no raw token or digest. Guest stats contain plannedGuestCount, total, groupCount, pending, accepted, declined, checkedIn.

Task titles trimmed 1–200, descriptions optional nullable 1–1000, dueAt optional ISO datetime with offset or null, position optional integer 0–2147483647. Backend sets completedAt when completed=true, clears it for false. Template initialization is idempotent; archived template keys prevent recreation. Active only progress; zero tasks gives 0%. Event guestCount accepts nullable integer 0–2147483647, and completed draft transfer preserves this count and existing guest/group/task identifiers.

CSV import header must be exactly `name,email,phone,group` in that order. UTF-8 BOM optional; CRLF or LF; quoted commas and quotes supported; group refers to an existing active group name; no auto-creation. 1 MiB maximum and up to 500 data rows. All rows validated before inserts in an atomic transaction; exact normalized batch duplicate rejected. Existing guests not merged. Export defaults to active guest name, group, RSVP and check-in timestamp; contacts only with explicit includeContacts=true. Never exports token fields. Spreadsheet formula prefixes are neutralized. CSV imports may return 413 or 415 in addition to 400 on invalid rows.

## Invitations and RSVP

All owner routes below use the real event prefix `/events/:id`; they are not mounted for drafts.

| Method | Path | Input | Success |
| --- | --- | --- | --- |
| POST | /events/:id/guests/:guestId/invitations | {} | 201 invitation plus raw token |
| GET | /events/:id/guests/:guestId/invitations | none | 200 redacted invitation history |
| POST | /events/:id/guests/:guestId/invitations/:invitationId/revoke | {} | 200 invitation state |
| POST | /guest-invitations/details | {token} | 200 minimal public details |
| POST | /guest-invitations/respond | {token,response} | 200 minimal public details after RSVP |

Owner response invitation fields: id, guestId, status, createdAt, expiresAt, respondedAt, revokedAt; issue response adds token once. History does not expose digest or raw token. Token strings must match 43 base64url characters. Response is ACCEPTED or DECLINED. Public details include guestName,eventTitle,startDate,endDate,timeZone,rsvpStatus,expiresAt, without contact details. Invalid/expired/revoked/superseded credentials receive generic 404; malformed input 400; conflicting terminal responses 409. Identical repeated current RSVP within validity returns 200. Reissue resets RSVP to PENDING, clears QR and invalidates old credentials. Checked-in guests cannot receive another invitation. Expired pending invitations are displayed as EXPIRED; reissue/revoke persists the transition. No account is required for guest RSVP.

Default invitation expiry: min(issuance+7 days, event deadline). Deadline equals event end+24 hours, or event start+48 hours if end absent. Public rate limit 60 requests/min/IP/process; 429 includes Retry-After. No automatic email or SMS sent; authorized owner shares the credential via the eventual frontend workflow. The frontend should transport the opaque credential without placing it in server request URL or logs.

## QR and attendance

| Method | Path | Input | Success |
| --- | --- | --- | --- |
| POST | /events/:id/guests/:guestId/qr | {} | 201 {guestId,token,issuedAt,expiresAt} |
| POST | /events/:id/check-ins | {token} | 201 {id,guestId,checkedInAt,guestName} |
| GET | /events/:id/check-ins | none | 200 attendance history array |

Only an active accepted guest on a real non-finalized event may receive a credential. QR code rendering and scanning is frontend work; the backend returns the opaque string to render. Its digest is stored; reissue rotates it. Expiry is the event deadline. The scan must belong to the event, be unexpired and represent an active accepted guest. Owner-only, never guest self check-in. Duplicate scans return 409; invalid/expired/wrong-event tokens return 404. One check-in per guest is enforced with a unique index. History includes id, guestId, checkedInAt, recordedById and guest{name}. Check-in is immutable in this released scope.

## Event summary

GET `/events/:id/export` — owner-only JSON response with event metadata, budget object (same calculations as GET /events/:id/budget), bookings (price strings, currency, status, schedule and resource IDs), guest counts, attendance (guestId, guestName, checkedInAt), checklist progress and active tasks. No contact fields or credentials. A serializable read keeps financial and attendance totals consistent. This endpoint returns JSON, not a PDF.

## Common status and privacy

401 authentication required, 404 resource not found/not owned, 400 malformed parameters or bodies, 409 conflicting state, 413 oversized CSV, 415 unsupported CSV content type, 429 public rate limit, 500 generic failure. Owner and public payloads use no-store; token operations also set Pragma no-cache and Referrer-Policy no-referrer. Do not log or persist raw credentials in browser storage. Public rate limiting is per process; proxy/distributed policy requires deployment coordination. Existing EventMember collaboration invitations remain separate. Frontend integration and shared deployment were not included in the isolated backend test result.
