import {
  fireEvent,
  render,
  screen,
  within
} from '@testing-library/react';

import EventReview from './EventReview';

jest.mock('../../data/venues', () => ({
  venues: [
    {
      id: 'venue-1',
      name: 'Royal Garden',
      address: 'Garden Road',
      city: 'Giza'
    },
    {
      id: 'venue-2',
      name: 'Grand Ballroom',
      address: '',
      city: ''
    }
  ]
}));

const event = {
  title: 'Test Celebration',
  type: 'OTHER',
  occasion: 'anniversary',
  startDate: '2027-06-15T10:00:00Z',
  endDate: '2027-06-15T18:00:00Z',
  timeZone: 'Africa/Cairo',
  city: 'Cairo',
  address: '',
  description: 'A fictional celebration',
  guestCount: '100',
  plannedBudget: '50000'
};

function renderReview(venue, onEdit = jest.fn()) {
  return render(
    <EventReview
      event={event}
      venue={venue}
      selectedServices={[]}
      expenses={[]}
      guests={[]}
      onEdit={onEdit}
    />
  );
}

function getVenueSection() {
  return screen
    .getByRole('heading', {
      name: 'Venue',
      exact: true
    })
    .closest('section');
}

describe('Event Review venue integration', () => {
  test('displays the selected marketplace venue', () => {
    renderReview({
      venueId: 'venue-1'
    });

    const venueSection = within(getVenueSection());

    expect(
      venueSection.getByText('Royal Garden')
    ).toBeInTheDocument();

    expect(
      venueSection.getByText('Garden Road')
    ).toBeInTheDocument();

    expect(
      venueSection.getByText('Giza')
    ).toBeInTheDocument();
  });

  test('displays the selected external venue', () => {
    renderReview({
      venueId: '',
      externalVenueName: 'Private Garden',
      externalVenueAddress: 'Example Road',
      externalVenueCity: 'Alexandria'
    });

    const venueSection = within(getVenueSection());

    expect(
      venueSection.getByText('Private Garden')
    ).toBeInTheDocument();

    expect(
      venueSection.getByText('Example Road')
    ).toBeInTheDocument();

    expect(
      venueSection.getByText('Alexandria')
    ).toBeInTheDocument();
  });

  test('prioritizes marketplace data over stale external information', () => {
    renderReview({
      venueId: 'venue-1',
      externalVenueName: 'Old External Venue',
      externalVenueAddress: 'Old Address',
      externalVenueCity: 'Old City'
    });

    const venueSection = within(getVenueSection());

    expect(
      venueSection.getByText('Royal Garden')
    ).toBeInTheDocument();

    expect(
      venueSection.queryByText('Old External Venue')
    ).not.toBeInTheDocument();
  });

  test('handles missing optional marketplace details', () => {
    renderReview({
      venueId: 'venue-2'
    });

    const venueSection = within(getVenueSection());

    expect(
      venueSection.getByText('Grand Ballroom')
    ).toBeInTheDocument();

    expect(
      venueSection.getAllByText('Not specified')
    ).toHaveLength(2);
  });

  test('handles missing optional external venue details', () => {
    renderReview({
      venueId: '',
      externalVenueName: 'Private Garden',
      externalVenueAddress: '',
      externalVenueCity: ''
    });

    const venueSection = within(getVenueSection());

    expect(
      venueSection.getByText('Private Garden')
    ).toBeInTheDocument();

    expect(
      venueSection.getAllByText('Not specified')
    ).toHaveLength(2);
  });

  test('displays an empty state when no venue is selected', () => {
    renderReview({
      venueId: '',
      externalVenueName: ''
    });

    expect(
      screen.getByText('No venue selected yet.')
    ).toBeInTheDocument();
  });

  test('handles missing venue information', () => {
    renderReview(null);

    expect(
      screen.getByText('No venue selected yet.')
    ).toBeInTheDocument();
  });

  test('handles an unknown marketplace venue ID', () => {
    renderReview({
      venueId: 'missing-venue'
    });

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'The selected marketplace venue could not be found.'
    );
  });

  test('does not display stale external information for an unknown marketplace ID', () => {
    renderReview({
      venueId: 'missing-venue',
      externalVenueName: 'Old External Venue'
    });

    const venueSection = within(getVenueSection());

    expect(
      venueSection.queryByText('Old External Venue')
    ).not.toBeInTheDocument();

    expect(
      venueSection.getByRole('alert')
    ).toBeInTheDocument();
  });

  test('returns to venue selection when editing the venue', () => {
    const onEdit = jest.fn();

    renderReview({
      venueId: 'venue-1'
    }, onEdit);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Edit venue'
      })
    );

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledWith(1);
  });

  test('preserves the selected celebration occasion', () => {
    renderReview({
      venueId: 'venue-1'
    });

    expect(
      screen.getByText('Anniversary')
    ).toBeInTheDocument();
  });

  test('does not modify the original venue data', () => {
    const venue = {
      venueId: 'venue-1',
      externalVenueName: '',
      externalVenueAddress: '',
      externalVenueCity: ''
    };

    const originalVenue = { ...venue };

    renderReview(venue);

    expect(venue).toEqual(originalVenue);
  });
});