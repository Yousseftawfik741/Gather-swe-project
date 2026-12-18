import { useState } from 'react';
import './EventGuestManagement.css';

const guestGroups = [
  'Family',
  'Friends',
  'Colleagues',
  'VIP',
  'Other'
];

const guestStatuses = [
  'Pending',
  'Confirmed',
  'Declined'
];

const initialGuest = {
  name: '',
  email: '',
  group: '',
  status: 'Pending'
};

function EventGuestManagement({
  guestCount,
  guests,
  onGuestCountChange,
  onGuestsChange
}) {
  const [newGuest, setNewGuest] = useState(initialGuest);
  const [error, setError] = useState('');

  const confirmedGuests = guests.filter(
    (guest) => guest.status === 'Confirmed'
  ).length;

  const pendingGuests = guests.filter(
    (guest) => guest.status === 'Pending'
  ).length;

  const declinedGuests = guests.filter(
    (guest) => guest.status === 'Declined'
  ).length;

  const updateGuestField = (field, value) => {
    setNewGuest((previous) => ({
      ...previous,
      [field]: value
    }));

    setError('');
  };

  const addGuest = (e) => {
    e.preventDefault();

    if (!newGuest.name.trim()) {
      setError('Please enter the guest name.');
      return;
    }

    const email = newGuest.email.trim().toLowerCase();

    if (
      email &&
      guests.some(
        (guest) => guest.email.toLowerCase() === email
      )
    ) {
      setError('A guest with this email already exists.');
      return;
    }

    onGuestsChange([
      ...guests,
      {
        id: window.crypto.randomUUID(),
        name: newGuest.name.trim(),
        email,
        group: newGuest.group || 'Other',
        status: newGuest.status
      }
    ]);

    setNewGuest(initialGuest);
    setError('');
  };

  const removeGuest = (guestId) => {
    onGuestsChange(
      guests.filter((guest) => guest.id !== guestId)
    );
  };

  const updateGuestStatus = (guestId, status) => {
    onGuestsChange(
      guests.map((guest) =>
        guest.id === guestId
          ? { ...guest, status }
          : guest
      )
    );
  };

  return (
    <section className="event-builder-placeholder">
      <span className="event-builder-eyebrow">
        EVERYONE IS INVITED
      </span>

      <h2>Plan your guest list.</h2>

      <p>
        Bring your favorite people together and keep track
        of everyone attending your celebration.
      </p>

      <div className="event-guest-overview">
        <div className="event-guest-card">
          <span>Total guests</span>
          <strong>{guests.length}</strong>
        </div>

        <div className="event-guest-card">
          <span>Confirmed</span>
          <strong>{confirmedGuests}</strong>
        </div>

        <div className="event-guest-card">
          <span>Pending</span>
          <strong>{pendingGuests}</strong>
        </div>

        <div className="event-guest-card">
          <span>Declined</span>
          <strong>{declinedGuests}</strong>
        </div>
      </div>

      <div className="event-guest-form-section">
        <h3>Expected attendance</h3>

        <label htmlFor="expected-guest-count">
          Expected number of guests
        </label>

        <input
          id="expected-guest-count"
          type="number"
          min="0"
          step="1"
          value={guestCount}
          onChange={(e) => onGuestCountChange(e.target.value)}
          placeholder="Enter expected attendance"
        />
      </div>

      <div className="event-guest-form-section">
        <h3>Add a guest</h3>

        <form onSubmit={addGuest}>
          <div className="event-guest-fields">
            <div className="event-guest-field">
              <label htmlFor="guest-name">
                Full name
              </label>

              <input
                id="guest-name"
                type="text"
                value={newGuest.name}
                onChange={(e) =>
                  updateGuestField('name', e.target.value)
                }
                placeholder="Enter guest name"
                required
              />
            </div>

            <div className="event-guest-field">
              <label htmlFor="guest-email">
                Email address
              </label>

              <input
                id="guest-email"
                type="email"
                value={newGuest.email}
                onChange={(e) =>
                  updateGuestField('email', e.target.value)
                }
                placeholder="guest@example.com"
              />
            </div>

            <div className="event-guest-field">
              <label htmlFor="guest-group">
                Guest group
              </label>

              <select
                id="guest-group"
                value={newGuest.group}
                onChange={(e) =>
                  updateGuestField('group', e.target.value)
                }
              >
                <option value="">Select group</option>

                {guestGroups.map((group) => (
                  <option key={group} value={group}>
                    {group}
                  </option>
                ))}
              </select>
            </div>

            <div className="event-guest-field">
              <label htmlFor="guest-status">
                RSVP status
              </label>

              <select
                id="guest-status"
                value={newGuest.status}
                onChange={(e) =>
                  updateGuestField('status', e.target.value)
                }
              >
                {guestStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <p className="event-guest-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="event-builder-primary"
          >
            + Add guest
          </button>
        </form>
      </div>

      <div className="event-guest-list-section">
        <h3>Your guest list</h3>

        {guests.length === 0 ? (
          <div className="event-guest-empty">
            <h4>Your guest list is waiting.</h4>

            <p>
              Add your first guest to start planning
              your celebration.
            </p>
          </div>
        ) : (
          <div className="event-guest-list">
            {guests.map((guest) => (
              <div
                key={guest.id}
                className="event-guest-item"
              >
                <div className="event-guest-avatar">
                  {guest.name.charAt(0).toUpperCase()}
                </div>

                <div className="event-guest-information">
                  <strong>{guest.name}</strong>

                  <span>
                    {guest.email || 'No email provided'}
                  </span>

                  <span>{guest.group}</span>
                </div>

                <select
                  className={`event-guest-status ${guest.status.toLowerCase()}`}
                  aria-label={`RSVP status for ${guest.name}`}
                  value={guest.status}
                  onChange={(e) =>
                    updateGuestStatus(guest.id, e.target.value)
                  }
                >
                  {guestStatuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  className="event-guest-remove"
                  aria-label={`Remove ${guest.name} from guest list`}
                  onClick={() => removeGuest(guest.id)}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {guestCount !== '' &&
        guests.length > Number(guestCount) && (
          <p className="event-guest-warning" role="alert">
            Your guest list exceeds your expected attendance.
          </p>
        )}
    </section>
  );
}

export default EventGuestManagement;