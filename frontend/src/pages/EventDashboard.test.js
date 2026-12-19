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

import EventDashboard from './EventDashboard';

import {
  getEventById,
  EVENT_STATUSES
} from '../utils/eventCollectionStorage';

import {
  downloadEventSummary
} from '../utils/eventDashboard';

import {
  loadEventChecklist,
  saveEventChecklist
} from '../utils/eventDashboardChecklist';

jest.mock('../components/Navbar', () => {
  return function MockNavbar() {
    return <nav aria-label="Main navigation">Gather</nav>;
  };
});

jest.mock('../components/Footer', () => {
  return function MockFooter() {
    return <footer>Gather Footer</footer>;
  };
});

jest.mock('../utils/eventCollectionStorage', () => ({
  ...jest.requireActual('../utils/eventCollectionStorage'),
  getEventById: jest.fn()
}));

jest.mock('../utils/eventDashboard', () => ({
  ...jest.requireActual('../utils/eventDashboard'),
  downloadEventSummary: jest.fn()
}));

const eventRecord = {
  id: 'event-1',

  status: EVENT_STATUSES.PLANNED,

  event: {
    title: 'Garden Wedding',
    type: 'WEDDING',
    occasion: 'wedding',
    description: 'An outdoor wedding celebration',
    startDate: '2027-01-20T16:00:00',
    endDate: '2027-01-20T23:00:00',
    timeZone: 'Africa/Cairo',
    city: 'Cairo',
    guestCount: '150',
    plannedBudget: '100000'
  },

  venue: {
    venueId: '',
    externalVenueName: 'Private Garden',
    externalVenueCity: 'Cairo',
    externalVenueAddress: 'New Cairo'
  },

  selectedServices: [
    'Photography',
    'Catering'
  ],

  expenses: [
    {
      id: 'expense-1',
      category: 'Venue',
      description: 'Venue reservation',
      amount: '45000'
    }
  ],

  guests: [
    {
      id: 'guest-1',
      name: 'Private Guest One',
      email: 'private-one@example.com',
      status: 'Confirmed'
    },
    {
      id: 'guest-2',
      name: 'Private Guest Two',
      email: 'private-two@example.com',
      status: 'Pending'
    },
    {
      id: 'guest-3',
      name: 'Private Guest Three',
      email: 'private-three@example.com',
      status: 'Declined'
    }
  ]
};

function renderDashboard(eventId = 'event-1') {
  return render(
    <MemoryRouter
      initialEntries={[
        `/my-events/${eventId}/dashboard`
      ]}
    >
      <Routes>
        <Route
          path="/my-events/:eventId/dashboard"
          element={<EventDashboard />}
        />
      </Routes>
    </MemoryRouter>
  );
}

function getChecklistSection() {
  return screen.getByRole('region', {
    name: 'Your personal checklist'
  });
}

function addTask(title) {
  const section = getChecklistSection();

  fireEvent.change(
    within(section).getByLabelText('Add a task'),
    {
      target: {
        value: title
      }
    }
  );

  fireEvent.click(
    within(section).getByRole('button', {
      name: 'Add task'
    })
  );
}

