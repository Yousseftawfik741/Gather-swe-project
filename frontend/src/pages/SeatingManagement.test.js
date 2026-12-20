import {
  render,
  screen,
  fireEvent,
  within
} from '@testing-library/react';

import {
  MemoryRouter,
  Routes,
  Route
} from 'react-router-dom';

import SeatingManagement from './SeatingManagement';

import {
  getEventById,
  saveEventRecord
} from '../utils/eventCollectionStorage';

jest.mock('../components/Navbar', () => () => null);

jest.mock('../components/Footer', () => () => null);

jest.mock('../utils/eventCollectionStorage', () => ({
  getEventById: jest.fn(),
  saveEventRecord: jest.fn()
}));

function createEvent(overrides = {}) {
  return {
    id: 'event-1',
    status: 'DRAFT',
    event: {
      title: 'Summer Wedding'
    },
    guests: [
      {
        id: 'guest-1',
        name: 'Ahmed Hassan',
        email: 'ahmed@example.com',
        group: 'Family',
        status: 'Confirmed'
      },
      {
        id: 'guest-2',
        name: 'Sara Ali',
        email: 'sara@example.com',
        group: 'Friends',
        status: 'Pending'
      },
      {
        id: 'guest-3',
        name: 'Omar Adel',
        email: 'omar@example.com',
        group: 'Friends',
        status: 'Declined'
      }
    ],
    seatingPlan: {
      tables: []
    },
    ...overrides
  };
}

function createTable(overrides = {}) {
  return {
    id: 'table-1',
    name: 'Family Table',
    capacity: 8,
    guestIds: [],
    ...overrides
  };
}

function renderPage(eventId = 'event-1') {
  return render(
    <MemoryRouter
      initialEntries={[
        `/my-events/${eventId}/seating`
      ]}
    >
      <Routes>
        <Route
          path="/my-events/:eventId/seating"
          element={<SeatingManagement />}
        />
      </Routes>
    </MemoryRouter>
  );
}

function getStatistics() {
  return screen.getByRole('region', {
    name: 'Seating statistics'
  });
}

function getStatistic(label) {
  return within(getStatistics())
    .getByText(label, { exact: true })
    .closest('article');
}

function getTable(name) {
  return screen.getByRole('article', {
    name
  });
}

function enterTable(name, capacity = '8') {
  fireEvent.change(
    screen.getByLabelText('Table name'),
    {
      target: { value: name }
    }
  );

  fireEvent.change(
    screen.getByLabelText('Number of seats'),
    {
      target: { value: capacity }
    }
  );
}

function addTable(name, capacity = '8') {
  enterTable(name, capacity);

  fireEvent.click(
    screen.getByRole('button', {
      name: 'Create table',
      exact: true
    })
  );
}

function selectGuest(guestId) {
  fireEvent.change(
    screen.getByLabelText('Guest', {
      exact: true
    }),
    {
      target: { value: guestId }
    }
  );
}

function selectTable(tableId) {
  fireEvent.change(
    screen.getByLabelText('Table', {
      exact: true
    }),
    {
      target: { value: tableId }
    }
  );
}

function assignGuest(guestId, tableId) {
  selectGuest(guestId);
  selectTable(tableId);

  fireEvent.click(
    screen.getByRole('button', {
      name: 'Assign guest',
      exact: true
    })
  );
}

