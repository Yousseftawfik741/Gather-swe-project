
import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import GuestOperationsPanel from
  '../components/dashboard/GuestOperationsPanel';

import { getEventById } from '../utils/eventCollectionStorage';

import {
  EMPTY_GUEST,
  GUEST_STATUSES,
  getGuestStatistics,
  getGuestGroups,
  filterGuests,
  saveGuest,
  removeGuest,
  renameGuestGroup
} from '../utils/guestManagement';

import './GuestManagement.css';

const DEFAULT_FILTERS = {
  search: '',
  status: 'All',
  group: ''
};

const WORKSPACE_SECTIONS = [
  { id: 'guests', label: 'Guests' },
  { id: 'invitations', label: 'Invitations' },
  { id: 'attendance', label: 'Check-in' },
  { id: 'transfer', label: 'Import & export' }
];

function GuestWorkspaceNavigation({
  activeSection,
  onChange
}) {
  return (
    <nav
      className="gather-guest-navigation"
      aria-label="Guest management sections"
    >
      {WORKSPACE_SECTIONS.map((section) => (
        <button
          key={section.id}
          type="button"
          className={
            activeSection === section.id
              ? 'gather-guest-tab gather-guest-tab--active'
              : 'gather-guest-tab'
          }
          aria-pressed={activeSection === section.id}
          aria-controls={`gather-guest-section-${section.id}`}
          onClick={() => onChange(section.id)}
        >
          {section.label}
        </button>
      ))}
    </nav>
  );
}

function GuestStatistics({ guests }) {
  const statistics = getGuestStatistics(guests);

  const items = [
    {
      label: 'Total guests',
      value: statistics.total,
      type: 'total'
    },
    {
      label: 'Confirmed',
      value: statistics.confirmed,
      type: 'confirmed'
    },
    {
      label: 'Awaiting response',
      value: statistics.pending,
      type: 'pending'
    },
    {
      label: 'Declined',
      value: statistics.declined,
      type: 'declined'
    }
  ];

  return (
    <section
      className="gather-guest-statistics"
      aria-label="Guest statistics"
    >
      {items.map((item) => (
        <article
          key={item.type}
          className={`gather-guest-stat gather-guest-stat--${item.type}`}
        >
          <span>{item.label}</span>
          <strong>{item.value}</strong>
        </article>
      ))}
    </section>
  );
}

