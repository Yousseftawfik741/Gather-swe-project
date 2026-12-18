import {
  render,
  screen,
  fireEvent,
  cleanup
} from '@testing-library/react';

import { MemoryRouter } from 'react-router-dom';

import EventBuilder from './EventBuilder';

import {
  loadEventCollection,
  getEventById
} from '../utils/eventCollectionStorage';

jest.mock('../components/Navbar', () => () => null);

jest.mock('../components/Footer', () => () => null);

let originalCrypto;
let nextId;

const occasions = [
  ['birthday', 'BIRTHDAY', 'BIRTHDAY'],
  ['graduation', 'GRADUATION', 'GRADUATION'],
  ['engagement', 'ENGAGEMENT', 'ENGAGEMENT'],
  ['anniversary', 'ANNIVERSARY', 'OTHER'],
  ['private-party', 'PRIVATE_PARTY', 'OTHER'],
  ['corporate', 'BUSINESS', 'BUSINESS']
];

function renderBuilder(destination) {
  return render(
    <MemoryRouter initialEntries={[destination]}>
      <EventBuilder />
    </MemoryRouter>
  );
}

function renderFromCelebrations(occasion) {
  return renderBuilder({
    pathname: '/event-builder',
    search: '?mode=new',
    state: { occasion }
  });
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

describe('Celebrations Event Builder integration', () => {
  test.each(occasions)(
    'preselects %s when opening the Event Builder',
    (occasion, selectedValue) => {
      renderFromCelebrations(occasion);

      expect(
        screen.getByLabelText(/Event occasion/)
      ).toHaveValue(selectedValue);
    }
  );

  test.each(occasions)(
    'saves %s with its compatible event type',
    (occasion, selectedValue, eventType) => {
      renderFromCelebrations(occasion);

      fireEvent.change(
        screen.getByLabelText(/Event name/),
        {
          target: {
            value: 'My Celebration'
          }
        }
      );

      const result = loadEventCollection();

      expect(result.success).toBe(true);
      expect(result.events).toHaveLength(1);

      expect(result.events[0].event.occasion)
        .toBe(occasion);

      expect(result.events[0].event.type)
        .toBe(eventType);

      expect(
        screen.getByLabelText(/Event occasion/)
      ).toHaveValue(selectedValue);
    }
  );

  test.each(occasions)(
    'restores %s after reopening a saved event',
    (occasion, selectedValue, eventType) => {
      const view = renderFromCelebrations(occasion);

      fireEvent.change(
        screen.getByLabelText(/Event name/),
        {
          target: {
            value: 'Saved Celebration'
          }
        }
      );

      const eventId =
        loadEventCollection().events[0].id;

      view.unmount();

      renderBuilder(
        `/event-builder?eventId=${eventId}`
      );

      expect(
        screen.getByLabelText(/Event occasion/)
      ).toHaveValue(selectedValue);

      const result = getEventById(eventId);

      expect(result.success).toBe(true);

      expect(result.event.event.occasion)
        .toBe(occasion);

      expect(result.event.event.type)
        .toBe(eventType);
    }
  );

  test('preserves all supported event occasions', () => {
    renderBuilder('/event-builder?mode=new');

    const expectedOptions = [
      'Wedding',
      'Birthday',
      'Graduation',
      'Engagement',
      'Anniversary',
      'Private Party',
      'Corporate Event',
      'Conference',
      'Other Celebration'
    ];

    expectedOptions.forEach((option) => {
      expect(
        screen.getByRole('option', {
          name: option
        })
      ).toBeInTheDocument();
    });
  });

  test('updates Anniversary to Private Party without duplicating the event', () => {
    renderFromCelebrations('anniversary');

    fireEvent.change(
      screen.getByLabelText(/Event name/),
      {
        target: {
          value: 'Private Celebration'
        }
      }
    );

    const originalId =
      loadEventCollection().events[0].id;

    fireEvent.change(
      screen.getByLabelText(/Event occasion/),
      {
        target: {
          value: 'PRIVATE_PARTY'
        }
      }
    );

    const events = loadEventCollection().events;

    expect(events).toHaveLength(1);
    expect(events[0].id).toBe(originalId);
    expect(events[0].event.type).toBe('OTHER');

    expect(events[0].event.occasion)
      .toBe('private-party');
  });

  test('ignores an unsupported incoming occasion', () => {
    renderFromCelebrations('unsupported');

    expect(
      screen.getByLabelText(/Event occasion/)
    ).toHaveValue('');

    expect(loadEventCollection().events)
      .toHaveLength(0);
  });
});