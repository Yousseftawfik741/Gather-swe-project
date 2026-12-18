import {
  render,
  screen,
  fireEvent,
  cleanup
} from '@testing-library/react';

import {
  MemoryRouter,
  useLocation
} from 'react-router-dom';

import EventBuilder from './EventBuilder';

import {
  EVENT_STATUSES,
  createEventRecord,
  loadEventCollection,
  getEventById,
  saveEventRecord
} from '../utils/eventCollectionStorage';

jest.mock('../components/Navbar', () => () => null);

jest.mock('../components/Footer', () => () => null);

let originalCrypto;
let nextId;

function LocationDisplay() {
  const location = useLocation();

  return (
    <div data-testid="current-location">
      {location.pathname}{location.search}
    </div>
  );
}

function renderBuilder(
  destination = '/event-builder?mode=new'
) {
  return render(
    <MemoryRouter initialEntries={[destination]}>
      <EventBuilder />
      <LocationDisplay />
    </MemoryRouter>
  );
}

function changeField(label, value) {
  fireEvent.change(
    screen.getByLabelText(label),
    {
      target: { value }
    }
  );
}

function fillEventDetails(title = 'Summer Wedding') {
  changeField(/Event name/, title);
  changeField(/Event occasion/, 'WEDDING');
  changeField(/Start date/, '2027-06-15T10:00');
  changeField(/End date/, '2027-06-15T18:00');
  changeField(/Event city/, 'Cairo');
}

function continuePlanning() {
  fireEvent.click(
    screen.getByRole('button', {
      name: /Continue/
    })
  );
}

function previousStep() {
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Previous'
    })
  );
}

function getSavedEvents() {
  return loadEventCollection().events;
}

function seedEvent(
  title,
  status = EVENT_STATUSES.DRAFT,
  overrides = {}
) {
  const record = createEventRecord();

  const result = saveEventRecord({
    ...record,
    ...overrides,
    status,
    event: {
      ...record.event,
      title,
      type: 'WEDDING',
      city: 'Cairo',
      startDate: '2027-06-15T10:00',
      endDate: '2027-06-15T18:00',
      ...overrides.event
    }
  });

  expect(result.success).toBe(true);

  return result.event;
}

beforeEach(() => {
  localStorage.clear();

  nextId = 0;

  originalCrypto = Object.getOwnPropertyDescriptor(
    window,
    'crypto'
  );

  Object.defineProperty(window, 'crypto', {
    configurable: true,
    value: {
      randomUUID: jest.fn(
        () => `event-${++nextId}`
      )
    }
  });

  jest.spyOn(window, 'scrollTo')
    .mockImplementation(() => {});
});

afterEach(() => {
  cleanup();

  jest.restoreAllMocks();

  if (originalCrypto) {
    Object.defineProperty(
      window,
      'crypto',
      originalCrypto
    );
  } else {
    Reflect.deleteProperty(window, 'crypto');
  }

  localStorage.clear();
});

describe('Event Builder initial state', () => {
  test('renders the Event Builder heading', () => {
    renderBuilder();

    expect(
      screen.getByRole('heading', {
        name: "Let's create something beautiful."
      })
    ).toBeInTheDocument();
  });

  test('starts at the event details step', () => {
    renderBuilder();

    expect(
      screen.getByText('STEP 1 OF 6')
    ).toBeInTheDocument();
  });

  test('renders all six planning steps', () => {
    renderBuilder();

    [
      'Event details',
      'Venue',
      'Services',
      'Budget',
      'Guests',
      'Review'
    ].forEach((step) => {
      expect(
        screen.getByRole('button', {
          name: new RegExp(step)
        })
      ).toBeInTheDocument();
    });
  });

  test('disables previous navigation on the first step', () => {
    renderBuilder();

    expect(
      screen.getByRole('button', {
        name: 'Previous'
      })
    ).toBeDisabled();
  });

  test('disables unvisited planning steps', () => {
    renderBuilder();

    expect(
      screen.getByRole('button', {
        name: /Review/
      })
    ).toBeDisabled();
  });

  test('does not save an empty event automatically', () => {
    renderBuilder();

    expect(getSavedEvents()).toHaveLength(0);
  });

  test('provides navigation back to My Events', () => {
    renderBuilder();

    expect(
      screen.getByRole('link', {
        name: /Back to My Events/
      })
    ).toHaveAttribute('href', '/my-events');
  });
});

