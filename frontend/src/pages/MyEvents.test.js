import {
  render,
  screen,
  fireEvent,
  within
} from '@testing-library/react';

import {
  MemoryRouter,
  useLocation
} from 'react-router-dom';

import MyEvents from './MyEvents';

import {
  loadEventCollection,
  EVENT_STATUSES
} from '../utils/eventCollectionStorage';

import {
  getDashboardStats
} from '../components/dashboard/DashboardStats';

import {
  getFeaturedEvent
} from '../components/dashboard/FeaturedEvent';

jest.mock('../components/Navbar', () => () => null);

jest.mock('../components/Footer', () => () => null);

jest.mock('../utils/eventCollectionStorage', () => ({
  ...jest.requireActual('../utils/eventCollectionStorage'),
  loadEventCollection: jest.fn()
}));

function createEvents() {
  return [
    {
      id: 'event-1',
      status: EVENT_STATUSES.DRAFT,
      event: {
        title: 'Summer Wedding',
        description: 'Outdoor celebration',
        type: 'WEDDING',
        city: 'Cairo',
        startDate: '2027-06-15T10:00:00Z',
        endDate: '2027-06-15T18:00:00Z',
        guestCount: '100',
        plannedBudget: '50000'
      },
      venue: {
        externalVenueName: 'Royal Garden',
        externalVenueAddress: 'Garden Road',
        externalVenueCity: 'Cairo'
      },
      selectedServices: [],
      expenses: [],
      guests: [],
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-10T10:00:00Z'
    },
    {
      id: 'event-2',
      status: EVENT_STATUSES.PLANNED,
      event: {
        title: 'Birthday Party',
        description: 'Family celebration',
        type: 'BIRTHDAY',
        city: 'Alexandria',
        startDate: '2027-03-10T10:00:00Z',
        endDate: '2027-03-10T18:00:00Z',
        guestCount: '25',
        plannedBudget: '10000'
      },
      venue: {},
      selectedServices: [],
      expenses: [],
      guests: [],
      createdAt: '2026-12-03T10:00:00Z',
      updatedAt: '2026-12-12T10:00:00Z'
    },
    {
      id: 'event-3',
      status: EVENT_STATUSES.COMPLETED,
      event: {
        title: 'Annual Conference',
        description: 'Business meeting',
        type: 'CORPORATE',
        city: 'Giza',
        startDate: '2026-11-10T10:00:00Z',
        endDate: '2026-11-10T18:00:00Z',
        guestCount: '200',
        plannedBudget: '40000'
      },
      venue: {},
      selectedServices: [],
      expenses: [],
      guests: [],
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-15T10:00:00Z'
    }
  ];
}

function LocationDisplay() {
  const location = useLocation();

  return (
    <div data-testid="current-location">
      {location.pathname}{location.search}
    </div>
  );
}

function renderDashboard(events = createEvents()) {
  loadEventCollection.mockReturnValue({
    success: true,
    events
  });

  return render(
    <MemoryRouter initialEntries={['/my-events']}>
      <MyEvents />
      <LocationDisplay />
    </MemoryRouter>
  );
}

function renderWithCurrentStorage() {
  return render(
    <MemoryRouter initialEntries={['/my-events']}>
      <MyEvents />
      <LocationDisplay />
    </MemoryRouter>
  );
}

function getCollection() {
  return screen.getByRole('region', {
    name: 'Your events.'
  });
}

function getFilters() {
  return screen.getByRole('region', {
    name: 'Search and filter events'
  });
}

function getFeatured() {
  return screen.getByRole('region', {
    name: 'Next upcoming event'
  });
}

function getChecklist() {
  return screen.getByRole('region', {
    name: 'Event planning checklist'
  });
}

function getCardTitles() {
  return within(getCollection())
    .getAllByRole('article')
    .map((card) =>
      within(card).getByRole('heading', {
        level: 3
      }).textContent
    );
}

