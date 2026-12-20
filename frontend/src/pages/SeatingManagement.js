import { useId, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import SeatingSharePanel from '../components/SeatingSharePanel';

import {
  getEventById,
  saveEventRecord
} from '../utils/eventCollectionStorage';

import {
  MIN_TABLE_CAPACITY,
  MAX_TABLE_CAPACITY,
  MAX_TABLE_NAME_LENGTH,
  normalizeSeatingPlan,
  getEligibleSeatingGuests,
  saveSeatingTable,
  removeSeatingTable,
  assignGuestToTable,
  unassignGuestFromTable,
  getGuestSeatingTable,
  getUnassignedSeatingGuests,
  getSeatingSummary
} from '../utils/seatingManagement';

import './SeatingManagement.css';

const EMPTY_TABLE = {
  name: '',
  capacity: '8'
};

function SeatingStatistics({ summary }) {
  const statistics = [
    {
      label: 'Total tables',
      value: summary.tableCount,
      theme: 'green'
    },
    {
      label: 'Seated guests',
      value: summary.assignedGuests,
      theme: 'gold'
    },
    {
      label: 'Unassigned guests',
      value: summary.unassignedGuests,
      theme: 'cream'
    },
    {
      label: 'Available seats',
      value: summary.availableSeats,
      theme: 'sage'
    }
  ];

  return (
    <section
      className="gather-seating-statistics"
      aria-label="Seating statistics"
    >
      {statistics.map((item) => (
        <article
          className={`gather-seating-stat gather-seating-stat-${item.theme}`}
          key={item.label}
        >
          <span>{item.label}</span>
          <strong>{item.value}</strong>
        </article>
      ))}
    </section>
  );
}

function SeatingTableForm({
  form,
  editing,
  errors,
  nameRef,
  onChange,
  onSubmit,
  onCancel
}) {
  return (
    <section
      className="gather-seating-panel"
      aria-labelledby="gather-seating-form-heading"
    >
      <div className="gather-seating-panel-heading">
        <h2 id="gather-seating-form-heading">
          {editing ? 'Edit table' : 'Create a table'}
        </h2>

        <p>
          Choose a table name and its seating capacity.
        </p>
      </div>

      <form
        className="gather-seating-form"
        onSubmit={onSubmit}
        noValidate
      >
        <div className="gather-seating-field">
          <label htmlFor="gather-seating-table-name">
            Table name
          </label>

          <input
            ref={nameRef}
            id="gather-seating-table-name"
            type="text"
            value={form.name}
            maxLength={MAX_TABLE_NAME_LENGTH}
            placeholder="e.g. Family Table"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={
              errors.name
                ? 'gather-seating-name-error'
                : undefined
            }
            onChange={(event) =>
              onChange('name', event.target.value)
            }
          />

          {errors.name && (
            <span
              className="gather-seating-field-error"
              id="gather-seating-name-error"
            >
              {errors.name}
            </span>
          )}
        </div>

        <div className="gather-seating-field">
          <label htmlFor="gather-seating-table-capacity">
            Number of seats
          </label>

          <input
            id="gather-seating-table-capacity"
            type="number"
            min={MIN_TABLE_CAPACITY}
            max={MAX_TABLE_CAPACITY}
            step="1"
            value={form.capacity}
            aria-invalid={Boolean(errors.capacity)}
            aria-describedby={
              errors.capacity
                ? 'gather-seating-capacity-error'
                : undefined
            }
            onChange={(event) =>
              onChange('capacity', event.target.value)
            }
          />

          {errors.capacity && (
            <span
              className="gather-seating-field-error"
              id="gather-seating-capacity-error"
            >
              {errors.capacity}
            </span>
          )}
        </div>

        <div className="gather-seating-form-actions">
          <button
            type="submit"
            className="gather-seating-primary"
          >
            {editing ? 'Save changes' : 'Create table'}
          </button>

          {editing && (
            <button
              type="button"
              className="gather-seating-secondary"
              onClick={onCancel}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

function formatGuestOption(guest, plan) {
  const table = getGuestSeatingTable(
    plan,
    guest.id
  );

  const group = guest.group
    ? ` · ${guest.group}`
    : '';

  const assignment = table
    ? ` · ${table.name}`
    : ' · Unassigned';

  return `${guest.name}${group}${assignment}`;
}

function GuestAssignmentForm({
  plan,
  guests,
  selectedGuest,
  selectedTable,
  tableRef,
  onGuestChange,
  onTableChange,
  onSubmit
}) {
  const currentTable = getGuestSeatingTable(
    plan,
    selectedGuest
  );

  return (
    <section
      className="gather-seating-panel"
      aria-labelledby="gather-seating-assignment-heading"
    >
      <div className="gather-seating-panel-heading">
        <h2 id="gather-seating-assignment-heading">
          Assign a guest
        </h2>

        <p>
          Assign a guest to a table or move an existing assignment.
        </p>
      </div>

      <form
        className="gather-seating-form"
        onSubmit={onSubmit}
      >
        <div className="gather-seating-field">
          <label htmlFor="gather-seating-guest">
            Guest
          </label>

          <select
            id="gather-seating-guest"
            value={selectedGuest}
            disabled={!guests.length}
            onChange={(event) =>
              onGuestChange(event.target.value)
            }
          >
            <option value="">
              Select a guest
            </option>

            {guests.map((guest) => (
              <option
                value={guest.id}
                key={guest.id}
              >
                {formatGuestOption(guest, plan)}
              </option>
            ))}
          </select>
        </div>

        <div className="gather-seating-field">
          <label htmlFor="gather-seating-target-table">
            Table
          </label>

          <select
            ref={tableRef}
            id="gather-seating-target-table"
            value={selectedTable}
            disabled={!plan.tables.length}
            onChange={(event) =>
              onTableChange(event.target.value)
            }
          >
            <option value="">
              Select a table
            </option>

            {plan.tables.map((table) => {
              const available =
                table.capacity - table.guestIds.length;

              const isCurrentTable =
                currentTable?.id === table.id;

              return (
                <option
                  key={table.id}
                  value={table.id}
                  disabled={
                    available === 0 &&
                    !isCurrentTable
                  }
                >
                  {table.name} — {available} seats available
                </option>
              );
            })}
          </select>
        </div>

        {currentTable && (
          <p className="gather-seating-current">
            Currently seated at{' '}
            <strong>{currentTable.name}</strong>.
          </p>
        )}

        <button
          type="submit"
          className="gather-seating-primary"
          disabled={!selectedGuest || !selectedTable}
        >
          {currentTable ? 'Move guest' : 'Assign guest'}
        </button>
      </form>
    </section>
  );
}

function SeatingGuest({
  guest,
  tableName,
  onUnassign
}) {
  return (
    <li className="gather-seating-guest">
      <div className="gather-seating-guest-avatar">
        <span aria-hidden="true">
          {Array.from(guest.name.trim())[0]?.toUpperCase()}
        </span>
      </div>

      <div className="gather-seating-guest-details">
        <strong dir="auto">
          {guest.name}
        </strong>

        <span>
          {guest.group || 'No group'} · {guest.status}
        </span>
      </div>

      <button
        type="button"
        className="gather-seating-text-button"
        aria-label={`Unassign ${guest.name} from ${tableName}`}
        onClick={() => onUnassign(guest.id)}
      >
        Unassign
      </button>
    </li>
  );
}

function SeatingTableCard({
  table,
  guestsById,
  pendingRemoval,
  onEdit,
  onRequestRemoval,
  onCancelRemoval,
  onRemove,
  onUnassign
}) {
  const headingId = useId();

  const assignedCount = table.guestIds.length;

  const available =
    table.capacity - assignedCount;

  const percentage = Math.round(
    assignedCount / table.capacity * 100
  );

  return (
    <article
      className="gather-seating-table-card"
      aria-labelledby={headingId}
    >
      <div className="gather-seating-table-header">
        <div>
          <h3 id={headingId} dir="auto">
            {table.name}
          </h3>

          <span>
            {assignedCount} of {table.capacity} seats assigned
          </span>
        </div>

        <span
          className={
            available === 0
              ? 'gather-seating-full'
              : 'gather-seating-available'
          }
        >
          {available === 0
            ? 'Full'
            : `${available} available`}
        </span>
      </div>

      <div className="gather-seating-capacity">
        <progress
          max={table.capacity}
          value={assignedCount}
          aria-label={`Seat occupancy for ${table.name}`}
        />

        <strong>{percentage}%</strong>
      </div>

      <div className="gather-seating-card-guests">
        {assignedCount ? (
          <ul className="gather-seating-guest-list">
            {table.guestIds.map((guestId) => {
              const guest = guestsById.get(guestId);

              return guest ? (
                <SeatingGuest
                  key={guestId}
                  guest={guest}
                  tableName={table.name}
                  onUnassign={onUnassign}
                />
              ) : null;
            })}
          </ul>
        ) : (
          <p className="gather-seating-empty-table">
            No guests assigned yet.
          </p>
        )}
      </div>

      {pendingRemoval ? (
        <div className="gather-seating-confirmation">
          <p>
            Remove this table? Its guests will become unassigned.
          </p>

          <div className="gather-seating-form-actions">
            <button
              type="button"
              className="gather-seating-danger"
              aria-label={`Confirm removal of ${table.name}`}
              onClick={() => onRemove(table.id)}
            >
              Remove table
            </button>

            <button
              type="button"
              className="gather-seating-secondary"
              onClick={onCancelRemoval}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="gather-seating-card-actions">
          <button
            type="button"
            className="gather-seating-secondary"
            aria-label={`Edit ${table.name}`}
            onClick={() => onEdit(table)}
          >
            Edit table
          </button>

          <button
            type="button"
            className="gather-seating-text-button gather-seating-remove"
            aria-label={`Remove ${table.name}`}
            onClick={() => onRequestRemoval(table.id)}
          >
            Remove
          </button>
        </div>
      )}
    </article>
  );
}

function UnassignedGuests({
  guests,
  hasTables,
  onSelect
}) {
  return (
    <section
      className="gather-seating-panel gather-seating-unassigned"
      aria-labelledby="gather-seating-unassigned-heading"
    >
      <div className="gather-seating-panel-heading">
        <h2 id="gather-seating-unassigned-heading">
          Unassigned guests
        </h2>

        <p>
          {guests.length} guests awaiting a seat.
        </p>
      </div>

      {guests.length ? (
        <ul className="gather-seating-guest-list">
          {guests.map((guest) => (
            <li
              className="gather-seating-guest"
              key={guest.id}
            >
              <div className="gather-seating-guest-details">
                <strong dir="auto">{guest.name}</strong>

                <span>
                  {guest.group || 'No group'} · {guest.status}
                </span>
              </div>

              <button
                type="button"
                className="gather-seating-text-button"
                disabled={!hasTables}
                aria-label={`Seat ${guest.name}`}
                onClick={() => onSelect(guest.id)}
              >
                Assign seat
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="gather-seating-empty-table">
          No unassigned guests.
        </p>
      )}
    </section>
  );
}

function SeatingWorkspace({ eventId }) {
  const [result, setResult] = useState(
    () => getEventById(eventId)
  );

  const [tableForm, setTableForm] = useState({
    ...EMPTY_TABLE
  });

  const [editingId, setEditingId] = useState('');
  const [errors, setErrors] = useState({});
  const [selectedGuest, setSelectedGuest] = useState('');
  const [selectedTable, setSelectedTable] = useState('');
  const [pendingRemoval, setPendingRemoval] = useState('');
  const [feedback, setFeedback] = useState(null);

  const tableNameRef = useRef(null);
  const tableSelectRef = useRef(null);

  const record = result.success && result.found
    ? result.event
    : null;

  const guests = getEligibleSeatingGuests(
    record?.guests
  );

  const plan = normalizeSeatingPlan(
    record?.seatingPlan,
    guests
  );

  const summary = getSeatingSummary(plan, guests);

  const guestsById = new Map(
    guests.map((guest) => [
      guest.id.trim(),
      guest
    ])
  );

  const unassignedGuests = getUnassignedSeatingGuests(
    plan,
    guests
  );

  function applyChange(operation, message) {
    const latest = getEventById(eventId);

    if (!latest.success || !latest.found) {
      setResult(latest);

      return {
        success: false
      };
    }

    const latestPlan = normalizeSeatingPlan(
      latest.event.seatingPlan,
      latest.event.guests
    );

    const change = operation(
      latestPlan,
      latest.event.guests
    );

    if (!change.success) {
      setResult(latest);

      setFeedback({
        type: 'error',
        message: change.error
      });

      return change;
    }

    const saved = saveEventRecord({
      ...latest.event,
      seatingPlan: change.plan
    });

    if (!saved.success) {
      setFeedback({
        type: 'error',
        message:
          saved.error || 'Unable to save your seating plan.'
      });

      return {
        success: false
      };
    }

    setResult({
      success: true,
      found: true,
      event: saved.event
    });

    setFeedback({
      type: 'success',
      message
    });

    return {
      success: true
    };
  }

  function resetTableForm() {
    setTableForm({
      ...EMPTY_TABLE
    });

    setEditingId('');
    setErrors({});
  }

  function handleTableChange(field, value) {
    setTableForm((previous) => ({
      ...previous,
      [field]: value
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined
    }));
  }

  function handleTableSubmit(event) {
    event.preventDefault();

    const change = applyChange(
      (currentPlan) =>
        saveSeatingTable(
          currentPlan,
          tableForm,
          editingId
        ),
      editingId
        ? 'Table updated successfully.'
        : 'Table created successfully.'
    );

    if (change.success) {
      resetTableForm();
    } else {
      setErrors(change.errors || {});
    }
  }

  function handleEdit(table) {
    setEditingId(table.id);

    setTableForm({
      name: table.name,
      capacity: String(table.capacity)
    });

    setErrors({});
    setPendingRemoval('');

    tableNameRef.current?.focus();
  }

  function handleRemove(tableId) {
    const change = applyChange(
      (currentPlan) =>
        removeSeatingTable(
          currentPlan,
          tableId
        ),
      'Table removed successfully.'
    );

    if (change.success) {
      setPendingRemoval('');

      if (selectedTable === tableId) {
        setSelectedTable('');
      }

      if (editingId === tableId) {
        resetTableForm();
      }
    }
  }

  function handleGuestChange(guestId) {
    setSelectedGuest(guestId);
    setSelectedTable('');
  }

  function handleSelectUnassigned(guestId) {
    handleGuestChange(guestId);
    tableSelectRef.current?.focus();
  }

  function handleAssignment(event) {
    event.preventDefault();

    const change = applyChange(
      (currentPlan, currentGuests) =>
        assignGuestToTable(
          currentPlan,
          currentGuests,
          selectedGuest,
          selectedTable
        ),
      'Guest seating updated successfully.'
    );

    if (change.success) {
      setSelectedGuest('');
      setSelectedTable('');
    }
  }

  function handleUnassign(guestId) {
    applyChange(
      (currentPlan) =>
        unassignGuestFromTable(
          currentPlan,
          guestId
        ),
      'Guest is now unassigned.'
    );
  }

  if (!record) {
    return (
      <section className="gather-seating-panel">
        <h1>Seating plan unavailable</h1>

        <p role="alert">
          {result.error ||
            'The requested event could not be found.'}
        </p>

        <button
          type="button"
          className="gather-seating-secondary"
          onClick={() =>
            setResult(getEventById(eventId))
          }
        >
          Try again
        </button>
      </section>
    );
  }

  return (
    <>
      <header className="gather-seating-heading">
        <div>
          <h1>Seating management</h1>

          <p
            className="gather-seating-event-name"
            dir="auto"
          >
            {record.event.title || 'Untitled Event'}
          </p>
        </div>

        <Link
          className="gather-seating-secondary"
          to={`/my-events/${encodeURIComponent(eventId)}/guests`}
        >
          Manage guests
        </Link>
      </header>

      <SeatingStatistics summary={summary} />

      {feedback?.type === 'error' && (
        <p
          className="gather-seating-feedback gather-seating-feedback-error"
          role="alert"
        >
          {feedback.message}
        </p>
      )}

      {feedback?.type === 'success' && (
        <output className="gather-seating-feedback gather-seating-feedback-success">
          {feedback.message}
        </output>
      )}

      <div className="gather-seating-controls">
        <SeatingTableForm
          form={tableForm}
          editing={Boolean(editingId)}
          errors={errors}
          nameRef={tableNameRef}
          onChange={handleTableChange}
          onSubmit={handleTableSubmit}
          onCancel={resetTableForm}
        />

        <GuestAssignmentForm
          plan={plan}
          guests={guests}
          selectedGuest={selectedGuest}
          selectedTable={selectedTable}
          tableRef={tableSelectRef}
          onGuestChange={handleGuestChange}
          onTableChange={setSelectedTable}
          onSubmit={handleAssignment}
        />
      </div>

      <div className="gather-seating-layout">
        <section
          className="gather-seating-tables"
          aria-labelledby="gather-seating-tables-heading"
        >
          <div className="gather-seating-section-heading">
            <div>
              <h2 id="gather-seating-tables-heading">
                Your seating plan
              </h2>

              <p>
                {summary.assignedGuests} of{' '}
                {summary.eligibleGuests} eligible guests seated.
              </p>
            </div>

            <span>
              {summary.totalCapacity} total seats
            </span>
          </div>

          {plan.tables.length ? (
            <div className="gather-seating-table-grid">
              {plan.tables.map((table) => (
                <SeatingTableCard
                  key={table.id}
                  table={table}
                  guestsById={guestsById}
                  pendingRemoval={pendingRemoval === table.id}
                  onEdit={handleEdit}
                  onRequestRemoval={setPendingRemoval}
                  onCancelRemoval={() =>
                    setPendingRemoval('')
                  }
                  onRemove={handleRemove}
                  onUnassign={handleUnassign}
                />
              ))}
            </div>
          ) : (
            <div className="gather-seating-panel gather-seating-empty">
              <h3>No tables yet</h3>

              <p>
                Create your first table to start seating guests.
              </p>
            </div>
          )}
        </section>

        <UnassignedGuests
          guests={unassignedGuests}
          hasTables={Boolean(plan.tables.length)}
          onSelect={handleSelectUnassigned}
        />
      </div>

      <SeatingSharePanel
        eventTitle={record.event.title}
        plan={plan}
        summary={summary}
        guestsById={guestsById}
      />
    </>
  );
}

function SeatingManagement() {
  const { eventId } = useParams();

  return (
    <div className="gather-seating-page">
      <Navbar />

      <main className="gather-seating-main">
        <Link
          to="/my-events"
          className="gather-seating-back"
        >
          Back to My Events
        </Link>

        <SeatingWorkspace
          key={eventId}
          eventId={eventId}
        />
      </main>

      <Footer />
    </div>
  );
}

export default SeatingManagement;