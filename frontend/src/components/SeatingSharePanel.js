import { useId, useState } from 'react';

import {
  createSeatingPlanImage
} from '../utils/seatingPlanImage';

import './SeatingSharePanel.css';

const RECIPIENTS = {
  venue: 'Venue provider',
  planner: 'Event planner'
};

function cleanText(value) {
  return Array.from(String(value ?? ''))
    .map((character) => {
      const code = character.codePointAt(0);

      return code < 32 || code === 127
        ? ' '
        : character;
    })
    .join('')
    .trim();
}

export function createSeatingShareData({
  eventTitle,
  plan,
  summary,
  guestsById,
  recipient,
  recipientName,
  includeNames
}) {
  const showNames =
    recipient === 'planner' && includeNames;

  return {
    eventTitle: cleanText(eventTitle) || 'Untitled Event',
    recipient: RECIPIENTS[recipient],
    recipientName: cleanText(recipientName),
    tableCount: summary.tableCount,
    totalCapacity: summary.totalCapacity,
    assignedGuests: summary.assignedGuests,
    unassignedGuests: summary.unassignedGuests,
    availableSeats: summary.availableSeats,
    showNames,
    tables: plan.tables.map((table) => ({
      id: table.id,
      name: cleanText(table.name),
      capacity: table.capacity,
      assigned: table.guestIds.length,
      available:
        table.capacity - table.guestIds.length,
      guestNames: showNames
        ? table.guestIds
            .map((id) =>
              cleanText(guestsById.get(id)?.name)
            )
            .filter(Boolean)
        : []
    }))
  };
}

export function createSeatingShareText(data) {
  const lines = [
    'GATHER SEATING PLAN',
    '',
    `Event: ${data.eventTitle}`,
    `Prepared for: ${data.recipient}`,
    ...(data.recipientName
      ? [`Recipient: ${data.recipientName}`]
      : []),
    '',
    `Total tables: ${data.tableCount}`,
    `Total seats: ${data.totalCapacity}`,
    `Assigned guests: ${data.assignedGuests}`,
    `Unassigned guests: ${data.unassignedGuests}`,
    `Available seats: ${data.availableSeats}`,
    '',
    'TABLE ARRANGEMENTS',
    ''
  ];

  data.tables.forEach((table) => {
    lines.push(
      `Table: ${table.name}`,
      `Capacity: ${table.capacity}`,
      `Assigned: ${table.assigned}`,
      `Available: ${table.available}`
    );

    if (data.showNames) {
      lines.push(
        `Assigned guest names: ${
          table.guestNames.join(', ') || 'None'
        }`
      );
    }

    lines.push('');
  });

  return lines.join('\n');
}

