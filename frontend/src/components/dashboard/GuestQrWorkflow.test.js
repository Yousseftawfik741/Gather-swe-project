import {
  render,
  screen,
  fireEvent,
  within
} from '@testing-library/react';

import QRCode from 'qrcode';
import jsQR from 'jsqr';

import GuestOperationsPanel from './GuestOperationsPanel';

import {
  createGuestQrPayload
} from '../../utils/guestQr';

jest.mock('qrcode', () => ({
  toDataURL: jest.fn()
}));

jest.mock('jsqr', () => jest.fn());

const EVENT_ID = 'event-001';

const GUESTS = [
  {
    id: 'guest-001',
    name: 'Demo Guest One',
    email: 'one@example.com',
    group: 'Family',
    status: 'Confirmed'
  },
  {
    id: 'guest-002',
    name: 'Demo Guest Two',
    email: 'two@example.com',
    group: 'Friends',
    status: 'Pending'
  },
  {
    id: 'guest-003',
    name: 'Demo Guest Three',
    email: 'three@example.com',
    group: 'Friends',
    status: 'Declined'
  }
];

const MOCK_IMAGE =
  'data:image/png;base64,example';

const MOCK_INVITATION_IMAGE =
  'data:image/png;base64,designed-invitation';

const originalMediaDevices = Object.getOwnPropertyDescriptor(
  navigator,
  'mediaDevices'
);

const originalCreateObjectURL = Object.getOwnPropertyDescriptor(
  URL,
  'createObjectURL'
);

const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(
  URL,
  'revokeObjectURL'
);

function restoreProperty(target, name, descriptor) {
  if (descriptor) {
    Object.defineProperty(target, name, descriptor);
  } else {
    Reflect.deleteProperty(target, name);
  }
}

function renderWorkspace(
  guests = GUESTS,
  eventId = EVENT_ID
) {
  return render(
    <GuestOperationsPanel
      eventId={eventId}
      guests={guests}
      onGuestsUpdated={jest.fn()}
    />
  );
}

function getInvitations() {
  return within(
    screen.getByRole('region', {
      name: 'QR invitations'
    })
  );
}

function getScanner() {
  return within(
    screen.getByRole('region', {
      name: 'QR check-in'
    })
  );
}

function selectGuest(guestId) {
  fireEvent.change(
    getInvitations().getByLabelText('Select a guest'),
    {
      target: {
        value: guestId
      }
    }
  );
}

function submitQr(payload) {
  fireEvent.change(
    getScanner().getByLabelText('Invitation code'),
    {
      target: {
        value: payload
      }
    }
  );

  fireEvent.click(
    getScanner().getByRole('button', {
      name: 'Check in',
      exact: true
    })
  );
}

function mockInvitationRenderer() {
  jest.spyOn(window, 'Image')
    .mockImplementation(() => ({
      naturalWidth: 320,
      naturalHeight: 320,

      set src(value) {
        this.source = value;
        this.onload();
      }
    }));

  const context = {
    fillRect: jest.fn(),
    fillText: jest.fn(),
    drawImage: jest.fn(),
    measureText: jest.fn(() => ({
      width: 350
    }))
  };

  jest.spyOn(
    HTMLCanvasElement.prototype,
    'getContext'
  ).mockReturnValue(context);

  jest.spyOn(
    HTMLCanvasElement.prototype,
    'toDataURL'
  ).mockReturnValue(MOCK_INVITATION_IMAGE);

  return context;
}

function mockImageReader() {
  Object.defineProperty(
    URL,
    'createObjectURL',
    {
      configurable: true,
      value: jest.fn(() => 'blob:qr-test')
    }
  );

  Object.defineProperty(
    URL,
    'revokeObjectURL',
    {
      configurable: true,
      value: jest.fn()
    }
  );

  jest.spyOn(window, 'Image')
    .mockImplementation(() => ({
      naturalWidth: 320,
      naturalHeight: 320,

      set src(value) {
        this.source = value;
        this.onload();
      }
    }));

  const pixels = {
    data: new Uint8ClampedArray(16),
    width: 2,
    height: 2
  };

  jest.spyOn(
    HTMLCanvasElement.prototype,
    'getContext'
  ).mockReturnValue({
    drawImage: jest.fn(),
    getImageData: jest.fn(() => pixels)
  });
}

