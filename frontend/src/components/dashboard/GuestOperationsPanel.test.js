import {
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';

import GuestOperationsPanel from './GuestOperationsPanel';

import {
  importGuestCsv
} from '../../utils/guestOperations';

jest.mock('../../utils/guestOperations', () => ({
  ...jest.requireActual(
    '../../utils/guestOperations'
  ),

  importGuestCsv: jest.fn()
}));

const guests = [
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
];

const CSV = [
  'name,email,group,status',
  'New Guest,new@example.com,Friends,Pending'
].join('\n');

beforeEach(() => {
  jest.clearAllMocks();

  importGuestCsv.mockReturnValue({
    success: true,

    event: {
      id: 'event-1',

      guests: [
        ...guests,
        {
          id: 'guest-3',
          name: 'New Guest',
          email: 'new@example.com',
          group: 'Friends',
          status: 'Pending'
        }
      ]
    },

    importedCount: 1,
    skippedCount: 0
  });
});

function renderPanel() {
  const onGuestsUpdated = jest.fn();

  render(
    <GuestOperationsPanel
      eventId="event-1"
      guests={guests}
      onGuestsUpdated={onGuestsUpdated}
    />
  );

  return onGuestsUpdated;
}

function enterCsv(text = CSV) {
  fireEvent.change(
    screen.getByLabelText(
      'CSV guest information'
    ),
    {
      target: {
        value: text
      }
    }
  );

  fireEvent.click(
    screen.getByRole('button', {
      name: 'Validate CSV'
    })
  );
}

describe('Guest operations panel', () => {
  test('validates CSV before importing', () => {
    renderPanel();

    enterCsv();

    expect(
      screen.getByText(
        '1 guest ready to import.'
      )
    ).toBeInTheDocument();

    expect(importGuestCsv).not.toHaveBeenCalled();

    expect(
      screen.getByRole('button', {
        name: 'Import guests'
      })
    ).toBeEnabled();
  });

  test('rejects invalid CSV information', () => {
    renderPanel();

    enterCsv('not a valid CSV');

    expect(
      screen.getByRole('alert')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Import guests'
      })
    ).toBeDisabled();
  });

  test('imports validated guests', () => {
    const onGuestsUpdated = renderPanel();

    enterCsv();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Import guests'
      })
    );

    expect(importGuestCsv).toHaveBeenCalledWith(
      'event-1',
      CSV
    );

    expect(onGuestsUpdated).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'event-1'
      })
    );

    expect(
      screen.getByText(
        '1 imported. 0 duplicates skipped.'
      )
    ).toBeInTheDocument();
  });

  test('reads a selected CSV file', async () => {
    renderPanel();

    const file = new File(
      [CSV],
      'guests.csv',
      {
        type: 'text/csv'
      }
    );

    Object.defineProperty(file, 'text', {
      configurable: true,

      value: () => Promise.resolve(CSV)
    });

    fireEvent.change(
      screen.getByLabelText(
        'Choose a CSV file'
      ),
      {
        target: {
          files: [file]
        }
      }
    );

    await waitFor(() => {
      expect(
        screen.getByLabelText(
          'CSV guest information'
        )
      ).toHaveValue(CSV);
    });
  });

  test('checks in a confirmed guest', () => {
    renderPanel();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Check in Demo Guest One'
      })
    );

    expect(
      screen.getByText(
        'Guest marked as present.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Undo check-in for Demo Guest One'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Check in Demo Guest One'
      })
    ).not.toBeInTheDocument();
  });

  test('reverses a demonstration check-in', () => {
    renderPanel();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Check in Demo Guest One'
      })
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Undo check-in for Demo Guest One'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Check in Demo Guest One'
      })
    ).toBeEnabled();
  });

  test('prevents pending guests from checking in', () => {
    renderPanel();

    expect(
      screen.getByRole('button', {
        name: 'Check in Demo Guest Two'
      })
    ).toBeDisabled();
  });
});