describe('Event details validation', () => {
  test('prevents continuing with empty required fields', () => {
    renderBuilder();

    continuePlanning();

    expect(
      screen.getByText('STEP 1 OF 6')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'Please review your information.'
    );
  });

  test('marks an invalid event name accessibly', () => {
    renderBuilder();

    continuePlanning();

    expect(
      screen.getByLabelText(/Event name/)
    ).toHaveAttribute('aria-invalid', 'true');
  });

  test('clears the event name error after editing', () => {
    renderBuilder();

    continuePlanning();

    changeField(/Event name/, 'Summer Wedding');

    expect(
      screen.getByLabelText(/Event name/)
    ).toHaveAttribute('aria-invalid', 'false');
  });

  test('rejects an end date before the start date', () => {
    renderBuilder();

    fillEventDetails();

    changeField(
      /End date/,
      '2027-06-14T18:00'
    );

    continuePlanning();

    expect(
      screen.getByText('STEP 1 OF 6')
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(/End date/)
    ).toHaveAttribute('aria-invalid', 'true');
  });

  test('continues when required details are valid', () => {
    renderBuilder();

    fillEventDetails();

    continuePlanning();

    expect(
      screen.getByText('STEP 2 OF 6')
    ).toBeInTheDocument();
  });
});

describe('Automatic and manual draft saving', () => {
  test('automatically saves entered event information', () => {
    renderBuilder();

    changeField(/Event name/, 'Summer Wedding');

    const events = getSavedEvents();

    expect(events).toHaveLength(1);
    expect(events[0].event.title).toBe('Summer Wedding');
    expect(events[0].status).toBe(EVENT_STATUSES.DRAFT);
  });

  test('updates the existing draft instead of duplicating it', () => {
    renderBuilder();

    changeField(/Event name/, 'Original Wedding');

    const originalId = getSavedEvents()[0].id;

    changeField(/Event name/, 'Updated Wedding');

    const events = getSavedEvents();

    expect(events).toHaveLength(1);
    expect(events[0].id).toBe(originalId);
    expect(events[0].event.title).toBe('Updated Wedding');
  });

  test('updates the URL with the saved event ID', () => {
    renderBuilder();

    changeField(/Event name/, 'Summer Wedding');

    const eventId = getSavedEvents()[0].id;

    expect(
      screen.getByTestId('current-location')
    ).toHaveTextContent(
      `/event-builder?eventId=${eventId}`
    );
  });

  test('displays the successful draft saving message', () => {
    renderBuilder();

    changeField(/Event name/, 'Summer Wedding');

    expect(
      screen.getByText(/Draft saved on this device/)
    ).toBeInTheDocument();
  });

  test('prevents manually saving an empty draft', () => {
    renderBuilder();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Save Draft'
      })
    );

    expect(
      screen.getByText(
        'Enter some event information before saving.'
      )
    ).toBeInTheDocument();

    expect(getSavedEvents()).toHaveLength(0);
  });

  test('manually saves an existing draft', () => {
    renderBuilder();

    fillEventDetails();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Save Draft'
      })
    );

    expect(getSavedEvents()).toHaveLength(1);

    expect(
      screen.getByText(/Draft saved on this device/)
    ).toBeInTheDocument();
  });

  test('saves the current planning step', () => {
    renderBuilder();

    fillEventDetails();

    continuePlanning();

    const record = getSavedEvents()[0];

    expect(record.currentStep).toBe(1);
    expect(record.highestStep).toBe(1);
  });
});