function uploadImage(file) {
  fireEvent.change(
    getScanner().getByLabelText('Upload QR image'),
    {
      target: {
        files: [file]
      }
    }
  );
}

beforeEach(() => {
  QRCode.toDataURL.mockReset();

  QRCode.toDataURL.mockResolvedValue(
    MOCK_IMAGE
  );

  jsQR.mockReset();
});

afterEach(() => {
  jest.restoreAllMocks();

  restoreProperty(
    navigator,
    'mediaDevices',
    originalMediaDevices
  );

  restoreProperty(
    URL,
    'createObjectURL',
    originalCreateObjectURL
  );

  restoreProperty(
    URL,
    'revokeObjectURL',
    originalRevokeObjectURL
  );
});

describe('QR invitation interface', () => {
  let invitationContext;

  beforeEach(() => {
    invitationContext = mockInvitationRenderer();
  });

  test('shows an empty state when there are no guests', () => {
    renderWorkspace([]);

    expect(
      getInvitations().getByText(
        /add guests to your event/i
      )
    ).toBeInTheDocument();
  });

  test('does not generate a QR before selecting a guest', () => {
    renderWorkspace();

    expect(
      QRCode.toDataURL
    ).not.toHaveBeenCalled();

    expect(
      getInvitations().queryByRole('img')
    ).not.toBeInTheDocument();
  });

  test('generates and displays an individual guest QR', async () => {
    renderWorkspace();

    selectGuest('guest-001');

    const image =
      await getInvitations().findByRole('img', {
        name: 'Invitation QR code for Demo Guest One'
      });

    expect(image).toHaveAttribute(
      'src',
      MOCK_IMAGE
    );

    expect(
      getInvitations().getByLabelText(
        'Invitation code'
      )
    ).toHaveValue(
      createGuestQrPayload(
        EVENT_ID,
        'guest-001'
      )
    );
  });

  test('provides a downloadable PNG QR image', async () => {
    renderWorkspace();

    selectGuest('guest-001');

    const link =
      await getInvitations().findByRole('link', {
        name: 'Download QR code'
      });

    expect(link).toHaveAttribute(
      'href',
      MOCK_INVITATION_IMAGE
    );

    expect(link).toHaveAttribute(
      'download',
      'gather-invitation-guest-001.png'
    );
  });

  test('creates a branded invitation using the original QR image', async () => {
    renderWorkspace();

    selectGuest('guest-001');

    await getInvitations().findByRole('link', {
      name: 'Download QR code'
    });

    expect(
      invitationContext.fillText
    ).toHaveBeenCalledWith(
      'Gather.',
      72,
      82
    );

    expect(
      invitationContext.fillText
    ).toHaveBeenCalledWith(
      'Demo Guest One',
      480,
      392,
      780
    );

    expect(
      invitationContext.drawImage
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        source: MOCK_IMAGE
      }),
      160,
      540,
      640,
      640
    );

    expect(
      HTMLCanvasElement.prototype.toDataURL
    ).toHaveBeenCalledWith('image/png');

    expect(
      invitationContext.fillText.mock.calls
        .flat()
    ).not.toContain('one@example.com');
  });

  test('retains the original QR when invitation export fails', async () => {
    HTMLCanvasElement.prototype.getContext
      .mockReturnValueOnce(null);

    renderWorkspace();

    selectGuest('guest-001');

    expect(
      await getInvitations().findByRole('alert')
    ).toHaveTextContent(
      'Unable to prepare the downloadable invitation.'
    );

    expect(
      getInvitations().getByRole('img')
    ).toHaveAttribute('src', MOCK_IMAGE);

    expect(
      getInvitations().getByLabelText(
        'Invitation code'
      )
    ).toHaveValue(
      createGuestQrPayload(
        EVENT_ID,
        'guest-001'
      )
    );

    expect(
      getInvitations().queryByRole('link', {
        name: 'Download QR code'
      })
    ).not.toBeInTheDocument();
  });

  test('generates a different invitation for another guest', async () => {
    renderWorkspace();

    selectGuest('guest-001');

    await getInvitations().findByRole('img');

    selectGuest('guest-002');

    await getInvitations().findByRole('img', {
      name: 'Invitation QR code for Demo Guest Two'
    });

    expect(
      getInvitations().getByLabelText(
        'Invitation code'
      )
    ).toHaveValue(
      createGuestQrPayload(
        EVENT_ID,
        'guest-002'
      )
    );

    expect(
      invitationContext.fillText
    ).toHaveBeenCalledWith(
      'Demo Guest Two',
      480,
      392,
      780
    );
  });

  test('warns when a selected guest is not confirmed', async () => {
    renderWorkspace();

    selectGuest('guest-002');

    await getInvitations().findByRole('img');

    expect(
      getInvitations().getByText(
        /must confirm their attendance/i
      )
    ).toBeInTheDocument();
  });

  test('reports a QR generation failure', async () => {
    QRCode.toDataURL.mockRejectedValue(
      new Error('Generation failed')
    );

    renderWorkspace();

    selectGuest('guest-001');

    expect(
      await getInvitations().findByRole('alert')
    ).toHaveTextContent(
      'Unable to generate the guest QR code.'
    );
  });
});

