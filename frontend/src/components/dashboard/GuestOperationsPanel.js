import { useEffect, useRef, useState } from 'react';

import {
  createGuestCsv,
  parseGuestCsv,
  importGuestCsv,
  getAttendanceStatistics,
  markGuestPresent,
  undoGuestCheckIn
} from '../../utils/guestOperations';

import './GuestOperationsPanel.css';

const MAX_FILE_SIZE = 250000;

function OperationFeedback({ feedback }) {
  if (!feedback) {
    return null;
  }

  if (feedback.type === 'error') {
    return (
      <p
        role="alert"
        className="gather-guest-feedback gather-guest-feedback--error"
      >
        {feedback.message}
      </p>
    );
  }

  return (
    <div className="gather-guest-feedback gather-guest-feedback--success">
      <output>{feedback.message}</output>
    </div>
  );
}

function downloadCsv(guests, filename) {
  const blob = new Blob(
    ['\uFEFF', createGuestCsv(guests)],
    {
      type: 'text/csv;charset=utf-8'
    }
  );

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  anchor.href = url;
  anchor.download = filename;

  document.body.appendChild(anchor);

  try {
    anchor.click();
  } finally {
    anchor.remove();

    window.setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );
  }
}

function GuestCsvTransfer({
  eventId,
  guests,
  onGuestsUpdated
}) {
  const [csvText, setCsvText] = useState('');
  const [preview, setPreview] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [reading, setReading] = useState(false);

  const readVersion = useRef(0);

  useEffect(() => {
    return () => {
      readVersion.current += 1;
    };
  }, []);

  function handleTextChange(event) {
    readVersion.current += 1;

    setReading(false);
    setCsvText(event.target.value);
    setPreview(null);
    setFeedback(null);
  }

  async function readFileContents(file, version) {
    try {
      const text = await file.text();

      if (readVersion.current === version) {
        setCsvText(text);
      }
    } catch {
      if (readVersion.current === version) {
        setFeedback({
          type: 'error',
          message: 'Unable to read the selected CSV file.'
        });
      }
    } finally {
      if (readVersion.current === version) {
        setReading(false);
      }
    }
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];

    event.target.value = '';

    if (!file) {
      return;
    }

    const version = ++readVersion.current;

    setPreview(null);
    setFeedback(null);
    setReading(false);
    setCsvText('');

    if (file.size > MAX_FILE_SIZE) {
      setFeedback({
        type: 'error',
        message: 'The CSV file is too large.'
      });

      return;
    }

    setReading(true);

    void readFileContents(file, version);
  }

  function handleValidate(event) {
    event.preventDefault();

    const result = parseGuestCsv(csvText);

    if (!result.success) {
      setPreview(null);

      setFeedback({
        type: 'error',
        message: result.error
      });

      return;
    }

    setPreview(result);
    setFeedback(null);
  }

  function handleImport() {
    if (!preview?.success) {
      return;
    }

    const result = importGuestCsv(
      eventId,
      csvText
    );

    if (!result.success) {
      setFeedback({
        type: 'error',
        message: result.error
      });

      return;
    }

    onGuestsUpdated(result.event);

    setCsvText('');
    setPreview(null);

    setFeedback({
      type: 'success',

      message:
        `${result.importedCount} imported. ` +
        `${result.skippedCount} duplicates skipped.`
    });
  }

  function handleExport(records, filename) {
    try {
      downloadCsv(records, filename);
      setFeedback(null);
    } catch {
      setFeedback({
        type: 'error',
        message: 'Unable to download the CSV file.'
      });
    }
  }

  return (
    <section
      className="gather-guest-panel"
      aria-labelledby="gather-csv-heading"
    >
      <h2 id="gather-csv-heading">
        Import and export
      </h2>

      <p className="gather-operation-description">
        Import fictional guest information using
        a CSV file, or download your current
        demonstration guest list.
      </p>

      <div className="gather-operation-buttons">
        <button
          type="button"
          className="gather-guest-secondary"
          onClick={() =>
            handleExport(
              [],
              'gather-guest-template.csv'
            )
          }
        >
          Download template
        </button>

        <button
          type="button"
          className="gather-guest-primary"
          disabled={guests.length === 0}
          onClick={() =>
            handleExport(
              guests,
              'gather-guests.csv'
            )
          }
        >
          Export guests
        </button>
      </div>

      <form
        className="gather-guest-form"
        onSubmit={handleValidate}
      >
        <div className="gather-guest-field">
          <label htmlFor="gather-csv-file">
            Choose a CSV file
          </label>

          <input
            id="gather-csv-file"
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
          />
        </div>

        {reading && (
          <output>
            Reading the CSV file...
          </output>
        )}

        <div className="gather-guest-field">
          <label htmlFor="gather-csv-text">
            CSV guest information
          </label>

          <textarea
            id="gather-csv-text"
            rows={6}
            value={csvText}
            onChange={handleTextChange}
            placeholder={
              'name,email,group,status\n' +
              'Demo Guest,guest@example.com,Family,Pending'
            }
          />
        </div>

        <div className="gather-operation-buttons">
          <button
            type="submit"
            className="gather-guest-secondary"
            disabled={reading}
          >
            Validate CSV
          </button>

          <button
            type="button"
            className="gather-guest-primary"
            disabled={!preview?.success || reading}
            onClick={handleImport}
          >
            Import guests
          </button>
        </div>
      </form>

      {preview?.success && (
        <div className="gather-csv-preview">
          <output>
            {preview.guests.length}{' '}
            {
              preview.guests.length === 1
                ? 'guest'
                : 'guests'
            } ready to import.
          </output>

          <p>
            {
              preview.guests
                .slice(0, 5)
                .map((guest) => guest.name)
                .join(', ')
            }
          </p>

          {preview.guests.length > 5 && (
            <p>
              And {preview.guests.length - 5} more.
            </p>
          )}
        </div>
      )}

      <OperationFeedback feedback={feedback} />
    </section>
  );
}