beforeEach(() => {
  window.localStorage.clear();

  jest.clearAllMocks();

  getEventById.mockReturnValue({
    success: true,
    found: true,
    event: eventRecord
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Event Dashboard rendering', () => {
  test('loads the requested event', () => {
    renderDashboard();

    expect(getEventById).toHaveBeenCalledWith(
      'event-1'
    );

    expect(
      screen.getByRole('heading', {
        name: 'Garden Wedding',
        level: 1
      })
    ).toBeInTheDocument();
  });

  test('displays the event status', () => {
    renderDashboard();

    expect(
      screen.getByText('Planned', {
        selector: '.gather-event-dashboard-event-status'
      })
    ).toBeInTheDocument();
  });

  test('displays the event description', () => {
    renderDashboard();

    expect(
      screen.getByText(
        'An outdoor wedding celebration'
      )
    ).toBeInTheDocument();
  });

  test('displays the event time zone', () => {
    renderDashboard();

    expect(
      screen.getByText('Africa/Cairo')
    ).toBeInTheDocument();
  });

  test('displays the external venue information', () => {
    renderDashboard();

    expect(
      screen.getByRole('heading', {
        name: 'Private Garden'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText('External venue')
    ).toBeInTheDocument();

    expect(
      screen.getByText('New Cairo')
    ).toBeInTheDocument();
  });

  test('displays the selected services', () => {
    renderDashboard();

    expect(
      screen.getByText('Photography')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Catering')
    ).toBeInTheDocument();
  });

  test('displays the planning checklist', () => {
    renderDashboard();

    expect(
      screen.getByRole('heading', {
        name: 'Planning checklist'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('progressbar', {
        name: 'Overall planning progress'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('progressbar', {
        name: 'Event planning progress'
      })
    ).toBeInTheDocument();
  });

  test('displays the guest overview', () => {
    renderDashboard();

    expect(
      screen.getByRole('heading', {
        name: 'Guest overview'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText('Confirmed', {
        selector: '.gather-event-dashboard-metric-label'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText('Declined', {
        selector: '.gather-event-dashboard-metric-label'
      })
    ).toBeInTheDocument();
  });

  test('does not expose private guest contact information', () => {
    renderDashboard();

    expect(
      screen.queryByText('Private Guest One')
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText('private-one@example.com')
    ).not.toBeInTheDocument();
  });

  test('displays the budget overview', () => {
    renderDashboard();

    expect(
      screen.getByRole('heading', {
        name: 'Budget overview'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText('Planned budget')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Remaining budget')
    ).toBeInTheDocument();
  });

  test('displays budget utilization', () => {
    renderDashboard();

    expect(
      screen.getByRole('progressbar', {
        name: 'Budget utilization'
      })
    ).toHaveAttribute('value', '45');
  });

  test('displays the local booking status', () => {
    renderDashboard();

    expect(
      screen.getByText('Request not prepared')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Not submitted')
    ).toBeInTheDocument();
  });

  test('explains the local booking limitations', () => {
    renderDashboard();

    expect(
      screen.getByText(
        /They do not represent confirmed reservations/
      )
    ).toBeInTheDocument();
  });

  test('displays the browser storage notice', () => {
    renderDashboard();

    expect(
      screen.getByText(
        /event planning information stored in this browser/
      )
    ).toBeInTheDocument();
  });
});

describe('Event Dashboard navigation', () => {
  test('links back to My Events', () => {
    renderDashboard();

    expect(
      screen.getByRole('link', {
        name: 'Back to My Events'
      })
    ).toHaveAttribute('href', '/my-events');
  });

  test('links to the correct guest management page', () => {
    renderDashboard();

    expect(
      screen.getByRole('link', {
        name: 'Manage guests'
      })
    ).toHaveAttribute(
      'href',
      '/my-events/event-1/guests'
    );
  });

  test('links to the correct budget management page', () => {
    renderDashboard();

    expect(
      screen.getByRole('link', {
        name: 'Manage budget'
      })
    ).toHaveAttribute(
      'href',
      '/my-events/event-1/budget'
    );
  });

  test('provides guest management through quick actions', () => {
    renderDashboard();

    expect(
      screen.getByRole('link', {
        name: 'Manage guest list'
      })
    ).toHaveAttribute(
      'href',
      '/my-events/event-1/guests'
    );
  });

  test('provides budget management through quick actions', () => {
    renderDashboard();

    expect(
      screen.getByRole('link', {
        name: 'Manage event budget'
      })
    ).toHaveAttribute(
      'href',
      '/my-events/event-1/budget'
    );
  });

  test('links to marketplace venue details', () => {
    getEventById.mockReturnValue({
      success: true,
      found: true,
      event: {
        ...eventRecord,
        venue: {
          venueId: 'venue-001'
        }
      }
    });

    renderDashboard();

    expect(
      screen.getByRole('link', {
        name: 'View venue details'
      })
    ).toHaveAttribute(
      'href',
      '/venues/venue-001'
    );
  });
});

describe('Personal checklist operations', () => {
  test('displays an empty checklist for a new event', () => {
    renderDashboard();

    expect(
      screen.getByText('No personal tasks yet')
    ).toBeInTheDocument();

    expect(
      screen.getByText('0 of 0 tasks completed')
    ).toBeInTheDocument();
  });

  test('adds a personal task', () => {
    renderDashboard();

    addTask('Confirm flower arrangements');

    expect(
      screen.getByRole('checkbox', {
        name: 'Confirm flower arrangements'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText('Task added.')
    ).toBeInTheDocument();

    expect(
      screen.getByText('0 of 1 tasks completed')
    ).toBeInTheDocument();
  });

  test('rejects an empty task title', () => {
    renderDashboard();

    addTask('   ');

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent('Enter a task name.');
  });

  test('clears the task input after a successful addition', () => {
    renderDashboard();

    addTask('Confirm photographer');

    expect(
      screen.getByLabelText('Add a task')
    ).toHaveValue('');
  });

  test('marks a personal task as completed', () => {
    renderDashboard();

    addTask('Confirm photographer');

    const checkbox = screen.getByRole('checkbox', {
      name: 'Confirm photographer'
    });

    fireEvent.click(checkbox);

    expect(checkbox).toBeChecked();

    expect(
      screen.getByText('1 of 1 tasks completed')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('progressbar', {
        name: 'Custom checklist progress'
      })
    ).toHaveAttribute('value', '100');
  });

  test('reopens a completed task', () => {
    renderDashboard();

    addTask('Confirm photographer');

    const checkbox = screen.getByRole('checkbox', {
      name: 'Confirm photographer'
    });

    fireEvent.click(checkbox);
    fireEvent.click(checkbox);

    expect(checkbox).not.toBeChecked();

    expect(
      screen.getByText('Task reopened.')
    ).toBeInTheDocument();
  });

  test('updates custom checklist progress independently', () => {
    renderDashboard();

    const originalProgress = screen.getByRole(
      'progressbar',
      {
        name: 'Overall planning progress'
      }
    ).getAttribute('value');

    addTask('Confirm photographer');
    addTask('Order flowers');

    fireEvent.click(
      screen.getByRole('checkbox', {
        name: 'Confirm photographer'
      })
    );

    expect(
      screen.getByRole('progressbar', {
        name: 'Custom checklist progress'
      })
    ).toHaveAttribute('value', '50');

    expect(
      screen.getByRole('progressbar', {
        name: 'Overall planning progress'
      })
    ).toHaveAttribute('value', originalProgress);
  });

  test('edits a personal task', () => {
    renderDashboard();

    addTask('Order flowers');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Edit Order flowers'
      })
    );

    fireEvent.change(
      screen.getByLabelText('Edit task'),
      {
        target: {
          value: 'Confirm flower delivery'
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Save',
        exact: true
      })
    );

    expect(
      screen.getByRole('checkbox', {
        name: 'Confirm flower delivery'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('checkbox', {
        name: 'Order flowers'
      })
    ).not.toBeInTheDocument();
  });

  test('cancels editing without changing the task', () => {
    renderDashboard();

    addTask('Order flowers');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Edit Order flowers'
      })
    );

    fireEvent.change(
      screen.getByLabelText('Edit task'),
      {
        target: {
          value: 'Changed task'
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cancel',
        exact: true
      })
    );

    expect(
      screen.getByRole('checkbox', {
        name: 'Order flowers'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByText('Changed task')
    ).not.toBeInTheDocument();
  });

  test('rejects an empty edited task title', () => {
    renderDashboard();

    addTask('Order flowers');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Edit Order flowers'
      })
    );

    fireEvent.change(
      screen.getByLabelText('Edit task'),
      {
        target: {
          value: ' '
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Save',
        exact: true
      })
    );

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent('Enter a task name.');

    expect(
      screen.getByLabelText('Edit task')
    ).toBeInTheDocument();
  });

  test('removes a personal task', () => {
    renderDashboard();

    addTask('Order flowers');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remove Order flowers'
      })
    );

    expect(
      screen.queryByRole('checkbox', {
        name: 'Order flowers'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('No personal tasks yet')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Task removed.')
    ).toBeInTheDocument();
  });
});

describe('Checklist persistence and isolation', () => {
  test('restores previously saved tasks', () => {
    saveEventChecklist('event-1', [
      {
        id: 'task-1',
        title: 'Confirm venue arrangements',
        completed: true
      }
    ]);

    renderDashboard();

    expect(
      screen.getByRole('checkbox', {
        name: 'Confirm venue arrangements'
      })
    ).toBeChecked();
  });

  test('persists new checklist tasks', () => {
    renderDashboard();

    addTask('Confirm photographer');

    expect(
      loadEventChecklist('event-1').tasks
    ).toEqual([
      {
        id: 'task-1',
        title: 'Confirm photographer',
        completed: false
      }
    ]);
  });

  test('persists task completion', () => {
    renderDashboard();

    addTask('Confirm photographer');

    fireEvent.click(
      screen.getByRole('checkbox', {
        name: 'Confirm photographer'
      })
    );

    expect(
      loadEventChecklist('event-1').tasks[0].completed
    ).toBe(true);
  });

  test('restores checklist changes after remounting', () => {
    const { unmount } = renderDashboard();

    addTask('Confirm photographer');

    unmount();

    renderDashboard();

    expect(
      screen.getByRole('checkbox', {
        name: 'Confirm photographer'
      })
    ).toBeInTheDocument();
  });

  test('does not display another event checklist', () => {
    saveEventChecklist('event-2', [
      {
        id: 'task-1',
        title: 'Another event task',
        completed: false
      }
    ]);

    renderDashboard();

    expect(
      screen.queryByText('Another event task')
    ).not.toBeInTheDocument();
  });

  test('preserves another event checklist when adding tasks', () => {
    const otherTasks = [
      {
        id: 'task-1',
        title: 'Another event task',
        completed: false
      }
    ];

    saveEventChecklist('event-2', otherTasks);

    renderDashboard();

    addTask('Current event task');

    expect(
      loadEventChecklist('event-2').tasks
    ).toEqual(otherTasks);
  });

  test('disables editing when checklist storage is corrupted', () => {
    window.localStorage.setItem(
      'gather.event-dashboard.checklist.v1.event-1',
      'invalid-json'
    );

    renderDashboard();

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'Unable to access your planning checklist.'
    );

    expect(
      screen.getByLabelText('Add a task')
    ).toBeDisabled();

    expect(
      screen.getByRole('button', {
        name: 'Add task'
      })
    ).toBeDisabled();
  });

  test('does not overwrite corrupted checklist data', () => {
    const key =
      'gather.event-dashboard.checklist.v1.event-1';

    window.localStorage.setItem(
      key,
      'invalid-json'
    );

    renderDashboard();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Add task'
      })
    );

    expect(
      window.localStorage.getItem(key)
    ).toBe('invalid-json');
  });

  test('handles checklist save failures without adding the task', () => {
    renderDashboard();

    jest.spyOn(
      Storage.prototype,
      'setItem'
    ).mockImplementation(() => {
      throw new Error('Storage unavailable');
    });

    addTask('Confirm photographer');

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'Your checklist could not be saved.'
    );

    expect(
      screen.queryByRole('checkbox', {
        name: 'Confirm photographer'
      })
    ).not.toBeInTheDocument();
  });
});

describe('Event summary export', () => {
  test('exports the current event summary', () => {
    renderDashboard();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Download event summary'
      })
    );

    expect(
      downloadEventSummary
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'event-1',
        title: 'Garden Wedding'
      }),
      []
    );
  });

  test('includes the current personal checklist in the export', () => {
    renderDashboard();

    addTask('Confirm photographer');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Download event summary'
      })
    );

    expect(
      downloadEventSummary
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'event-1'
      }),
      [
        {
          id: 'task-1',
          title: 'Confirm photographer',
          completed: false
        }
      ]
    );
  });

  test('supports exporting through quick actions', () => {
    renderDashboard();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Export event summary'
      })
    );

    expect(
      downloadEventSummary
    ).toHaveBeenCalledTimes(1);
  });

  test('handles export failures', () => {
    downloadEventSummary.mockImplementationOnce(() => {
      throw new Error('Export unavailable');
    });

    renderDashboard();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Download event summary'
      })
    );

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'The event summary could not be downloaded.'
    );
  });

  test('disables exports when the saved checklist is unavailable', () => {
    window.localStorage.setItem(
      'gather.event-dashboard.checklist.v1.event-1',
      'invalid-json'
    );

    renderDashboard();

    expect(
      screen.getByRole('button', {
        name: 'Download event summary'
      })
    ).toBeDisabled();

    expect(
      screen.getByRole('button', {
        name: 'Export event summary'
      })
    ).toBeDisabled();
  });
});