function GuestFeedback({ feedback }) {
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

function GuestForm({
  guest,
  editing,
  groups,
  inputRef,
  onChange,
  onSubmit,
  onCancel
}) {
  function updateField(event) {
    const { name, value } = event.target;

    onChange({
      ...guest,
      [name]: value
    });
  }

  return (
    <section
      className="gather-guest-panel gather-guest-add-panel"
      aria-labelledby="gather-guest-form-heading"
    >
      <h2 id="gather-guest-form-heading">
        {editing ? 'Edit guest' : 'Add a guest'}
      </h2>

      <form
        className="gather-guest-form"
        onSubmit={onSubmit}
        noValidate
      >
        <div className="gather-guest-field">
          <label htmlFor="gather-guest-name">
            Guest name
          </label>

          <input
            ref={inputRef}
            id="gather-guest-name"
            name="name"
            value={guest.name}
            onChange={updateField}
            placeholder="Enter a guest name"
            maxLength={100}
            required
          />
        </div>

        <div className="gather-guest-field">
          <label htmlFor="gather-guest-email">
            Email address (optional)
          </label>

          <input
            id="gather-guest-email"
            name="email"
            type="email"
            value={guest.email}
            onChange={updateField}
            placeholder="guest@example.com"
            maxLength={254}
          />
        </div>

        <div className="gather-guest-field">
          <label htmlFor="gather-guest-group">
            Guest group (optional)
          </label>

          <input
            id="gather-guest-group"
            name="group"
            list="gather-guest-group-options"
            value={guest.group}
            onChange={updateField}
            placeholder="Family, friends, colleagues..."
            maxLength={80}
          />

          <datalist id="gather-guest-group-options">
            {groups.map((group) => (
              <option key={group} value={group} />
            ))}
          </datalist>
        </div>

        <div className="gather-guest-field">
          <label htmlFor="gather-guest-status">
            RSVP status
          </label>

          <select
            id="gather-guest-status"
            name="status"
            value={guest.status}
            onChange={updateField}
          >
            {GUEST_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        <div className="gather-guest-form-actions">
          <button
            type="submit"
            className="gather-guest-primary"
          >
            {editing ? 'Save changes' : 'Add guest'}
          </button>

          {editing && (
            <button
              type="button"
              className="gather-guest-secondary"
              onClick={onCancel}
            >
              Cancel editing
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

function GuestFilters({
  filters,
  groups,
  onChange
}) {
  function updateFilter(event) {
    const { name, value } = event.target;

    onChange({
      ...filters,
      [name]: value
    });
  }

  return (
    <div className="gather-guest-filters">
      <div className="gather-guest-field">
        <label htmlFor="gather-guest-search">
          Search guests
        </label>

        <input
          id="gather-guest-search"
          name="search"
          type="search"
          value={filters.search}
          onChange={updateFilter}
          placeholder="Name, email or group"
        />
      </div>

      <div className="gather-guest-field">
        <label htmlFor="gather-guest-filter-status">
          RSVP
        </label>

        <select
          id="gather-guest-filter-status"
          name="status"
          value={filters.status}
          onChange={updateFilter}
        >
          <option value="">
            All statuses
          </option>

          {GUEST_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      <div className="gather-guest-field">
        <label htmlFor="gather-guest-filter-group">
          Group
        </label>

        <select
          id="gather-guest-filter-group"
          name="group"
          value={filters.group}
          onChange={updateFilter}
        >
          <option value="">
            All groups
          </option>

          {groups.map((group) => (
            <option key={group} value={group}>
              {group}
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        className="gather-guest-secondary"
        onClick={() => onChange({
          ...DEFAULT_FILTERS
        })}
      >
        Reset
      </button>
    </div>
  );
}

function GuestGroupManager({
  groups,
  guests,
  onRename
}) {
  const [currentGroup, setCurrentGroup] =
    useState('');

  const [newGroup, setNewGroup] =
    useState('');

  function handleRename(event) {
    event.preventDefault();

    if (onRename(currentGroup, newGroup)) {
      setCurrentGroup('');
      setNewGroup('');
    }
  }

  return (
    <section
      className="gather-guest-panel gather-guest-groups-panel"
      aria-labelledby="gather-guest-groups-heading"
    >
      <h2 id="gather-guest-groups-heading">
        Guest groups
      </h2>

      {groups.length === 0 ? (
        <p>
          Add a group name when creating a guest
          to organize your guest list.
        </p>
      ) : (
        <>
          <ul className="gather-guest-group-list">
            {groups.map((group) => (
              <li key={group}>
                <span>{group}</span>

                <strong>
                  {
                    guests.filter(
                      (guest) =>
                        guest.group.trim() === group
                    ).length
                  }
                </strong>
              </li>
            ))}
          </ul>

          <form
            className="gather-guest-form"
            onSubmit={handleRename}
          >
            <div className="gather-guest-field">
              <label htmlFor="gather-guest-rename-group">
                Group to rename
              </label>

              <select
                id="gather-guest-rename-group"
                value={currentGroup}
                onChange={(event) =>
                  setCurrentGroup(event.target.value)
                }
                required
              >
                <option value="">
                  Select a group
                </option>

                {groups.map((group) => (
                  <option key={group} value={group}>
                    {group}
                  </option>
                ))}
              </select>
            </div>

            <div className="gather-guest-field">
              <label htmlFor="gather-guest-new-group">
                New group name
              </label>

              <input
                id="gather-guest-new-group"
                value={newGroup}
                onChange={(event) =>
                  setNewGroup(event.target.value)
                }
                maxLength={80}
                required
              />
            </div>

            <button
              type="submit"
              className="gather-guest-secondary"
            >
              Rename group
            </button>
          </form>
        </>
      )}
    </section>
  );
}

function GuestActions({
  guest,
  confirming,
  onEdit,
  onPreview,
  onRequestRemove,
  onCancelRemove,
  onRemove
}) {
  if (confirming) {
    return (
      <div className="gather-guest-actions">
        <button
          type="button"
          className="gather-guest-danger"
          onClick={() => onRemove(guest.id)}
          aria-label={`Confirm removal of ${guest.name}`}
        >
          Confirm removal
        </button>

        <button
          type="button"
          className="gather-guest-text-button"
          onClick={onCancelRemove}
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <div className="gather-guest-actions">
      <button
        type="button"
        className="gather-guest-text-button"
        onClick={() => onEdit(guest)}
        aria-label={`Edit ${guest.name}`}
      >
        Edit
      </button>

      <button
        type="button"
        className="gather-guest-text-button"
        onClick={() => onPreview(guest.id)}
        aria-label={`Preview invitation for ${guest.name}`}
      >
        Invitation
      </button>

      <button
        type="button"
        className="gather-guest-danger"
        onClick={() => onRequestRemove(guest.id)}
        aria-label={`Remove ${guest.name}`}
      >
        Remove
      </button>
    </div>
  );
}

function GuestTable({
  guests,
  pendingRemoval,
  onEdit,
  onPreview,
  onRequestRemove,
  onCancelRemove,
  onRemove
}) {
  if (guests.length === 0) {
    return (
      <div className="gather-guest-empty">
        <h3>No guests to display</h3>

        <p>
          Add a guest or reset your search filters.
        </p>
      </div>
    );
  }

  return (
    <div className="gather-guest-table-wrapper">
      <table
        className="gather-guest-table"
        aria-label="Event guest list"
      >
        <thead>
          <tr>
            <th scope="col">Guest</th>
            <th scope="col">Group</th>
            <th scope="col">RSVP</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>

        <tbody>
          {guests.map((guest) => (
            <tr key={guest.id}>
              <td>
                <strong>{guest.name}</strong>

                <span className="gather-guest-email">
                  {guest.email || 'No email provided'}
                </span>
              </td>

              <td>
                {guest.group || 'Ungrouped'}
              </td>

              <td>
                <span
                  className={`gather-guest-status gather-guest-status--${guest.status.toLowerCase()}`}
                >
                  {guest.status}
                </span>
              </td>

              <td>
                <GuestActions
                  guest={guest}
                  confirming={
                    pendingRemoval === guest.id
                  }
                  onEdit={onEdit}
                  onPreview={onPreview}
                  onRequestRemove={onRequestRemove}
                  onCancelRemove={onCancelRemove}
                  onRemove={onRemove}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InvitationPreview({
  guest,
  eventTitle,
  onClose,
  onOpenQr
}) {
  if (!guest) {
    return null;
  }

  return (
    <section
      className="gather-guest-invitation"
      aria-labelledby="gather-invitation-heading"
    >
      <div className="gather-guest-panel-header">
        <h2 id="gather-invitation-heading">
          Invitation preview
        </h2>

        <button
          type="button"
          className="gather-guest-secondary"
          onClick={onClose}
        >
          Close
        </button>
      </div>

      <p className="gather-guest-invitation-note">
        Preview only. No invitation has been sent.
      </p>

      <div className="gather-guest-invitation-card">
        <p>You're invited to</p>

        <h3>{eventTitle}</h3>

        <p>Dear {guest.name},</p>

        <p>
          We would love for you to join us
          for this special occasion.
        </p>

        <p>
          To: {guest.email || 'No email provided'}
        </p>
      </div>

      <button
        type="button"
        className="gather-guest-primary gather-guest-open-invitations"
        onClick={onOpenQr}
      >
        Open QR invitations
      </button>
    </section>
  );
}

function GuestWorkspace({ eventId }) {
  const [result, setResult] = useState(
    () => getEventById(eventId)
  );

  const [activeSection, setActiveSection] =
    useState('guests');

  const [form, setForm] = useState({
    ...EMPTY_GUEST
  });

  const [filters, setFilters] = useState({
    ...DEFAULT_FILTERS
  });

  const [editingId, setEditingId] = useState('');

  const [pendingRemoval, setPendingRemoval] =
    useState('');

  const [previewId, setPreviewId] = useState('');
  const [feedback, setFeedback] = useState(null);

  const inputRef = useRef(null);

  const guests = result.event?.guests || [];
  const groups = getGuestGroups(guests);

  const visibleGuests = filterGuests(
    guests,
    filters
  );

  const eventTitle =
    result.event?.event?.title?.trim() ||
    'Untitled Event';

  const previewGuest = guests.find(
    (guest) => guest.id === previewId
  );

  function updateEvent(event) {
    setResult({
      success: true,
      found: true,
      event
    });
  }

  function changeSection(section) {
    setActiveSection(section);
    setFeedback(null);
  }

  function applyResult(response, message) {
    if (!response.success) {
      setFeedback({
        type: 'error',
        message: response.error ||
          'Unable to update guest information.'
      });

      return false;
    }

    updateEvent(response.event);

    setFeedback({
      type: 'success',
      message
    });

    return true;
  }

  function resetForm() {
    setForm({ ...EMPTY_GUEST });
    setEditingId('');
  }

  function handleSubmit(event) {
    event.preventDefault();

    try {
      const response = saveGuest(
        eventId,
        form,
        editingId
      );

      if (applyResult(
        response,
        editingId
          ? 'Guest updated successfully.'
          : 'Guest added successfully.'
      )) {
        resetForm();
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Unable to save the guest.'
      });
    }
  }

  function handleEdit(guest) {
    setForm({
      name: guest.name,
      email: guest.email,
      group: guest.group,
      status: guest.status
    });

    setEditingId(guest.id);
    setFeedback(null);
    inputRef.current?.focus();
  }

  function handleRemove(guestId) {
    const response = removeGuest(
      eventId,
      guestId
    );

    if (applyResult(
      response,
      'Guest removed successfully.'
    )) {
      setPendingRemoval('');

      if (editingId === guestId) {
        resetForm();
      }

      if (previewId === guestId) {
        setPreviewId('');
      }
    }
  }

  function handleRename(currentGroup, newGroup) {
    const response = renameGuestGroup(
      eventId,
      currentGroup,
      newGroup
    );

    const success = applyResult(
      response,
      'Guest group renamed successfully.'
    );

    if (success) {
      setFilters((previous) => ({
        ...previous,

        group:
          previous.group === currentGroup.trim()
            ? newGroup.trim()
            : previous.group
      }));

      setForm((previous) => ({
        ...previous,

        group:
          previous.group.trim() === currentGroup.trim()
            ? newGroup.trim()
            : previous.group
      }));
    }

    return success;
  }

  if (!result.success || !result.found) {
    return (
      <section className="gather-guest-panel">
        <h1>Guest list unavailable</h1>

        <p role="alert">
          {result.error ||
            'The requested event could not be found.'}
        </p>

        <button
          type="button"
          className="gather-guest-secondary"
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
      <header className="gather-guest-heading">
        <h1>Guest management</h1>

        <p
          className="gather-guest-event-name"
          dir="auto"
        >
          {eventTitle}
        </p>
      </header>

      <GuestStatistics guests={guests} />

      <GuestWorkspaceNavigation
        activeSection={activeSection}
        onChange={changeSection}
      />

      <GuestFeedback feedback={feedback} />

      <div
        id="gather-guest-section-guests"
        className="gather-guest-workspace"
        hidden={activeSection !== 'guests'}
      >
        <div className="gather-guest-sidebar">
          <GuestForm
            guest={form}
            editing={Boolean(editingId)}
            groups={groups}
            inputRef={inputRef}
            onChange={setForm}
            onSubmit={handleSubmit}
            onCancel={resetForm}
          />

          <GuestGroupManager
            guests={guests}
            groups={groups}
            onRename={handleRename}
          />
        </div>

        <section
          className="gather-guest-panel gather-guest-list-panel"
          aria-labelledby="gather-guest-list-heading"
        >
          <div className="gather-guest-panel-header">
            <h2 id="gather-guest-list-heading">
              Guest list
            </h2>

            <span>
              {visibleGuests.length} of {guests.length}
            </span>
          </div>

          <GuestFilters
            filters={filters}
            groups={groups}
            onChange={setFilters}
          />

          <GuestTable
            guests={visibleGuests}
            pendingRemoval={pendingRemoval}
            onEdit={handleEdit}
            onPreview={setPreviewId}
            onRequestRemove={setPendingRemoval}
            onCancelRemove={() =>
              setPendingRemoval('')
            }
            onRemove={handleRemove}
          />

          <InvitationPreview
            guest={previewGuest}
            eventTitle={eventTitle}
            onClose={() => setPreviewId('')}
            onOpenQr={() =>
              changeSection('invitations')
            }
          />
        </section>
      </div>

      <GuestOperationsPanel
        eventId={eventId}
        guests={guests}
        activeSection={activeSection}
        onGuestsUpdated={updateEvent}
      />
    </>
  );
}

function GuestManagement() {
  const { eventId } = useParams();

  return (
    <div className="gather-guest-page">
      <Navbar />

      <main className="gather-guest-main">
        <Link
          to="/my-events"
          className="gather-guest-back"
        >
          Back to My Events
        </Link>

        <GuestWorkspace
          key={eventId}
          eventId={eventId}
        />
      </main>

      <Footer />
    </div>
  );
}

export default GuestManagement;