function AttendanceGuestRow({
  guest,
  present,
  onCheckIn,
  onUndo
}) {
  return (
    <li className="gather-attendance-guest">
      <div>
        <strong>{guest.name}</strong>

        <span>
          {guest.status} · {guest.group || 'Ungrouped'}
        </span>
      </div>

      {present ? (
        <div className="gather-attendance-actions">
          <span className="gather-attendance-present">
            Present
          </span>

          <button
            type="button"
            className="gather-guest-secondary"
            aria-label={`Undo check-in for ${guest.name}`}
            onClick={() => onUndo(guest.id)}
          >
            Undo
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="gather-guest-secondary"
          aria-label={`Check in ${guest.name}`}
          disabled={guest.status !== 'Confirmed'}
          onClick={() => onCheckIn(guest.id)}
        >
          Check in
        </button>
      )}
    </li>
  );
}

function GuestAttendance({ guests }) {
  const [checkedInIds, setCheckedInIds] =
    useState([]);

  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState(null);

  const statistics = getAttendanceStatistics(
    guests,
    checkedInIds
  );

  const searchTerm = search.trim().toLowerCase();

  const visibleGuests = guests.filter((guest) =>
    [
      guest.name,
      guest.email,
      guest.group
    ].join(' ')
      .toLowerCase()
      .includes(searchTerm)
  );

  function updateAttendance(result, message) {
    if (!result.success) {
      setFeedback({
        type: 'error',
        message: result.error
      });

      return;
    }

    setCheckedInIds(result.checkedInIds);

    setFeedback({
      type: 'success',
      message
    });
  }

  function handleCheckIn(guestId) {
    const result = markGuestPresent(
      guests,
      checkedInIds,
      guestId
    );

    updateAttendance(
      result,
      'Guest marked as present.'
    );
  }

  function handleUndo(guestId) {
    const result = undoGuestCheckIn(
      checkedInIds,
      guestId
    );

    updateAttendance(
      result,
      'Guest check-in reversed.'
    );
  }

  return (
    <section
      className="gather-guest-panel"
      aria-labelledby="gather-attendance-heading"
    >
      <h2 id="gather-attendance-heading">
        Attendance
      </h2>

      <p className="gather-operation-description">
        Demonstration check-ins are temporary
        and reset when this page is reloaded.
        QR verification requires the backend
        check-in service.
      </p>

      <div className="gather-attendance-statistics">
        <div>
          <span>Confirmed</span>
          <strong>{statistics.confirmed}</strong>
        </div>

        <div>
          <span>Present</span>
          <strong>{statistics.present}</strong>
        </div>

        <div>
          <span>Awaiting arrival</span>
          <strong>{statistics.awaiting}</strong>
        </div>
      </div>

      <div className="gather-guest-field">
        <label htmlFor="gather-attendance-search">
          Find a guest for check-in
        </label>

        <input
          id="gather-attendance-search"
          type="search"
          value={search}
          onChange={(event) =>
            setSearch(event.target.value)
          }
          placeholder="Search guests"
        />
      </div>

      <OperationFeedback feedback={feedback} />

      {visibleGuests.length > 0 ? (
        <ul className="gather-attendance-list">
          {visibleGuests.map((guest) => (
            <AttendanceGuestRow
              key={guest.id}
              guest={guest}
              present={
                checkedInIds.includes(guest.id)
              }
              onCheckIn={handleCheckIn}
              onUndo={handleUndo}
            />
          ))}
        </ul>
      ) : (
        <p>No matching guests.</p>
      )}
    </section>
  );
}

function GuestOperationsPanel({
  eventId,
  guests,
  onGuestsUpdated
}) {
  return (
    <div className="gather-guest-operations">
      <GuestCsvTransfer
        eventId={eventId}
        guests={guests}
        onGuestsUpdated={onGuestsUpdated}
      />

      <GuestAttendance guests={guests} />
    </div>
  );
}

export default GuestOperationsPanel;