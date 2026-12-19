import {
  render,
  screen,
  fireEvent,
  cleanup
} from '@testing-library/react';

import { MemoryRouter } from 'react-router-dom';

import EventBuilder from './EventBuilder';

import {
  EVENT_STATUSES,
  loadEventCollection
} from '../utils/eventCollectionStorage';

jest.mock('../components/Navbar', () => () => null);
jest.mock('../components/Footer', () => () => null);

let originalCrypto;
let nextId;

function renderBuilder(
  destination = '/event-builder?mode=new'
) {
  return render(
    <MemoryRouter initialEntries={[destination]}>
      <EventBuilder />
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

function fillEventDetails() {
  changeField(/Event name/, 'Summer Wedding');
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

function getSavedEvents() {
  return loadEventCollection().events;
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

describe('Event Builder planning options', () => {
  test('saves a theme and service package, then restores both', () => {
    const view = renderBuilder();

    fillEventDetails();

    continuePlanning();
    continuePlanning();

    fireEvent.click(
      screen.getByRole('button', {
        name: /Photography/
      })
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Garden celebration'
      })
    );

    changeField(
      'Photography package',
      'enhanced'
    );

    const saved = getSavedEvents()[0];

    expect(
      saved.planningOptions.themeId
    ).toBe('garden');

    expect(
      saved.planningOptions.servicePackages.Photography
    ).toBe('enhanced');

    view.unmount();

    renderBuilder(
      `/event-builder?eventId=${saved.id}`
    );

    expect(
      screen.getByRole('button', {
        name: 'Garden celebration'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByLabelText('Photography package')
    ).toHaveValue('enhanced');
  });

  test('removes a package when its service is deselected', () => {
    renderBuilder();

    fillEventDetails();

    continuePlanning();
    continuePlanning();

    const photography = screen.getByRole('button', {
      name: /Photography/
    });

    fireEvent.click(photography);

    changeField(
      'Photography package',
      'essential'
    );

    fireEvent.click(photography);

    expect(
      screen.queryByLabelText('Photography package')
    ).not.toBeInTheDocument();

    expect(
      getSavedEvents()[0].planningOptions
    ).toBeUndefined();
  });

  test('requires acknowledgement and saves a local booking draft without completing the event', () => {
    renderBuilder();

    fillEventDetails();

    continuePlanning();
    continuePlanning();

    fireEvent.click(
      screen.getByRole('button', {
        name: /Photography/
      })
    );

    changeField(
      'Photography package',
      'essential'
    );

    continuePlanning();
    continuePlanning();
    continuePlanning();

    const button = screen.getByRole('button', {
      name: 'Save booking request draft'
    });

    expect(button).toBeDisabled();

    fireEvent.click(
      screen.getByRole('checkbox', {
        name: /I understand this saves/
      })
    );

    fireEvent.click(button);

    expect(
      screen.getByText(
        /Booking request draft saved on this device/
      )
    ).toBeInTheDocument();

    expect(
      getSavedEvents()[0].bookingRequest
    ).toBeDefined();

    expect(
      getSavedEvents()[0].status
    ).toBe(EVENT_STATUSES.DRAFT);
  });
});