describe('Draft restoration and event isolation', () => {
  test('restores a saved event by its ID', () => {
    const record = seedEvent('Saved Wedding');

    renderBuilder(
      `/event-builder?eventId=${record.id}`
    );

    expect(
      screen.getByLabelText(/Event name/)
    ).toHaveValue('Saved Wedding');

    expect(
      screen.getByText(
        'Your saved event plan has been restored.'
      )
    ).toBeInTheDocument();
  });

  test('restores the saved planning step', () => {
    const record = seedEvent(
      'Saved Wedding',
      EVENT_STATUSES.DRAFT,
      {
        currentStep: 1,
        highestStep: 1
      }
    );

    renderBuilder(
      `/event-builder?eventId=${record.id}`
    );

    expect(
      screen.getByText('STEP 2 OF 6')
    ).toBeInTheDocument();
  });

  test('opens the exact requested event', () => {
    const first = seedEvent('First Wedding');

    seedEvent('Second Wedding');

    renderBuilder(
      `/event-builder?eventId=${first.id}`
    );

    expect(
      screen.getByLabelText(/Event name/)
    ).toHaveValue('First Wedding');
  });

  test('starts a separate event in new event mode', () => {
    seedEvent('Existing Wedding');

    renderBuilder();

    expect(
      screen.getByLabelText(/Event name/)
    ).toHaveValue('');

    changeField(/Event name/, 'New Wedding');

    const events = getSavedEvents();

    expect(events).toHaveLength(2);

    expect(
      events.map((record) => record.event.title)
    ).toEqual(
      expect.arrayContaining([
        'Existing Wedding',
        'New Wedding'
      ])
    );
  });

  test('preserves other events when updating one event', () => {
    const first = seedEvent('First Wedding');

    const second = seedEvent('Second Wedding');

    renderBuilder(
      `/event-builder?eventId=${first.id}`
    );

    changeField(/Event name/, 'Updated Wedding');

    expect(
      getEventById(first.id).event.event.title
    ).toBe('Updated Wedding');

    expect(
      getEventById(second.id).event.event.title
    ).toBe('Second Wedding');

    expect(getSavedEvents()).toHaveLength(2);
  });

  test('restores the draft after reopening the builder', () => {
    const view = renderBuilder();

    fillEventDetails('Restored Wedding');

    const eventId = getSavedEvents()[0].id;

    view.unmount();

    renderBuilder(
      `/event-builder?eventId=${eventId}`
    );

    expect(
      screen.getByLabelText(/Event name/)
    ).toHaveValue('Restored Wedding');

    expect(
      screen.getByLabelText(/Event city/)
    ).toHaveValue('Cairo');
  });
});

describe('Planning step navigation', () => {
  test('returns to the previous planning step', () => {
    renderBuilder();

    fillEventDetails();

    continuePlanning();

    previousStep();

    expect(
      screen.getByText('STEP 1 OF 6')
    ).toBeInTheDocument();
  });

  test('preserves event details when returning to step one', () => {
    renderBuilder();

    fillEventDetails();

    continuePlanning();

    previousStep();

    expect(
      screen.getByLabelText(/Event name/)
    ).toHaveValue('Summer Wedding');

    expect(
      screen.getByLabelText(/Event city/)
    ).toHaveValue('Cairo');
  });

  test('allows returning to a previously visited step', () => {
    renderBuilder();

    fillEventDetails();

    continuePlanning();

    fireEvent.click(
      screen.getByRole('button', {
        name: /Event details/
      })
    );

    expect(
      screen.getByText('STEP 1 OF 6')
    ).toBeInTheDocument();
  });

  test('preserves the highest visited planning step', () => {
    renderBuilder();

    fillEventDetails();

    continuePlanning();

    previousStep();

    const record = getSavedEvents()[0];

    expect(record.currentStep).toBe(0);
    expect(record.highestStep).toBe(1);
  });

  test('allows continuing without selecting an optional venue', () => {
    renderBuilder();

    fillEventDetails();

    continuePlanning();

    continuePlanning();

    expect(
      screen.getByText('STEP 3 OF 6')
    ).toBeInTheDocument();
  });
});

