import { useEffect, useId, useState } from 'react';

import {
  createGuestQrImage,
  createGuestQrPayload
} from '../../utils/guestQr';
import { createInvitationImage } from '../../utils/invitationImage';

function GuestQrPreview({ eventId, guest }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const codeId = useId();

  const image = result?.image || '';
  const payload = result?.payload || '';
  const invitationImage = result?.invitationImage || '';

  useEffect(() => {
    let active = true;

    async function generateQr() {
      try {
        const code = createGuestQrPayload(
          eventId,
          guest.id
        );

        const qrImage = await createGuestQrImage(
          eventId,
          guest.id
        );

        if (!active) {
          return;
        }

        const designedImage = await createInvitationImage(
          qrImage,
          guest.name
        ).catch(() => '');

        if (active) {
          setResult({
            payload: code,
            image: qrImage,
            invitationImage: designedImage
          });
        }
      } catch {
        if (active) {
          setError(
            'Unable to generate the guest QR code.'
          );
        }
      }
    }

    void generateQr();

    return () => {
      active = false;
    };
  }, [eventId, guest.id, guest.name]);

  return (
    <div className="gather-qr-preview">
      <div className="gather-qr-ticket">
        <span className="gather-qr-brand">
          Gather
        </span>

        <h3>Guest invitation</h3>

        <strong className="gather-qr-guest-name">
          {guest.name}
        </strong>

        <span className="gather-qr-guest-status">
          {guest.status}
        </span>

        {error && (
          <p role="alert">{error}</p>
        )}

        {!image && !error && (
          <output>Generating QR code...</output>
        )}

        {image && (
          <>
            <img
              className="gather-qr-image"
              src={image}
              alt={`Invitation QR code for ${guest.name}`}
              width="240"
              height="240"
            />

            <p className="gather-qr-ticket-note">
              Present this QR code at event check-in.
            </p>
          </>
        )}

        {guest.status !== 'Confirmed' && (
          <p className="gather-qr-warning">
            This guest must confirm their attendance
            before checking in.
          </p>
        )}
      </div>

      {image && (
        <div className="gather-qr-download">
          {invitationImage ? (
            <a
              className="gather-guest-primary gather-qr-download-link"
              href={invitationImage}
              download={`gather-invitation-${guest.id}.png`}
            >
              Download QR code
            </a>
          ) : (
            <p role="alert">
              Unable to prepare the downloadable invitation.
            </p>
          )}

          <div className="gather-guest-field">
            <label htmlFor={codeId}>
              Invitation code
            </label>

            <input
              id={codeId}
              type="text"
              value={payload}
              readOnly
              onFocus={(event) =>
                event.target.select()
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}

function GuestQrInvitation({ eventId, guests = [] }) {
  const [selectedGuestId, setSelectedGuestId] =
    useState('');

  const selectId = useId();
  const headingId = useId();

  const selectedGuest = guests.find(
    (guest) => guest.id === selectedGuestId
  );

  return (
    <section
      className="gather-guest-panel gather-qr-invitations"
      aria-labelledby={headingId}
    >
      <h2 id={headingId}>QR invitations</h2>

      <p className="gather-operation-description">
        Select a guest to generate and download
        their individual invitation QR code.
      </p>

      {guests.length === 0 ? (
        <p>
          Add guests to your event to create
          QR invitations.
        </p>
      ) : (
        <div className="gather-guest-field">
          <label htmlFor={selectId}>
            Select a guest
          </label>

          <select
            id={selectId}
            value={selectedGuest?.id || ''}
            onChange={(event) =>
              setSelectedGuestId(event.target.value)
            }
          >
            <option value="">
              Choose a guest
            </option>

            {guests.map((guest) => (
              <option
                key={guest.id}
                value={guest.id}
              >
                {guest.name} — {guest.status}
              </option>
            ))}
          </select>
        </div>
      )}

      {selectedGuest && (
        <GuestQrPreview
          key={JSON.stringify([
            eventId,
            selectedGuest.id,
            selectedGuest.name
          ])}
          eventId={eventId}
          guest={selectedGuest}
        />
      )}

      <p className="gather-qr-notice">
        Demonstration invitations only.
        No invitation has been sent.
      </p>
    </section>
  );
}

export default GuestQrInvitation;