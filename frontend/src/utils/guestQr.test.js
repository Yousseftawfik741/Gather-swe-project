import QRCode from 'qrcode';
import jsQR from 'jsqr';

import {
  createGuestQrPayload,
  parseGuestQrPayload,
  createGuestQrImage,
  checkInGuestQr
} from './guestQr';

const EVENT_ID = 'event-001';

const guests = [
  {
    id: 'guest-001',
    name: 'Demo Guest One',
    status: 'Confirmed'
  },
  {
    id: 'guest-002',
    name: 'Demo Guest Two',
    status: 'Pending'
  },
  {
    id: 'guest-003',
    name: 'Demo Guest Three',
    status: 'Declined'
  },
  {
    id: 'guest-004',
    name: 'Demo Guest Four',
    status: 'Confirmed'
  }
];

function renderQrPixels(payload) {
  const qr = QRCode.create(payload, {
    errorCorrectionLevel: 'M'
  });

  const scale = 5;
  const margin = 4;

  const size =
    (qr.modules.size + margin * 2) * scale;

  const pixels = new Uint8ClampedArray(
    size * size * 4
  );

  pixels.fill(255);

  for (let y = 0; y < qr.modules.size; y += 1) {
    for (let x = 0; x < qr.modules.size; x += 1) {
      if (!qr.modules.get(y, x)) {
        continue;
      }

      for (let dy = 0; dy < scale; dy += 1) {
        for (let dx = 0; dx < scale; dx += 1) {
          const pixelX =
            (x + margin) * scale + dx;

          const pixelY =
            (y + margin) * scale + dy;

          const index =
            (pixelY * size + pixelX) * 4;

          pixels[index] = 0;
          pixels[index + 1] = 0;
          pixels[index + 2] = 0;
        }
      }
    }
  }

  return {
    pixels,
    size
  };
}

describe('Guest QR payload generation', () => {
  test('creates an event-specific guest payload', () => {
    expect(
      createGuestQrPayload(EVENT_ID, 'guest-001')
    ).toBe(
      'GATHER-DEMO-1:["event-001","guest-001"]'
    );
  });

  test('creates different codes for different guests', () => {
    expect(
      createGuestQrPayload(EVENT_ID, 'guest-001')
    ).not.toBe(
      createGuestQrPayload(EVENT_ID, 'guest-004')
    );
  });

  test('creates different codes for different events', () => {
    expect(
      createGuestQrPayload(EVENT_ID, 'guest-001')
    ).not.toBe(
      createGuestQrPayload('event-002', 'guest-001')
    );
  });

  test.each([
    ['', 'guest-001'],
    ['event-001', ''],
    [null, 'guest-001'],
    ['event-001', null],
    [123, 'guest-001'],
    ['invalid event', 'guest-001'],
    ['event-001', 'guest@example.com'],
    ['a'.repeat(129), 'guest-001']
  ])(
    'rejects invalid identifiers %s and %s',
    (eventId, guestId) => {
      expect(() =>
        createGuestQrPayload(eventId, guestId)
      ).toThrow();
    }
  );

  test('supports UUID identifiers', () => {
    const eventId =
      '550e8400-e29b-41d4-a716-446655440000';

    const guestId =
      '550e8400-e29b-41d4-a716-446655440001';

    expect(
      parseGuestQrPayload(
        createGuestQrPayload(eventId, guestId)
      )
    ).toEqual({
      success: true,
      eventId,
      guestId
    });
  });

  test('produces a QR matrix that can be decoded', () => {
    const payload = createGuestQrPayload(
      EVENT_ID,
      'guest-001'
    );

    const { pixels, size } =
      renderQrPixels(payload);

    const decoded = jsQR(
      pixels,
      size,
      size
    );

    expect(decoded).not.toBeNull();

    expect(decoded.data).toBe(payload);
  });
});

describe('Guest QR payload validation', () => {
  test('parses a valid payload', () => {
    expect(
      parseGuestQrPayload(
        createGuestQrPayload(EVENT_ID, 'guest-001')
      )
    ).toEqual({
      success: true,
      eventId: EVENT_ID,
      guestId: 'guest-001'
    });
  });

  test('accepts surrounding whitespace', () => {
    const payload = createGuestQrPayload(
      EVENT_ID,
      'guest-001'
    );

    expect(
      parseGuestQrPayload(` ${payload} `).success
    ).toBe(true);
  });

  test.each([
    null,
    undefined,
    123,
    '',
    'unrelated QR code',
    'https://example.com',
    'GATHER-DEMO-2:["event-001","guest-001"]',
    'GATHER-DEMO-1:invalid-json',
    'GATHER-DEMO-1:{}',
    'GATHER-DEMO-1:null',
    'GATHER-DEMO-1:[]',
    'GATHER-DEMO-1:["event-001"]',
    'GATHER-DEMO-1:["event-001","guest-001","extra"]',
    'GATHER-DEMO-1:["","guest-001"]',
    'GATHER-DEMO-1:["event-001",123]',
    'GATHER-DEMO-1:["event-001","invalid guest"]',
    'a'.repeat(301)
  ])('rejects an invalid payload: %s', (value) => {
    expect(
      parseGuestQrPayload(value)
    ).toEqual({
      success: false,
      error: 'This is not a valid Gather guest QR code.'
    });
  });
});