describe('Event plan finalization', () => {
  test('reaches the review step with valid required details', () => {
    renderBuilder();

    fillEventDetails();

    for (let step = 0; step < 5; step += 1) {
      continuePlanning();
    }

    expect(
      screen.getByText('STEP 6 OF 6')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: /Complete Event/
      })
    ).toBeInTheDocument();
  });

  test('finalizes an event with planned status', () => {
    renderBuilder();

    fillEventDetails();

    for (let step = 0; step < 5; step += 1) {
      continuePlanning();
    }

    fireEvent.click(
      screen.getByRole('button', {
        name: /Complete Event/
      })
    );

    const record = getSavedEvents()[0];

    expect(record.status).toBe(EVENT_STATUSES.PLANNED);
    expect(record.currentStep).toBe(5);
    expect(record.highestStep).toBe(5);

    expect(
      screen.getByText('EVENT PLAN COMPLETED')
    ).toBeInTheDocument();
  });

  test('opens a finalized event without changing its status', () => {
    const record = seedEvent(
      'Planned Wedding',
      EVENT_STATUSES.PLANNED,
      {
        currentStep: 5,
        highestStep: 5
      }
    );

    renderBuilder(
      `/event-builder?eventId=${record.id}`
    );

    expect(
      screen.getByText('EVENT PLAN COMPLETED')
    ).toBeInTheDocument();

    expect(
      getEventById(record.id).event.status
    ).toBe(EVENT_STATUSES.PLANNED);
  });

  test('preserves completed events as completed', () => {
    const record = seedEvent(
      'Completed Wedding',
      EVENT_STATUSES.COMPLETED,
      {
        currentStep: 5,
        highestStep: 5
      }
    );

    renderBuilder(
      `/event-builder?eventId=${record.id}`
    );

    expect(
      screen.getByText('EVENT PLAN COMPLETED')
    ).toBeInTheDocument();

    expect(
      getEventById(record.id).event.status
    ).toBe(EVENT_STATUSES.COMPLETED);

    expect(
      screen.queryByRole('button', {
        name: 'Save Draft'
      })
    ).not.toBeInTheDocument();
  });
});

describe('Invalid event destinations', () => {
  test('rejects an unknown event ID', () => {
    renderBuilder(
      '/event-builder?eventId=unknown-event'
    );

    expect(
      screen.getByRole('alert')
    ).toBeInTheDocument();

    expect(
      screen.queryByLabelText(/Event name/)
    ).not.toBeInTheDocument();

    expect(getSavedEvents()).toHaveLength(0);
  });

  test('rejects duplicate event ID parameters', () => {
    renderBuilder(
      '/event-builder?eventId=first&eventId=second'
    );

    expect(
      screen.getByRole('alert')
    ).toBeInTheDocument();
  });

  test('rejects an empty event ID', () => {
    renderBuilder('/event-builder?eventId=');

    expect(
      screen.getByRole('alert')
    ).toBeInTheDocument();
  });

  test('rejects conflicting new mode and event ID parameters', () => {
    const record = seedEvent('Existing Wedding');

    renderBuilder(
      `/event-builder?mode=new&eventId=${record.id}`
    );

    expect(
      screen.getByRole('alert')
    ).toBeInTheDocument();

    expect(getSavedEvents()).toHaveLength(1);
  });

  test('rejects unsupported event builder modes', () => {
    renderBuilder(
      '/event-builder?mode=unsupported'
    );

    expect(
      screen.getByRole('alert')
    ).toBeInTheDocument();
  });
});

describe('Event Builder storage failures', () => {
  test('displays an error when existing storage cannot be read', () => {
    jest.spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('Storage unavailable');
      });

    renderBuilder('/event-builder');

    expect(
      screen.getByRole('alert')
    ).toBeInTheDocument();

    expect(
      screen.queryByLabelText(/Event name/)
    ).not.toBeInTheDocument();
  });

  test('does not overwrite corrupted event storage', () => {
    const storageKey = 'gather.events.collection.v1';

    localStorage.setItem(
      storageKey,
      'invalid-json'
    );

    renderBuilder('/event-builder');

    expect(
      screen.getByRole('alert')
    ).toBeInTheDocument();

    expect(
      localStorage.getItem(storageKey)
    ).toBe('invalid-json');
  });

  test('reports an automatic saving failure', () => {
    renderBuilder();

    jest.spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('Storage unavailable');
      });

    changeField(/Event name/, 'Summer Wedding');

    expect(
      screen.getByRole('status')
    ).not.toHaveTextContent(
      'Draft saved on this device'
    );

    expect(getSavedEvents()).toHaveLength(0);
  });
});