import {
  render,
  screen,
  fireEvent
} from '@testing-library/react';

import { MemoryRouter } from 'react-router-dom';

import EventCard from './EventCard';

import {
  createEmptyEventDraft
} from '../../utils/eventDraftStorage';

import {
  EVENT_STATUSES
} from '../../utils/eventCollectionStorage';

function renderEventCard(type, occasion) {
  const draft = createEmptyEventDraft();

  const record = {
    ...draft,
    id: 'sample-event',
    status: EVENT_STATUSES.DRAFT,

    event: {
      ...draft.event,
      title: 'Sample Event',
      type,
      occasion
    }
  };

  return render(
    <MemoryRouter>
      <EventCard
        record={record}
        onOpen={jest.fn()}
      />
    </MemoryRouter>
  );
}

describe('Event card occasion images', () => {
  test.each([
    [
      'WEDDING',
      'wedding',
      '/images/wedding-marketplace/introduction/villa-wedding-couple.jpg'
    ],
    [
      'BIRTHDAY',
      'birthday',
      '/images/birthday-discovery/birthday-cake.jpg'
    ],
    [
      'ENGAGEMENT',
      'engagement',
      '/images/wedding-discovery/romantic-couple.jpg'
    ],
    [
      'GRADUATION',
      'graduation',
      '/images/celebrations/graduation.png'
    ],
    [
      'OTHER',
      'anniversary',
      '/images/celebrations/celebrations-hero-5.jpg'
    ],
    [
      'OTHER',
      'private-party',
      '/images/celebrations/celebrations-hero-6.jpg'
    ],
    [
      'BUSINESS',
      'corporate',
      '/images/corporate/corporate-hero.jpg'
    ],
    [
      'CONFERENCE',
      'conference',
      '/images/corporate/corporate-hero.jpg'
    ],
    [
      'OTHER',
      'other',
      '/images/celebrations/celebrations-hero.jpg'
    ]
  ])(
    'renders the correct image for %s and %s',
    (type, occasion, imagePath) => {
      const { container } = renderEventCard(
        type,
        occasion
      );

      const image = container.querySelector(
        '.gather-event-card-photo'
      );

      expect(image).toBeInTheDocument();

      expect(image).toHaveAttribute(
        'src',
        `${process.env.PUBLIC_URL || ''}${imagePath}`
      );

      expect(image).toHaveAttribute('alt', '');
    }
  );

  test('uses a general celebration image when no occasion is selected', () => {
    const { container } = renderEventCard('', '');

    const image = container.querySelector(
      '.gather-event-card-photo'
    );

    expect(image).toHaveAttribute(
      'src',
      `${process.env.PUBLIC_URL || ''}/images/celebrations/celebrations-hero.jpg`
    );
  });

  test('restores the decorative cover when an image cannot load', () => {
    const { container } = renderEventCard(
      'WEDDING',
      'wedding'
    );

    const image = container.querySelector(
      '.gather-event-card-photo'
    );

    fireEvent.error(image);

    expect(
      container.querySelector(
        '.gather-event-card-photo'
      )
    ).not.toBeInTheDocument();

    expect(
      container.querySelector(
        '.gather-event-card-symbol'
      )
    ).toBeInTheDocument();
  });

  test('preserves event status and management navigation', () => {
    renderEventCard(
      'BIRTHDAY',
      'birthday'
    );

    expect(
      screen.getByText('Draft')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('link', {
        name: 'Manage guests for Sample Event'
      })
    ).toHaveAttribute(
      'href',
      '/my-events/sample-event/guests'
    );

    expect(
      screen.getByRole('link', {
        name: 'Manage budget for Sample Event'
      })
    ).toHaveAttribute(
      'href',
      '/my-events/sample-event/budget'
    );
  });
});