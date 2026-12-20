import { useEffect, useId, useState } from 'react';

import {
  createGuestQrImage,
  createGuestQrPayload
} from '../../utils/guestQr';

const COLORS = {
  green: '#254638',
  cream: '#f6f4ee',
  white: '#ffffff',
  gold: '#b49a62',
  muted: '#637168',
  border: '#dce2d9'
};

function loadQrImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);

    image.onerror = () => {
      reject(new Error('Unable to load the QR image.'));
    };

    image.src = source;
  });
}

async function createInvitationImage(source, guestName) {
  const image = await loadQrImage(source);

  if (!image.naturalWidth || !image.naturalHeight) {
    throw new Error('Invalid QR image dimensions.');
  }

  const canvas = document.createElement('canvas');

  canvas.width = 960;
  canvas.height = 1440;

  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Image generation is unavailable.');
  }

  context.fillStyle = COLORS.cream;
  context.fillRect(0, 0, 960, 1440);

  context.fillStyle = COLORS.green;
  context.fillRect(0, 0, 960, 260);

  context.fillStyle = COLORS.white;
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  context.font = 'bold 68px Georgia, serif';
  context.fillText('Gather.', 72, 82);

  context.fillStyle = COLORS.gold;
  context.fillRect(72, 141, 816, 2);

  context.textAlign = 'center';
  context.font = 'bold 28px Arial, sans-serif';
  context.fillStyle = COLORS.white;
  context.fillText('GUEST INVITATION', 480, 202);

  context.fillStyle = COLORS.muted;
  context.font = '26px Arial, sans-serif';
  context.fillText('Prepared for', 480, 320);

  const name = String(
    guestName || 'Guest'
  ).trim() || 'Guest';

  context.font = '54px Georgia, serif';

  const measuredWidth = context.measureText(name).width;

  const fontSize = Math.min(
    54,
    Math.max(
      24,
      Math.floor(54 * 780 / Math.max(1, measuredWidth))
    )
  );

  context.font = `${fontSize}px Georgia, serif`;
  context.fillStyle = COLORS.green;
  context.fillText(name, 480, 392, 780);

  context.fillStyle = COLORS.muted;
  context.font = '26px Arial, sans-serif';
  context.fillText(
    'Your personal event invitation',
    480,
    454
  );

  context.fillStyle = COLORS.border;
  context.fillRect(126, 506, 708, 708);

  context.fillStyle = COLORS.white;
  context.fillRect(128, 508, 704, 704);

  context.imageSmoothingEnabled = false;

  context.drawImage(
    image,
    160,
    540,
    640,
    640
  );

  context.imageSmoothingEnabled = true;

  context.fillStyle = COLORS.green;
  context.font = 'bold 30px Arial, sans-serif';
  context.fillText('Event check-in', 480, 1260);

  context.fillStyle = COLORS.muted;
  context.font = '24px Arial, sans-serif';
  context.fillText(
    'Present this QR code at the event entrance.',
    480,
    1310,
    840
  );

  context.font = '20px Arial, sans-serif';
  context.fillText(
    'Attendance confirmation is required before check-in.',
    480,
    1354,
    840
  );

  context.fillStyle = COLORS.green;
  context.fillRect(0, 1424, 960, 16);

  const invitation = canvas.toDataURL('image/png');

  if (!invitation.startsWith('data:image/png;base64,')) {
    throw new Error('Unable to export the invitation.');
  }

  return invitation;
}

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