function SeatingSharePanel({
  eventTitle,
  plan,
  summary,
  guestsById
}) {
  const id = useId();

  const [recipient, setRecipient] = useState('venue');
  const [recipientName, setRecipientName] = useState('');
  const [includeNames, setIncludeNames] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const data = createSeatingShareData({
    eventTitle,
    plan,
    summary,
    guestsById,
    recipient,
    recipientName,
    includeNames
  });

  function handleRecipientChange(value) {
    setRecipient(value);
    setRecipientName('');
    setIncludeNames(false);
    setFeedback(null);
  }

  async function handleDownload() {
    if (!data.tables.length || isDownloading) {
      return;
    }

    setIsDownloading(true);
    setFeedback(null);

    let url;
    let anchor;

    try {
      const file = await createSeatingPlanImage(data);

      url = window.URL.createObjectURL(file);

      anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'Gather-seating-plan.png';

      document.body.appendChild(anchor);
      anchor.click();

      setFeedback({
        type: 'success',
        message:
          'Image download started. You can send it to your selected recipient manually.'
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error instanceof RangeError
          ? 'The seating plan is too large for a single image.'
          : 'The seating plan could not be downloaded. Please try again.'
      });
    } finally {
      anchor?.remove();

      if (url) {
        const downloadUrl = url;

        window.setTimeout(() => {
          window.URL.revokeObjectURL(downloadUrl);
        }, 1000);
      }

      setIsDownloading(false);
    }
  }

  return (
    <section
      className="gather-seating-panel gather-seating-share"
      aria-labelledby={`${id}-heading`}
    >
      <div className="gather-seating-panel-heading">
        <h2 id={`${id}-heading`}>
          Share seating plan
        </h2>

        <p>
          Prepare a seating plan to coordinate with your venue
          provider or event planner.
        </p>
      </div>

      <div className="gather-seating-share-recipients">
        <div>
          <h3>Venue provider</h3>
          <p>
            Receives table capacities, occupancy and available
            seats to prepare the venue.
          </p>
        </div>

        <div>
          <h3>Event planner</h3>
          <p>
            Receives seating arrangements and, when authorized,
            assigned guest names.
          </p>
        </div>
      </div>

      <div className="gather-seating-share-fields">
        <div className="gather-seating-field">
          <label htmlFor={`${id}-recipient`}>
            Prepare plan for
          </label>

          <select
            id={`${id}-recipient`}
            value={recipient}
            disabled={isDownloading}
            onChange={(event) =>
              handleRecipientChange(event.target.value)
            }
          >
            <option value="venue">
              Venue provider
            </option>

            <option value="planner">
              Event planner
            </option>
          </select>
        </div>

        <div className="gather-seating-field">
          <label htmlFor={`${id}-name`}>
            Recipient name (optional)
          </label>

          <input
            id={`${id}-name`}
            type="text"
            maxLength={120}
            value={recipientName}
            disabled={isDownloading}
            placeholder="Enter recipient name"
            onChange={(event) => {
              setRecipientName(event.target.value);
              setFeedback(null);
            }}
          />
        </div>
      </div>

      {recipient === 'planner' && (
        <div className="gather-seating-share-privacy">
          <input
            id={`${id}-privacy`}
            type="checkbox"
            checked={includeNames}
            disabled={isDownloading}
            aria-describedby={`${id}-privacy-description`}
            onChange={(event) => {
              setIncludeNames(event.target.checked);
              setFeedback(null);
            }}
          />

          <div>
            <label htmlFor={`${id}-privacy`}>
              Include assigned guest names
            </label>

            <small id={`${id}-privacy-description`}>
              Enable this only if the event planner is
              authorized to receive guest names.
            </small>
          </div>
        </div>
      )}

      <p className="gather-seating-share-note">
        For privacy, guest email addresses and contact details
        are never included.
      </p>

      <div className="gather-seating-share-actions">
        <button
          type="button"
          className="gather-seating-secondary"
          aria-expanded={showPreview}
          aria-controls={`${id}-preview`}
          onClick={() =>
            setShowPreview((previous) => !previous)
          }
        >
          {showPreview ? 'Hide preview' : 'Preview seating plan'}
        </button>

        <button
          type="button"
          className="gather-seating-primary"
          disabled={!data.tables.length || isDownloading}
          onClick={handleDownload}
        >
          {isDownloading
            ? 'Preparing image...'
            : 'Download seating plan (PNG)'}
        </button>
      </div>

      {!data.tables.length && (
        <p className="gather-seating-share-note">
          Create at least one table to download your seating plan.
        </p>
      )}

      <div id={`${id}-preview`} hidden={!showPreview}>
        {showPreview && (
          <div className="gather-seating-share-preview">
            <h3>Seating plan preview</h3>

            <p>
              Prepared for: {data.recipient}
              {data.recipientName
                ? ` — ${data.recipientName}`
                : ''}
            </p>

            <dl className="gather-seating-share-summary">
              <div>
                <dt>Tables</dt>
                <dd>{data.tableCount}</dd>
              </div>

              <div>
                <dt>Capacity</dt>
                <dd>{data.totalCapacity}</dd>
              </div>

              <div>
                <dt>Assigned</dt>
                <dd>{data.assignedGuests}</dd>
              </div>

              <div>
                <dt>Unassigned</dt>
                <dd>{data.unassignedGuests}</dd>
              </div>

              <div>
                <dt>Available</dt>
                <dd>{data.availableSeats}</dd>
              </div>
            </dl>

            {data.tables.length ? (
              <div className="gather-seating-share-table-wrapper">
                <table className="gather-seating-share-table">
                  <caption>Table arrangements</caption>

                  <thead>
                    <tr>
                      <th scope="col">Table</th>
                      <th scope="col">Capacity</th>
                      <th scope="col">Assigned</th>
                      <th scope="col">Available</th>

                      {data.showNames && (
                        <th scope="col">Guest names</th>
                      )}
                    </tr>
                  </thead>

                  <tbody>
                    {data.tables.map((table) => (
                      <tr key={table.id}>
                        <th scope="row">{table.name}</th>
                        <td>{table.capacity}</td>
                        <td>{table.assigned}</td>
                        <td>{table.available}</td>

                        {data.showNames && (
                          <td>
                            {table.guestNames.join(', ') ||
                              'None'}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="gather-seating-empty-table">
                No tables available to export.
              </p>
            )}
          </div>
        )}
      </div>

      {feedback?.type === 'success' && (
        <output
          className="gather-seating-feedback gather-seating-feedback-success"
        >
          {feedback.message}
        </output>
      )}

      {feedback?.type === 'error' && (
        <p
          className="gather-seating-feedback gather-seating-feedback-error"
          role="alert"
        >
          {feedback.message}
        </p>
      )}

      <p className="gather-seating-share-note">
        Download your seating plan to share it manually
        with your selected recipient.
      </p>
    </section>
  );
}

export default SeatingSharePanel;