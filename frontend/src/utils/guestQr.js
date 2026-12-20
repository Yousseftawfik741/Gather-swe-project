import QRCode from 'qrcode';

import { markGuestPresent } from './guestOperations';

const QR_PREFIX = 'GATHER-DEMO-1:';
const MAX_QR_LENGTH = 300;

function isValidIdentifier(value) {
  return (
    typeof value === 'string' &&
    /^[a-zA-Z0-9_-]{1,128}$/.test(value)
  );
}

function invalidQr() {
  return {
    success: false,
    error: 'This is not a valid Gather guest QR code.'
  };
}

export function createGuestQrPayload(eventId, guestId) {
  if (
    !isValidIdentifier(eventId) ||
    !isValidIdentifier(guestId)
  ) {
    throw new Error(
      'Valid event and guest identifiers are required.'
    );
  }

  return `${QR_PREFIX}${JSON.stringify([
    eventId,
    guestId
  ])}`;
}

export function parseGuestQrPayload(value) {
  if (
    typeof value !== 'string' ||
    value.length > MAX_QR_LENGTH
  ) {
    return invalidQr();
  }

  const payload = value.trim();

  if (!payload.startsWith(QR_PREFIX)) {
    return invalidQr();
  }

  try {
    const identifiers = JSON.parse(
      payload.slice(QR_PREFIX.length)
    );

    if (
      !Array.isArray(identifiers) ||
      identifiers.length !== 2
    ) {
      return invalidQr();
    }

    const [eventId, guestId] = identifiers;

    if (
      !isValidIdentifier(eventId) ||
      !isValidIdentifier(guestId)
    ) {
      return invalidQr();
    }

    return {
      success: true,
      eventId,
      guestId
    };
  } catch {
    return invalidQr();
  }
}

export async function createGuestQrImage(
  eventId,
  guestId
) {
  const payload = createGuestQrPayload(
    eventId,
    guestId
  );

  return QRCode.toDataURL(payload, {
    width: 320,
    margin: 4,
    errorCorrectionLevel: 'M',

    color: {
      dark: '#000000',
      light: '#ffffff'
    }
  });
}

export function checkInGuestQr(
  eventId,
  guests,
  checkedInIds,
  payload
) {
  const parsed = parseGuestQrPayload(payload);

  if (!parsed.success) {
    return parsed;
  }

  if (parsed.eventId !== eventId) {
    return {
      success: false,
      error: 'This QR code belongs to a different event.'
    };
  }

  const result = markGuestPresent(
    guests,
    checkedInIds,
    parsed.guestId
  );

  if (!result.success) {
    return result;
  }

  const guest = guests.find(
    (item) => item.id === parsed.guestId
  );

  return {
    ...result,
    guestId: parsed.guestId,
    guestName: guest.name
  };
}