describe('Seating Management', () => {
  let storedEvent;

  beforeEach(() => {
    jest.resetAllMocks();

    storedEvent = createEvent();

    getEventById.mockImplementation((eventId) => {
      if (eventId !== storedEvent.id) {
        return {
          success: true,
          found: false,
          event: null
        };
      }

      return {
        success: true,
        found: true,
        event: storedEvent
      };
    });

    saveEventRecord.mockImplementation((event) => {
      storedEvent = event;

      return {
        success: true,
        event: storedEvent,
        events: [storedEvent],
        savedAt: '2026-12-20T10:00:00.000Z'
      };
    });
  });

  describe('Page rendering', () => {
    test('renders the seating management heading', () => {
      renderPage();

      expect(
        screen.getByRole('heading', {
          name: 'Seating management'
        })
      ).toBeInTheDocument();
    });

    test('displays the selected event name', () => {
      renderPage();

      expect(
        screen.getByText('Summer Wedding')
      ).toBeInTheDocument();
    });

    test('loads the event using its route identifier', () => {
      renderPage();

      expect(getEventById)
        .toHaveBeenCalledWith('event-1');
    });

    test('renders the initial seating statistics', () => {
      renderPage();

      expect(
        getStatistic('Total tables')
      ).toHaveTextContent('0');

      expect(
        getStatistic('Seated guests')
      ).toHaveTextContent('0');

      expect(
        getStatistic('Unassigned guests')
      ).toHaveTextContent('2');

      expect(
        getStatistic('Available seats')
      ).toHaveTextContent('0');
    });

    test('renders the empty seating plan', () => {
      renderPage();

      expect(
        screen.getByRole('heading', {
          name: 'No tables yet'
        })
      ).toBeInTheDocument();
    });

    test('includes confirmed and pending guests', () => {
      renderPage();

      const guestSelect =
        screen.getByLabelText('Guest', {
          exact: true
        });

      expect(
        within(guestSelect).getByRole('option', {
          name: /Ahmed Hassan/
        })
      ).toBeInTheDocument();

      expect(
        within(guestSelect).getByRole('option', {
          name: /Sara Ali/
        })
      ).toBeInTheDocument();
    });

    test('excludes declined guests from assignment', () => {
      renderPage();

      expect(
        screen.queryByRole('option', {
          name: /Omar Adel/
        })
      ).not.toBeInTheDocument();
    });

    test('disables assignment without selections', () => {
      renderPage();

      expect(
        screen.getByRole('button', {
          name: 'Assign guest',
          exact: true
        })
      ).toBeDisabled();
    });

    test('links to the selected event guest management page', () => {
      renderPage();

      expect(
        screen.getByRole('link', {
          name: 'Manage guests'
        })
      ).toHaveAttribute(
        'href',
        '/my-events/event-1/guests'
      );
    });

    test('links back to My Events', () => {
      renderPage();

      expect(
        screen.getByRole('link', {
          name: 'Back to My Events'
        })
      ).toHaveAttribute(
        'href',
        '/my-events'
      );
    });
  });

  describe('Table management', () => {
    test('creates a new table', () => {
      renderPage();

      addTable('Family Table', '8');

      expect(
        getTable('Family Table')
      ).toBeInTheDocument();

      expect(
        storedEvent.seatingPlan.tables
      ).toHaveLength(1);

      expect(
        storedEvent.seatingPlan.tables[0]
      ).toMatchObject({
        name: 'Family Table',
        capacity: 8,
        guestIds: []
      });
    });

    test('updates statistics after creating a table', () => {
      renderPage();

      addTable('Family Table', '10');

      expect(
        getStatistic('Total tables')
      ).toHaveTextContent('1');

      expect(
        getStatistic('Available seats')
      ).toHaveTextContent('10');
    });

    test('creates multiple independent tables', () => {
      renderPage();

      addTable('Family Table', '8');
      addTable('Friends Table', '6');

      expect(
        getTable('Family Table')
      ).toBeInTheDocument();

      expect(
        getTable('Friends Table')
      ).toBeInTheDocument();

      expect(
        storedEvent.seatingPlan.tables
      ).toHaveLength(2);

      expect(
        getStatistic('Available seats')
      ).toHaveTextContent('14');
    });

    test('rejects an empty table name', () => {
      renderPage();

      addTable('', '8');

      expect(
        screen.getByLabelText('Table name')
      ).toHaveAttribute('aria-invalid', 'true');

      expect(saveEventRecord)
        .not.toHaveBeenCalled();
    });

    test('rejects a whitespace-only table name', () => {
      renderPage();

      addTable('   ', '8');

      expect(
        screen.getByLabelText('Table name')
      ).toHaveAttribute('aria-invalid', 'true');

      expect(saveEventRecord)
        .not.toHaveBeenCalled();
    });

    test.each([
      '0',
      '-1',
      '101',
      '2.5',
      ''
    ])('rejects invalid capacity %s', (capacity) => {
      renderPage();

      addTable('Family Table', capacity);

      expect(
        screen.getByLabelText('Number of seats')
      ).toHaveAttribute('aria-invalid', 'true');

      expect(saveEventRecord)
        .not.toHaveBeenCalled();
    });

    test('rejects duplicate table names', () => {
      storedEvent.seatingPlan.tables = [
        createTable()
      ];

      renderPage();

      addTable('family table', '6');

      expect(
        screen.getByLabelText('Table name')
      ).toHaveAttribute('aria-invalid', 'true');

      expect(saveEventRecord)
        .not.toHaveBeenCalled();
    });

    test('loads existing table values for editing', () => {
      storedEvent.seatingPlan.tables = [
        createTable()
      ];

      renderPage();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Edit Family Table'
        })
      );

      expect(
        screen.getByLabelText('Table name')
      ).toHaveValue('Family Table');

      expect(
        screen.getByLabelText('Number of seats')
      ).toHaveValue(8);

      expect(
        screen.getByRole('heading', {
          name: 'Edit table'
        })
      ).toBeInTheDocument();
    });

    test('updates an existing table', () => {
      storedEvent.seatingPlan.tables = [
        createTable()
      ];

      renderPage();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Edit Family Table'
        })
      );

      enterTable('Main Family Table', '12');

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Save changes'
        })
      );

      expect(
        getTable('Main Family Table')
      ).toBeInTheDocument();

      expect(
        storedEvent.seatingPlan.tables[0]
      ).toMatchObject({
        id: 'table-1',
        name: 'Main Family Table',
        capacity: 12
      });
    });

    test('preserves assigned guests when editing a table', () => {
      storedEvent.seatingPlan.tables = [
        createTable({
          guestIds: ['guest-1']
        })
      ];

      renderPage();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Edit Family Table'
        })
      );

      enterTable('Main Table', '10');

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Save changes'
        })
      );

      expect(
        storedEvent.seatingPlan.tables[0].guestIds
      ).toEqual(['guest-1']);
    });

    test('prevents capacity reduction below assigned guests', () => {
      storedEvent.seatingPlan.tables = [
        createTable({
          guestIds: ['guest-1', 'guest-2']
        })
      ];

      renderPage();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Edit Family Table'
        })
      );

      enterTable('Family Table', '1');

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Save changes'
        })
      );

      expect(
        screen.getByLabelText('Number of seats')
      ).toHaveAttribute('aria-invalid', 'true');

      expect(saveEventRecord)
        .not.toHaveBeenCalled();
    });

    test('cancels table editing without saving', () => {
      storedEvent.seatingPlan.tables = [
        createTable()
      ];

      renderPage();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Edit Family Table'
        })
      );

      enterTable('Changed Table', '12');

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Cancel',
          exact: true
        })
      );

      expect(
        getTable('Family Table')
      ).toBeInTheDocument();

      expect(
        screen.getByRole('heading', {
          name: 'Create a table'
        })
      ).toBeInTheDocument();

      expect(saveEventRecord)
        .not.toHaveBeenCalled();
    });

    test('requires confirmation before removing a table', () => {
      storedEvent.seatingPlan.tables = [
        createTable()
      ];

      renderPage();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Remove Family Table'
        })
      );

      expect(
        screen.getByRole('button', {
          name: 'Confirm removal of Family Table'
        })
      ).toBeInTheDocument();

      expect(saveEventRecord)
        .not.toHaveBeenCalled();
    });

    test('cancels table removal', () => {
      storedEvent.seatingPlan.tables = [
        createTable()
      ];

      renderPage();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Remove Family Table'
        })
      );

      fireEvent.click(
        within(getTable('Family Table'))
          .getByRole('button', {
            name: 'Cancel',
            exact: true
          })
      );

      expect(
        getTable('Family Table')
      ).toBeInTheDocument();

      expect(saveEventRecord)
        .not.toHaveBeenCalled();
    });

    test('removes a confirmed table', () => {
      storedEvent.seatingPlan.tables = [
        createTable()
      ];

      renderPage();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Remove Family Table'
        })
      );

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Confirm removal of Family Table'
        })
      );

      expect(
        storedEvent.seatingPlan.tables
      ).toEqual([]);

      expect(
        screen.queryByRole('article', {
          name: 'Family Table'
        })
      ).not.toBeInTheDocument();
    });

    test('returns guests to the unassigned list after table removal', () => {
      storedEvent.seatingPlan.tables = [
        createTable({
          guestIds: ['guest-1']
        })
      ];

      renderPage();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Remove Family Table'
        })
      );

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Confirm removal of Family Table'
        })
      );

      expect(
        getStatistic('Unassigned guests')
      ).toHaveTextContent('2');

      expect(
        storedEvent.guests
      ).toHaveLength(3);
    });
  });

  describe('Guest seating assignments', () => {
    beforeEach(() => {
      storedEvent.seatingPlan.tables = [
        createTable(),
        createTable({
          id: 'table-2',
          name: 'Friends Table',
          capacity: 6
        })
      ];
    });

    test('assigns a confirmed guest to a table', () => {
      renderPage();

      assignGuest('guest-1', 'table-1');

      expect(
        within(getTable('Family Table'))
          .getByText('Ahmed Hassan')
      ).toBeInTheDocument();

      expect(
        storedEvent.seatingPlan.tables[0].guestIds
      ).toEqual(['guest-1']);
    });

    test('assigns a pending guest to a table', () => {
      renderPage();

      assignGuest('guest-2', 'table-2');

      expect(
        storedEvent.seatingPlan.tables[1].guestIds
      ).toEqual(['guest-2']);
    });

    test('updates seating statistics after assignment', () => {
      renderPage();

      assignGuest('guest-1', 'table-1');

      expect(
        getStatistic('Seated guests')
      ).toHaveTextContent('1');

      expect(
        getStatistic('Unassigned guests')
      ).toHaveTextContent('1');

      expect(
        getStatistic('Available seats')
      ).toHaveTextContent('13');
    });

    test('displays the correct table occupancy', () => {
      renderPage();

      assignGuest('guest-1', 'table-1');

      expect(
        within(getTable('Family Table'))
          .getByText('1 of 8 seats assigned')
      ).toBeInTheDocument();

      expect(
        screen.getByRole('progressbar', {
          name: 'Seat occupancy for Family Table'
        })
      ).toHaveAttribute('value', '1');
    });

    test('moves a guest between tables', () => {
      storedEvent.seatingPlan.tables[0].guestIds = [
        'guest-1'
      ];

      renderPage();

      selectGuest('guest-1');
      selectTable('table-2');

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Move guest'
        })
      );

      expect(
        storedEvent.seatingPlan.tables[0].guestIds
      ).toEqual([]);

      expect(
        storedEvent.seatingPlan.tables[1].guestIds
      ).toEqual(['guest-1']);
    });

    test('unassigns a seated guest', () => {
      storedEvent.seatingPlan.tables[0].guestIds = [
        'guest-1'
      ];

      renderPage();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Unassign Ahmed Hassan from Family Table'
        })
      );

      expect(
        storedEvent.seatingPlan.tables[0].guestIds
      ).toEqual([]);

      expect(
        getStatistic('Unassigned guests')
      ).toHaveTextContent('2');
    });

    test('disables full tables for unassigned guests', () => {
      storedEvent.seatingPlan.tables[0] = createTable({
        capacity: 1,
        guestIds: ['guest-1']
      });

      renderPage();

      selectGuest('guest-2');

      expect(
        within(
          screen.getByLabelText('Table', {
            exact: true
          })
        ).getByRole('option', {
          name: /Family Table/
        })
      ).toBeDisabled();
    });

    test('displays the full table status', () => {
      storedEvent.seatingPlan.tables[0] = createTable({
        capacity: 1,
        guestIds: ['guest-1']
      });

      renderPage();

      expect(
        within(getTable('Family Table'))
          .getByText('Full', {
            exact: true
          })
      ).toBeInTheDocument();
    });

    test('selects a guest from the unassigned list', () => {
      renderPage();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Seat Ahmed Hassan'
        })
      );

      expect(
        screen.getByLabelText('Guest', {
          exact: true
        })
      ).toHaveValue('guest-1');
    });

    test('removes declined guests from existing seating assignments', () => {
      storedEvent.seatingPlan.tables[0].guestIds = [
        'guest-3'
      ];

      renderPage();

      expect(
        getStatistic('Seated guests')
      ).toHaveTextContent('0');

      expect(
        within(getTable('Family Table'))
          .queryByText('Omar Adel')
      ).not.toBeInTheDocument();
    });

    test('removes deleted guests from existing seating assignments', () => {
      storedEvent.seatingPlan.tables[0].guestIds = [
        'deleted-guest'
      ];

      renderPage();

      expect(
        getStatistic('Seated guests')
      ).toHaveTextContent('0');
    });
  });

  describe('Persistence and error handling', () => {
    test('preserves the seating plan after remounting', () => {
      const firstRender = renderPage();

      addTable('Family Table', '8');

      const tableId =
        storedEvent.seatingPlan.tables[0].id;

      assignGuest('guest-1', tableId);

      firstRender.unmount();

      renderPage();

      expect(
        within(getTable('Family Table'))
          .getByText('Ahmed Hassan')
      ).toBeInTheDocument();

      expect(
        getStatistic('Seated guests')
      ).toHaveTextContent('1');
    });

    test('preserves unrelated event information', () => {
      storedEvent = createEvent({
        event: {
          title: 'Summer Wedding',
          description: 'Wedding celebration',
          plannedBudget: 50000
        },
        status: 'DRAFT'
      });

      renderPage();

      addTable('Family Table', '8');

      expect(storedEvent).toMatchObject({
        id: 'event-1',
        event: {
          title: 'Summer Wedding',
          description: 'Wedding celebration',
          plannedBudget: 50000
        },
        status: 'DRAFT'
      });

      expect(storedEvent.guests)
        .toHaveLength(3);
    });

    test('does not display unsaved changes when persistence fails', () => {
      saveEventRecord.mockReturnValue({
        success: false,
        error: 'Unable to save seating plan.'
      });

      renderPage();

      addTable('Family Table', '8');

      expect(
        screen.getByRole('alert')
      ).toBeInTheDocument();

      expect(
        screen.queryByRole('article', {
          name: 'Family Table'
        })
      ).not.toBeInTheDocument();

      expect(
        storedEvent.seatingPlan.tables
      ).toEqual([]);
    });

    test('handles an unavailable event', () => {
      renderPage('missing-event');

      expect(
        screen.getByRole('heading', {
          name: 'Seating plan unavailable'
        })
      ).toBeInTheDocument();

      expect(saveEventRecord)
        .not.toHaveBeenCalled();
    });

    test('handles a storage loading failure', () => {
      getEventById.mockReturnValue({
        success: false,
        found: false,
        event: null,
        error: 'Unable to load event.'
      });

      renderPage();

      expect(
        screen.getByRole('alert')
      ).toBeInTheDocument();
    });

    test('allows retrying after a storage loading failure', () => {
      getEventById.mockReturnValueOnce({
        success: false,
        found: false,
        event: null,
        error: 'Unable to load event.'
      });

      renderPage();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Try again'
        })
      );

      expect(
        screen.getByRole('heading', {
          name: 'Seating management'
        })
      ).toBeInTheDocument();
    });

    test('supports older events without a seating plan', () => {
      delete storedEvent.seatingPlan;

      renderPage();

      expect(
        screen.getByRole('heading', {
          name: 'No tables yet'
        })
      ).toBeInTheDocument();

      addTable('Family Table', '8');

      expect(
        storedEvent.seatingPlan.tables
      ).toHaveLength(1);
    });

    test('supports events without guests', () => {
      storedEvent.guests = [];

      renderPage();

      expect(
        getStatistic('Unassigned guests')
      ).toHaveTextContent('0');

      expect(
        getStatistic('Seated guests')
      ).toHaveTextContent('0');
    });

    test('saves seating changes to the selected event', () => {
      storedEvent = createEvent({
        id: 'event-2',
        event: {
          title: 'Birthday Celebration'
        }
      });

      renderPage('event-2');

      addTable('Birthday Table', '6');

      expect(saveEventRecord)
        .toHaveBeenCalledWith(
          expect.objectContaining({
            id: 'event-2',
            event: {
              title: 'Birthday Celebration'
            }
          })
        );
    });
  });
});