function getEventCard(title) {
  return within(getCollection())
    .getAllByRole('article')
    .find((card) =>
      within(card).queryByRole('heading', {
        name: title,
        level: 3
      })
    );
}

beforeEach(() => {
  jest.clearAllMocks();

  jest.spyOn(Date, 'now').mockReturnValue(
    new Date('2026-12-16T00:00:00Z').getTime()
  );

  jest.spyOn(window, 'scrollTo')
    .mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Dashboard statistics calculations', () => {
  test('calculates the total number of events', () => {
    expect(
      getDashboardStats(createEvents()).totalEvents
    ).toBe(3);
  });

  test('calculates upcoming events', () => {
    expect(
      getDashboardStats(createEvents()).upcomingEvents
    ).toBe(2);
  });

  test('calculates events in planning', () => {
    expect(
      getDashboardStats(createEvents()).planningEvents
    ).toBe(1);
  });

  test('calculates the total planned budget', () => {
    expect(
      getDashboardStats(createEvents()).totalBudget
    ).toBe(100000);
  });

  test('returns zero statistics for an empty collection', () => {
    expect(getDashboardStats([])).toMatchObject({
      totalEvents: 0,
      upcomingEvents: 0,
      planningEvents: 0,
      totalBudget: 0
    });
  });

  test('ignores invalid event records', () => {
    const events = [
      null,
      {},
      ...createEvents()
    ];

    expect(
      getDashboardStats(events).totalEvents
    ).toBe(3);
  });

  test('ignores negative and invalid budgets', () => {
    const events = createEvents();

    events[0].event.plannedBudget = '-100';
    events[1].event.plannedBudget = 'invalid';

    expect(
      getDashboardStats(events).totalBudget
    ).toBe(40000);
  });
});

describe('Featured event selection', () => {
  test('selects the nearest upcoming event', () => {
    expect(
      getFeaturedEvent(createEvents()).id
    ).toBe('event-2');
  });

  test('returns null for an empty collection', () => {
    expect(getFeaturedEvent([])).toBeNull();
  });

  test('returns null for invalid collections', () => {
    expect(getFeaturedEvent(null)).toBeNull();
    expect(getFeaturedEvent({})).toBeNull();
  });

  test('excludes completed events', () => {
    const events = createEvents();

    events[2].event.startDate =
      '2027-01-01T10:00:00Z';

    expect(
      getFeaturedEvent(events).id
    ).toBe('event-2');
  });

  test('excludes events with invalid dates', () => {
    const events = createEvents();

    events[1].event.startDate = 'invalid';

    expect(
      getFeaturedEvent(events).id
    ).toBe('event-1');
  });

  test('excludes past events', () => {
    const events = createEvents();

    events[0].event.startDate =
      '2026-01-01T10:00:00Z';

    events[1].event.startDate =
      '2026-02-01T10:00:00Z';

    expect(getFeaturedEvent(events)).toBeNull();
  });

  test('preserves the original event collection', () => {
    const events = createEvents();
    const original = JSON.parse(JSON.stringify(events));

    getFeaturedEvent(events);

    expect(events).toEqual(original);
  });
});