describe('Guest QR image generation', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('generates an individual PNG QR image', async () => {
    const image = 'data:image/png;base64,example';

    const generator = jest
      .spyOn(QRCode, 'toDataURL')
      .mockResolvedValue(image);

    await expect(
      createGuestQrImage(EVENT_ID, 'guest-001')
    ).resolves.toBe(image);

    expect(generator).toHaveBeenCalledWith(
      createGuestQrPayload(EVENT_ID, 'guest-001'),
      {
        width: 320,
        margin: 4,
        errorCorrectionLevel: 'M',

        color: {
          dark: '#000000',
          light: '#ffffff'
        }
      }
    );
  });

  test('rejects invalid identifiers before generation', async () => {
    const generator = jest.spyOn(
      QRCode,
      'toDataURL'
    );

    await expect(
      createGuestQrImage('', 'guest-001')
    ).rejects.toThrow();

    expect(generator).not.toHaveBeenCalled();
  });

  test('reports an image generation failure', async () => {
    jest.spyOn(QRCode, 'toDataURL')
      .mockRejectedValue(
        new Error('Generation failed')
      );

    await expect(
      createGuestQrImage(EVENT_ID, 'guest-001')
    ).rejects.toThrow('Generation failed');
  });
});

describe('Guest QR attendance check-in', () => {
  test('checks in a confirmed guest', () => {
    const result = checkInGuestQr(
      EVENT_ID,
      guests,
      [],
      createGuestQrPayload(EVENT_ID, 'guest-001')
    );

    expect(result).toEqual({
      success: true,
      checkedInIds: ['guest-001'],
      guestId: 'guest-001',
      guestName: 'Demo Guest One'
    });
  });

  test('preserves previous guest check-ins', () => {
    const previous = ['guest-004'];

    const result = checkInGuestQr(
      EVENT_ID,
      guests,
      previous,
      createGuestQrPayload(EVENT_ID, 'guest-001')
    );

    expect(result.checkedInIds).toEqual([
      'guest-004',
      'guest-001'
    ]);

    expect(previous).toEqual(['guest-004']);
  });

  test('rejects duplicate check-ins', () => {
    const result = checkInGuestQr(
      EVENT_ID,
      guests,
      ['guest-001'],
      createGuestQrPayload(EVENT_ID, 'guest-001')
    );

    expect(result.success).toBe(false);

    expect(result.error).toMatch(
      /already checked in/i
    );
  });

  test.each([
    'guest-002',
    'guest-003'
  ])(
    'rejects non-confirmed guest %s',
    (guestId) => {
      const result = checkInGuestQr(
        EVENT_ID,
        guests,
        [],
        createGuestQrPayload(EVENT_ID, guestId)
      );

      expect(result.success).toBe(false);

      expect(result.error).toMatch(
        /only confirmed guests/i
      );
    }
  );

  test('rejects a QR code from another event', () => {
    const result = checkInGuestQr(
      EVENT_ID,
      guests,
      [],
      createGuestQrPayload(
        'event-002',
        'guest-001'
      )
    );

    expect(result).toEqual({
      success: false,
      error: 'This QR code belongs to a different event.'
    });
  });

  test('rejects an unknown guest identifier', () => {
    const result = checkInGuestQr(
      EVENT_ID,
      guests,
      [],
      createGuestQrPayload(
        EVENT_ID,
        'guest-unknown'
      )
    );

    expect(result.success).toBe(false);

    expect(result.error).toMatch(
      /could not be found/i
    );
  });

  test('rejects an unrelated QR payload', () => {
    const result = checkInGuestQr(
      EVENT_ID,
      guests,
      [],
      'unrelated code'
    );

    expect(result.success).toBe(false);

    expect(result.error).toMatch(
      /not a valid Gather guest QR code/i
    );
  });

  test('rejects a QR code for a removed guest', () => {
    const remainingGuests = guests.filter(
      (guest) => guest.id !== 'guest-001'
    );

    const result = checkInGuestQr(
      EVENT_ID,
      remainingGuests,
      [],
      createGuestQrPayload(EVENT_ID, 'guest-001')
    );

    expect(result.success).toBe(false);
  });
});
