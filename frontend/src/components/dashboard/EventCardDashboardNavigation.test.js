import {
  render,
  screen,
  fireEvent
} from '@testing-library/react';

import {
  MemoryRouter,
  Routes,
  Route,
  useParams
} from 'react-router-dom';

import EventCard from './EventCard';

import {
  createEmptyEventDraft
} from '../../utils/eventDraftStorage';

import {
  EVENT_STATUSES
} from '../../utils/eventCollectionStorage';

function DashboardDestination() {
  const { eventId } = useParams();

  return <h1>Dashboard for {eventId}</h1>;
}

function renderEventCard() {
  const draft = createEmptyEventDraft();
  const onOpen = jest.fn();

  const record = {
    ...draft,
    id: 'event-1',
    status: EVENT_STATUSES.DRAFT,
    event: {
      ...draft.event,
      title: 'Garden Wedding',
      type: 'WEDDING',
      occasion: 'wedding'
    }
  };

  render(
    <MemoryRouter initialEntries={['/my-events']}>
      <Routes>
        <Route
          path="/my-events"
          element={
            <EventCard
              record={record}
              onOpen={onOpen}
            />
          }
        />

        <Route
          path="/my-events/:eventId/dashboard"
          element={<DashboardDestination />}
        />
      </Routes>
    </MemoryRouter>
  );

  return { onOpen };
}

describe('Event Card dashboard navigation', () => {
  test('links to the correct event dashboard', () => {
    renderEventCard();

    expect(
      screen.getByRole('link', {
        name: 'Open event dashboard for Garden Wedding'
      })
    ).toHaveAttribute(
      'href',
      '/my-events/event-1/dashboard'
    );
  });

  test('opens the selected event dashboard', () => {
    renderEventCard();

    fireEvent.click(
      screen.getByRole('link', {
        name: 'Open event dashboard for Garden Wedding'
      })
    );

    expect(
      screen.getByRole('heading', {
        name: 'Dashboard for event-1'
      })
    ).toBeInTheDocument();
  });

  test('preserves the existing event management actions', () => {
    const { onOpen } = renderEventCard();

    expect(
      screen.getByRole('link', {
        name: 'Manage guests for Garden Wedding'
      })
    ).toHaveAttribute(
      'href',
      '/my-events/event-1/guests'
    );

    expect(
      screen.getByRole('link', {
        name: 'Manage budget for Garden Wedding'
      })
    ).toHaveAttribute(
      'href',
      '/my-events/event-1/budget'
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Continue Planning: Garden Wedding'
      })
    );

    expect(onOpen).toHaveBeenCalledWith('event-1');
  });
});