describe('My Events dashboard rendering', () => {
  test('renders the dashboard heading', () => {
    renderDashboard();

    expect(
      screen.getByRole('heading', {
        name: 'Beautiful moments start here.'
      })
    ).toBeInTheDocument();
  });

  test('renders the local storage privacy notice', () => {
    renderDashboard();

    expect(
      screen.getByText('Saved on this browser.')
    ).toBeInTheDocument();
  });

  test('renders all four statistics cards', () => {
    renderDashboard();

    const statistics = screen.getByRole('region', {
      name: 'Event statistics'
    });

    expect(
      within(statistics).getAllByRole('article')
    ).toHaveLength(4);

    expect(
      within(statistics).getByText('Total events')
    ).toBeInTheDocument();

    expect(
      within(statistics).getByText('Upcoming events')
    ).toBeInTheDocument();

    expect(
      within(statistics).getByText('Events in planning')
    ).toBeInTheDocument();

    expect(
      within(statistics).getByText('Total planned budget')
    ).toBeInTheDocument();
  });

  test('renders all saved event cards', () => {
    renderDashboard();

    expect(getCardTitles()).toEqual([
      'Birthday Party',
      'Summer Wedding',
      'Annual Conference'
    ]);
  });

  test('renders the featured upcoming event', () => {
    renderDashboard();

    expect(
      within(getFeatured()).getByRole('heading', {
        name: 'Birthday Party'
      })
    ).toBeInTheDocument();
  });

  test('renders the featured event planning progress', () => {
    renderDashboard();

    expect(
      screen.getByRole('progressbar', {
        name: 'Featured event planning progress'
      })
    ).toHaveAttribute('value', '100');
  });

  test('renders the planning checklist', () => {
    renderDashboard();

    expect(
      within(getChecklist()).getAllByRole('listitem')
    ).toHaveLength(6);
  });

  test('renders completed checklist progress', () => {
    renderDashboard();

    expect(
      screen.getByRole('progressbar', {
        name: 'Planning checklist progress'
      })
    ).toHaveAttribute('value', '100');
  });

  test('renders skipped optional planning sections', () => {
    renderDashboard();

    expect(
      within(getChecklist()).getAllByText('Skipped')
    ).toHaveLength(3);
  });

  test('renders draft event planning progress', () => {
    renderDashboard();

    expect(
      screen.getByRole('progressbar', {
        name: 'Planning progress for Summer Wedding'
      })
    ).toHaveAttribute('value', '50');
  });

  test('renders the selected venue name', () => {
    renderDashboard();

    expect(
      within(
        getEventCard('Summer Wedding')
      ).getByText('Royal Garden')
    ).toBeInTheDocument();
  });

  test('renders the expected guest count', () => {
    renderDashboard();

    expect(
      within(
        getEventCard('Summer Wedding')
      ).getByText('100 guests')
    ).toBeInTheDocument();
  });

  test('renders completed event status', () => {
    renderDashboard();

    expect(
      within(
        getEventCard('Annual Conference')
      ).getByText('Completed')
    ).toBeInTheDocument();
  });
});

describe('Dashboard empty states', () => {
  test('renders the empty event collection message', () => {
    renderDashboard([]);

    expect(
      screen.getByRole('heading', {
        name: 'Your story starts here.'
      })
    ).toBeInTheDocument();
  });

  test('renders the empty featured event message', () => {
    renderDashboard([]);

    expect(
      screen.getByRole('heading', {
        name: 'Your next celebration awaits.'
      })
    ).toBeInTheDocument();
  });

  test('renders the empty planning checklist message', () => {
    renderDashboard([]);

    expect(
      screen.getByRole('heading', {
        name: 'Your journey starts here.'
      })
    ).toBeInTheDocument();
  });

  test('renders zero matching events', () => {
    renderDashboard([]);

    expect(
      within(getFilters()).getByRole('status')
    ).toHaveTextContent('Showing 0 of 0 events');
  });

  test('uses a draft checklist when no upcoming event exists', () => {
    const events = createEvents();

    events[0].event.startDate =
      '2026-01-01T10:00:00Z';

    events[0].event.endDate =
      '2026-01-01T18:00:00Z';

    events[1].event.startDate =
      '2026-02-01T10:00:00Z';

    events[1].event.endDate =
      '2026-02-01T18:00:00Z';

    renderDashboard(events);

    const overview = screen.getByRole('complementary', {
      name: 'Event planning overview'
    });

    expect(
      within(overview).getByRole('heading', {
        name: 'Summer Wedding'
      })
    ).toBeInTheDocument();
  });
});