describe('Integrated QR attendance', () => {
  test('disables check-in when the code is empty', () => {
    renderWorkspace();

    expect(
      getScanner().getByRole('button', {
        name: 'Check in',
        exact: true
      })
    ).toBeDisabled();
  });

  test('checks in a confirmed guest using an invitation code', () => {
    renderWorkspace();

    submitQr(
      createGuestQrPayload(
        EVENT_ID,
        'guest-001'
      )
    );

    expect(
      screen.getByText(
        'Demo Guest One checked in successfully.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Undo check-in for Demo Guest One'
      })
    ).toBeInTheDocument();

    expect(
      getScanner().getByLabelText(
        'Invitation code'
      )
    ).toHaveValue('');
  });

  test('prevents repeated QR check-ins', () => {
    renderWorkspace();

    const payload = createGuestQrPayload(
      EVENT_ID,
      'guest-001'
    );

    submitQr(payload);
    submitQr(payload);

    expect(
      screen.getByText(
        /this guest has already checked in/i
      )
    ).toBeInTheDocument();
  });

  test('shares duplicate prevention with manual attendance', () => {
    renderWorkspace();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Check in Demo Guest One'
      })
    );

    submitQr(
      createGuestQrPayload(
        EVENT_ID,
        'guest-001'
      )
    );

    expect(
      screen.getByText(
        /this guest has already checked in/i
      )
    ).toBeInTheDocument();
  });

  test('supports reversing a QR check-in', () => {
    renderWorkspace();

    submitQr(
      createGuestQrPayload(
        EVENT_ID,
        'guest-001'
      )
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Undo check-in for Demo Guest One'
      })
    );

    expect(
      screen.getByText(
        'Guest check-in reversed.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Check in Demo Guest One'
      })
    ).toBeEnabled();
  });

  test('rejects a QR code from a different event', () => {
    renderWorkspace();

    submitQr(
      createGuestQrPayload(
        'event-002',
        'guest-001'
      )
    );

    expect(
      screen.getByText(
        'This QR code belongs to a different event.'
      )
    ).toBeInTheDocument();
  });

  test('rejects an invalid QR code', () => {
    renderWorkspace();

    submitQr('invalid invitation');

    expect(
      screen.getByText(
        'This is not a valid Gather guest QR code.'
      )
    ).toBeInTheDocument();
  });

  test.each([
    'guest-002',
    'guest-003'
  ])(
    'rejects a non-confirmed guest %s',
    (guestId) => {
      renderWorkspace();

      submitQr(
        createGuestQrPayload(
          EVENT_ID,
          guestId
        )
      );

      expect(
        screen.getByText(
          'Only confirmed guests can check in.'
        )
      ).toBeInTheDocument();
    }
  );

  test('rejects a guest missing from the event', () => {
    renderWorkspace();

    submitQr(
      createGuestQrPayload(
        EVENT_ID,
        'unknown-guest'
      )
    );

    expect(
      screen.getByText(
        'The selected guest could not be found.'
      )
    ).toBeInTheDocument();
  });
});

