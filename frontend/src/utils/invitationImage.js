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

// Draws the invitation as a PNG. The QR code holds an invitation link or an attendance pass.
export async function createInvitationImage(source, guestName, {
  eventTitle = '',
  action = 'Event check-in',
  instruction = 'Present this QR code at the event entrance.',
  note = 'Attendance confirmation is required before check-in.'
} = {}) {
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
    String(eventTitle || '').trim() || 'Your personal event invitation',
    480,
    454,
    780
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
  context.fillText(action, 480, 1260);

  context.fillStyle = COLORS.muted;
  context.font = '24px Arial, sans-serif';
  context.fillText(
    instruction,
    480,
    1310,
    840
  );

  context.font = '20px Arial, sans-serif';
  context.fillText(
    note,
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