describe('Dashboard filtering controls', () => {
  test('searches events by title', () => {
    renderDashboard();

    fireEvent.change(
      screen.getByLabelText('Search events'),
      {
        target: { value: 'Summer' }
      }
    );

    expect(getCardTitles()).toEqual([
      'Summer Wedding'
    ]);
  });

  test('searches events by venue name', () => {
    renderDashboard();

    fireEvent.change(
      screen.getByLabelText('Search events'),
      {
        target: { value: 'Royal Garden' }
      }
    );

    expect(getCardTitles()).toEqual([
      'Summer Wedding'
    ]);
  });

  test('filters events by status', () => {
    renderDashboard();

    fireEvent.change(
      screen.getByLabelText('Status'),
      {
        target: { value: 'COMPLETED' }
      }
    );

    expect(getCardTitles()).toEqual([
      'Annual Conference'
    ]);
  });

  test('filters events by type', () => {
    renderDashboard();

    fireEvent.change(
      screen.getByLabelText('Event type'),
      {
        target: { value: 'BIRTHDAY' }
      }
    );

    expect(getCardTitles()).toEqual([
      'Birthday Party'
    ]);
  });

  test('sorts events alphabetically', () => {
    renderDashboard();

    fireEvent.change(
      screen.getByLabelText('Sort by'),
      {
        target: { value: 'NAME' }
      }
    );

    expect(getCardTitles()).toEqual([
      'Annual Conference',
      'Birthday Party',
      'Summer Wedding'
    ]);
  });

  test('sorts events by oldest creation date', () => {
    renderDashboard();

    fireEvent.change(
      screen.getByLabelText('Sort by'),
      {
        target: { value: 'OLDEST' }
      }
    );

    expect(getCardTitles()).toEqual([
      'Annual Conference',
      'Summer Wedding',
      'Birthday Party'
    ]);
  });

  test('updates the filtered event count', () => {
    renderDashboard();

    fireEvent.change(
      screen.getByLabelText('Status'),
      {
        target: { value: 'DRAFT' }
      }
    );

    expect(
      within(getFilters()).getByRole('status')
    ).toHaveTextContent('Showing 1 of 3 events');
  });

  test('renders a no-results message', () => {
    renderDashboard();

    fireEvent.change(
      screen.getByLabelText('Search events'),
      {
        target: { value: 'nonexistent event' }
      }
    );

    expect(
      screen.getByRole('heading', {
        name: 'No matching events.'
      })
    ).toBeInTheDocument();
  });

  test('resets filters using the filter controls', () => {
    renderDashboard();

    fireEvent.change(
      screen.getByLabelText('Status'),
      {
        target: { value: 'DRAFT' }
      }
    );

    fireEvent.click(
      within(getFilters()).getByRole('button', {
        name: 'Reset filters'
      })
    );

    expect(
      screen.getByLabelText('Status')
    ).toHaveValue('ALL');

    expect(getCardTitles()).toHaveLength(3);
  });

  test('resets filters from the no-results message', () => {
    renderDashboard();

    fireEvent.change(
      screen.getByLabelText('Search events'),
      {
        target: { value: 'nonexistent event' }
      }
    );

    const resetButtons = within(getCollection())
      .getAllByRole('button', {
        name: 'Reset filters'
      });

    fireEvent.click(
      resetButtons[resetButtons.length - 1]
    );

    expect(
      screen.getByLabelText('Search events')
    ).toHaveValue('');

    expect(getCardTitles()).toHaveLength(3);
  });

  test('preserves the featured event while filtering', () => {
    renderDashboard();

    fireEvent.change(
      screen.getByLabelText('Status'),
      {
        target: { value: 'DRAFT' }
      }
    );

    expect(
      within(getFeatured()).getByRole('heading', {
        name: 'Birthday Party'
      })
    ).toBeInTheDocument();
  });
});