describe('QR image scanning', () => {
  test('reads an uploaded image and prepares a check-in', async () => {
    mockImageReader();

    const payload = createGuestQrPayload(
      EVENT_ID,
      'guest-001'
    );

    jsQR.mockReturnValue({
      data: payload
    });

    renderWorkspace();

    uploadImage(
      new File(
        ['image'],
        'invitation.png',
        { type: 'image/png' }
      )
    );

    expect(
      await screen.findByText(
        /QR code detected/i
      )
    ).toBeInTheDocument();

    expect(
      getScanner().getByLabelText(
        'Invitation code'
      )
    ).toHaveValue(payload);

    expect(
      URL.revokeObjectURL
    ).toHaveBeenCalledWith('blob:qr-test');

    fireEvent.click(
      getScanner().getByRole('button', {
        name: 'Check in',
        exact: true
      })
    );

    expect(
      screen.getByText(
        'Demo Guest One checked in successfully.'
      )
    ).toBeInTheDocument();
  });

  test('reports an image without a QR code', async () => {
    mockImageReader();

    jsQR.mockReturnValue(null);

    renderWorkspace();

    uploadImage(
      new File(
        ['image'],
        'photo.jpg',
        { type: 'image/jpeg' }
      )
    );

    expect(
      await screen.findByText(
        'No QR code was found in this image.'
      )
    ).toBeInTheDocument();
  });

  test('rejects an unsupported file type', () => {
    renderWorkspace();

    uploadImage(
      new File(
        ['document'],
        'document.pdf',
        { type: 'application/pdf' }
      )
    );

    expect(
      screen.getByText(
        'Please select a PNG, JPEG or WebP image.'
      )
    ).toBeInTheDocument();
  });

  test('rejects oversized images', () => {
    renderWorkspace();

    uploadImage(
      new File(
        [new Uint8Array(10 * 1024 * 1024 + 1)],
        'large.png',
        { type: 'image/png' }
      )
    );

    expect(
      screen.getByText(
        'Please select an image smaller than 10 MB.'
      )
    ).toBeInTheDocument();
  });
});

describe('QR camera access', () => {
  test('provides fallback methods when camera access is unavailable', () => {
    Object.defineProperty(
      navigator,
      'mediaDevices',
      {
        configurable: true,
        value: undefined
      }
    );

    renderWorkspace();

    fireEvent.click(
      getScanner().getByRole('button', {
        name: 'Open camera'
      })
    );

    expect(
      screen.getByText(
        /camera access is unavailable/i
      )
    ).toBeInTheDocument();

    expect(
      getScanner().getByLabelText(
        'Upload QR image'
      )
    ).toBeEnabled();
  });

  test('handles rejected camera permission', async () => {
    Object.defineProperty(
      navigator,
      'mediaDevices',
      {
        configurable: true,

        value: {
          getUserMedia: jest.fn().mockRejectedValue(
            new Error('Permission denied')
          )
        }
      }
    );

    renderWorkspace();

    fireEvent.click(
      getScanner().getByRole('button', {
        name: 'Open camera'
      })
    );

    expect(
      await screen.findByText(
        /unable to access the camera/i
      )
    ).toBeInTheDocument();

    expect(
      getScanner().getByLabelText(
        'Upload QR image'
      )
    ).toBeEnabled();
  });
});