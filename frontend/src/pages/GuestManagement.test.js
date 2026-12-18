import {
  fireEvent,
  render,
  screen,
  within
} from '@testing-library/react';

import {
  MemoryRouter,
  Route,
  Routes
} from 'react-router-dom';

import GuestManagement from './GuestManagement';

import {
  getEventById,
  saveEventRecord
} from '../utils/eventCollectionStorage';

jest.mock('../components/Navbar', () => () => null);
jest.mock('../components/Footer', () => () => null);
jest.mock('../utils/eventCollectionStorage');

let mockRecord;
let originalCryptoDescriptor;

beforeAll(() => {
  originalCryptoDescriptor =
    Object.getOwnPropertyDescriptor(
      window,
      'crypto'
    );

  Object.defineProperty(window, 'crypto', {
    configurable: true,
    value: {
      randomUUID: () => 'new-guest-id'
    }
  });
});

afterAll(() => {
  if (originalCryptoDescriptor) {
    Object.defineProperty(
      window,
      'crypto',
      originalCryptoDescriptor
    );
  } else {
    Reflect.deleteProperty(window, 'crypto');
  }
});

beforeEach(() => {
  jest.clearAllMocks();

  mockRecord = {
    id: 'event-1',
    status: 'DRAFT',

    event: {
      title: 'Demo Celebration'
    },

    guests: [
      {
        id: 'guest-1',
        name: 'Demo Guest One',
        email: 'one@example.com',
        group: 'Family',
        status: 'Confirmed'
      },
      {
        id: 'guest-2',
        name: 'Demo Guest Two',
        email: 'two@example.com',
        group: 'Friends',
        status: 'Pending'
      }
    ]
  };

  getEventById.mockImplementation((eventId) => {
    const found = eventId === mockRecord.id;

    return {
      success: true,
      found,
      event: found ? mockRecord : null
    };
  });

  saveEventRecord.mockImplementation((record) => {
    mockRecord = record;

    return {
      success: true,
      event: record
    };
  });
});

function renderPage(eventId = 'event-1') {
  return render(
    <MemoryRouter
      initialEntries={[
        `/my-events/${eventId}/guests`
      ]}
    >
      <Routes>
        <Route
          path="/my-events/:eventId/guests"
          element={<GuestManagement />}
        />
      </Routes>
    </MemoryRouter>
  );
}

function getGuestTable() {
  return within(
    screen.getByRole('table', {
      name: 'Event guest list'
    })
  );
}

describe('Guest Management', () => {
  test('displays the selected event', () => {
    renderPage();

    expect(
      screen.getByRole('heading', {
        name: 'Guest management'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText('Demo Celebration')
    ).toBeInTheDocument();
  });

  test('displays existing guests', () => {
    renderPage();

    expect(
      getGuestTable().getByText(
        'Demo Guest One'
      )
    ).toBeInTheDocument();

    expect(
      getGuestTable().getByText(
        'Demo Guest Two'
      )
    ).toBeInTheDocument();
  });

  test('displays the local storage privacy warning', () => {
    renderPage();

    expect(
      screen.getByText(
        /Use fictional names and email addresses only/i
      )
    ).toBeInTheDocument();
  });

  test('adds a new guest', () => {
    renderPage();

    fireEvent.change(
      screen.getByLabelText('Guest name'),
      {
        target: {
          value: 'New Demo Guest'
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Add guest'
      })
    );

    expect(
      getGuestTable().getByText(
        'New Demo Guest'
      )
    ).toBeInTheDocument();

    expect(mockRecord.guests).toHaveLength(3);

    expect(
      mockRecord.guests[2].id
    ).toBe('new-guest-id');

    expect(
      new Set(
        mockRecord.guests.map(
          (guest) => guest.id
        )
      ).size
    ).toBe(mockRecord.guests.length);

    expect(
      screen.getByRole('button', {
        name: 'Check in New Demo Guest'
      })
    ).toBeDisabled();
  });

  test('validates missing guest names', () => {
    renderPage();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Add guest'
      })
    );

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent('Enter a guest name.');

    expect(saveEventRecord).not.toHaveBeenCalled();
  });

  test('edits existing guests', () => {
    renderPage();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Edit Demo Guest One'
      })
    );

    fireEvent.change(
      screen.getByLabelText('Guest name'),
      {
        target: {
          value: 'Updated Demo Guest'
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Save changes'
      })
    );

    expect(
      getGuestTable().getByText(
        'Updated Demo Guest'
      )
    ).toBeInTheDocument();
  });

  test('filters guests by name', () => {
    renderPage();

    fireEvent.change(
      screen.getByLabelText('Search guests'),
      {
        target: {
          value: 'Guest One'
        }
      }
    );

    expect(
      getGuestTable().getByText(
        'Demo Guest One'
      )
    ).toBeInTheDocument();

    expect(
      getGuestTable().queryByText(
        'Demo Guest Two'
      )
    ).not.toBeInTheDocument();
  });

  test('filters guests by RSVP status', () => {
    renderPage();

    fireEvent.change(
      screen.getByLabelText('RSVP', {
        exact: true
      }),
      {
        target: {
          value: 'Confirmed'
        }
      }
    );

    expect(
      getGuestTable().getByText(
        'Demo Guest One'
      )
    ).toBeInTheDocument();

    expect(
      getGuestTable().queryByText(
        'Demo Guest Two'
      )
    ).not.toBeInTheDocument();
  });

  test('requires confirmation before removing a guest', () => {
    renderPage();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remove Demo Guest One'
      })
    );

    expect(
      getGuestTable().getByText(
        'Demo Guest One'
      )
    ).toBeInTheDocument();

    expect(saveEventRecord).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Confirm removal of Demo Guest One'
      })
    );

    expect(
      getGuestTable().queryByText(
        'Demo Guest One'
      )
    ).not.toBeInTheDocument();

    expect(mockRecord.guests).toHaveLength(1);

    expect(
      screen.queryByRole('button', {
        name: 'Check in Demo Guest One'
      })
    ).not.toBeInTheDocument();
  });

  test('renames an existing guest group', () => {
    renderPage();

    fireEvent.change(
      screen.getByLabelText('Group to rename'),
      {
        target: {
          value: 'Family'
        }
      }
    );

    fireEvent.change(
      screen.getByLabelText('New group name'),
      {
        target: {
          value: 'Relatives'
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Rename group'
      })
    );

    expect(
      mockRecord.guests[0].group
    ).toBe('Relatives');
  });

  test('previews invitations without sending them', () => {
    renderPage();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Preview invitation for Demo Guest One'
      })
    );

    expect(
      screen.getByRole('heading', {
        name: 'Invitation preview'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        /No invitation has been sent/i
      )
    ).toBeInTheDocument();
  });

  test('handles unavailable events', () => {
    renderPage('unknown-event');

    expect(
      screen.getByRole('heading', {
        name: 'Guest list unavailable'
      })
    ).toBeInTheDocument();
  });
});