describe('Dashboard navigation', () => {
  test('opens a new event from the header', () => {
    renderDashboard();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Create an event',
        exact: true
      })
    );

    expect(
      screen.getByTestId('current-location')
    ).toHaveTextContent('/event-builder?mode=new');
  });

  test('opens a new event from the empty collection', () => {
    renderDashboard([]);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Create your first event'
      })
    );

    expect(
      screen.getByTestId('current-location')
    ).toHaveTextContent('/event-builder?mode=new');
  });

  test('opens the correct draft event', () => {
    renderDashboard();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Continue Planning: Summer Wedding'
      })
    );

    expect(
      screen.getByTestId('current-location')
    ).toHaveTextContent(
      '/event-builder?eventId=event-1'
    );
  });

  test('opens the correct planned event', () => {
    renderDashboard();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'View Event: Birthday Party'
      })
    );

    expect(
      screen.getByTestId('current-location')
    ).toHaveTextContent(
      '/event-builder?eventId=event-2'
    );
  });

  test('opens the correct completed event', () => {
    renderDashboard();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'View Event: Annual Conference'
      })
    );

    expect(
      screen.getByTestId('current-location')
    ).toHaveTextContent(
      '/event-builder?eventId=event-3'
    );
  });

  test('opens the featured event', () => {
    renderDashboard();

    fireEvent.click(
      within(getFeatured()).getByRole('button', {
        name: 'View Event'
      })
    );

    expect(
      screen.getByTestId('current-location')
    ).toHaveTextContent(
      '/event-builder?eventId=event-2'
    );
  });

  test('opens the event from its planning checklist', () => {
    renderDashboard();

    fireEvent.click(
      within(getChecklist()).getByRole('button', {
        name: 'View event plan'
      })
    );

    expect(
      screen.getByTestId('current-location')
    ).toHaveTextContent(
      '/event-builder?eventId=event-2'
    );
  });
});

describe('Dashboard storage handling', () => {
  test('renders a storage error message', () => {
    loadEventCollection.mockReturnValue({
      success: false,
      events: [],
      error: 'Unable to read saved events.'
    });

    renderWithCurrentStorage();

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'Unable to read saved events.'
    );
  });

  test('disables event creation when storage fails', () => {
    loadEventCollection.mockReturnValue({
      success: false,
      events: []
    });

    renderWithCurrentStorage();

    expect(
      screen.getByRole('button', {
        name: 'Create an event',
        exact: true
      })
    ).toBeDisabled();
  });

  test('does not render statistics when storage fails', () => {
    loadEventCollection.mockReturnValue({
      success: false,
      events: []
    });

    renderWithCurrentStorage();

    expect(
      screen.queryByRole('region', {
        name: 'Event statistics'
      })
    ).not.toBeInTheDocument();
  });

  test('recovers after retrying a storage error', () => {
    loadEventCollection.mockReturnValueOnce({
      success: false,
      events: [],
      error: 'Unable to load events.'
    });

    loadEventCollection.mockReturnValue({
      success: true,
      events: createEvents()
    });

    renderWithCurrentStorage();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Try again'
      })
    );

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument();

    expect(getCardTitles()).toHaveLength(3);
  });

  test('renders storage warnings', () => {
    loadEventCollection.mockReturnValue({
      success: true,
      events: createEvents(),
      warning: 'An older draft could not be loaded.'
    });

    renderWithCurrentStorage();

    expect(
      screen.getByText(
        'An older draft could not be loaded.'
      )
    ).toBeInTheDocument();
  });

  test('refreshes events when the window receives focus', () => {
    renderDashboard([]);

    loadEventCollection.mockReturnValue({
      success: true,
      events: createEvents()
    });

    fireEvent(window, new Event('focus'));

    expect(getCardTitles()).toHaveLength(3);
  });

  test('refreshes events when browser storage changes', () => {
    renderDashboard([]);

    loadEventCollection.mockReturnValue({
      success: true,
      events: createEvents()
    });

    fireEvent(window, new Event('storage'));

    expect(getCardTitles()).toHaveLength(3);
  });
});