describe('Dashboard empty states and error handling', () => {
  test('handles an event that cannot be found', () => {
    getEventById.mockReturnValue({
      success: true,
      found: false,
      event: null
    });

    renderDashboard();

    expect(
      screen.getByRole('heading', {
        name: 'Event unavailable'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'The requested event could not be found.'
    );
  });

  test('handles event storage errors', () => {
    getEventById.mockReturnValue({
      success: false,
      error: 'Unable to access your saved events.'
    });

    renderDashboard();

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'Unable to access your saved events.'
    );
  });

  test('provides navigation when an event is unavailable', () => {
    getEventById.mockReturnValue({
      success: true,
      found: false,
      event: null
    });

    renderDashboard();

    expect(
      screen.getByRole('link', {
        name: 'Back to My Events'
      })
    ).toHaveAttribute('href', '/my-events');
  });

  test('handles an event without selected services', () => {
    getEventById.mockReturnValue({
      success: true,
      found: true,
      event: {
        ...eventRecord,
        selectedServices: []
      }
    });

    renderDashboard();

    expect(
      screen.getByRole('heading', {
        name: 'No services selected yet'
      })
    ).toBeInTheDocument();
  });

  test('handles an event without a selected venue', () => {
    getEventById.mockReturnValue({
      success: true,
      found: true,
      event: {
        ...eventRecord,
        venue: {}
      }
    });

    renderDashboard();

    expect(
      screen.getByRole('heading', {
        name: 'Venue not selected'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('link', {
        name: 'Explore venues'
      })
    ).toHaveAttribute('href', '/venues');
  });

  test('handles an event without a planned budget', () => {
    getEventById.mockReturnValue({
      success: true,
      found: true,
      event: {
        ...eventRecord,
        event: {
          ...eventRecord.event,
          plannedBudget: ''
        }
      }
    });

    renderDashboard();

    expect(
      screen.getByText(
        'Set a planned budget to monitor your remaining funds.'
      )
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('progressbar', {
        name: 'Budget utilization'
      })
    ).not.toBeInTheDocument();
  });

  test('displays a warning when expenses exceed the budget', () => {
    getEventById.mockReturnValue({
      success: true,
      found: true,
      event: {
        ...eventRecord,
        event: {
          ...eventRecord.event,
          plannedBudget: '10000'
        }
      }
    });

    renderDashboard();

    expect(
      screen.getByText(
        'Your recorded expenses exceed your planned budget.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByRole('progressbar', {
        name: 'Budget utilization'
      })
    ).toHaveAttribute('value', '100');
  });

  test('displays a prepared booking request without claiming confirmation', () => {
    getEventById.mockReturnValue({
      success: true,
      found: true,
      event: {
        ...eventRecord,
        bookingRequest: {
          signature: 'sample-signature',
          createdAt: '2026-12-19T12:00:00.000Z'
        }
      }
    });

    renderDashboard();

    expect(
      screen.getByText('Request draft prepared')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Not submitted')
    ).toBeInTheDocument();
  });
});