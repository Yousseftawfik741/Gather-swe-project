import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import VenueDetails from './VenueDetails';

const venueCases = [
  ['venue-001', 'The Grand Garden'],
  ['venue-002', 'Royal Palace Hotel'],
  ['venue-003', 'Azure Beach Resort'],
  ['venue-004', 'The Royal Garden'],
  ['venue-005', 'The Grand Ballroom'],
  ['venue-006', 'Garden of Dreams'],
  ['venue-007', 'The White Palace'],
  ['venue-008', 'Rosewood Gardens'],
  ['venue-009', 'The Royal Terrace'],
  ['venue-010', 'Grand Celebration Hall']
];

const renderDetails = (venueId) =>
  render(
    <MemoryRouter initialEntries={[`/venues/${venueId}`]}>
      <Routes>
        <Route path="/venues" element={<h1>Venue browsing page</h1>} />
        <Route path="/venues/:venueId" element={<VenueDetails />} />
      </Routes>
    </MemoryRouter>
  );

describe('Venue details', () => {
  test.each(venueCases)(
    'opens the shared details page for %s (%s)',
    (venueId, venueName) => {
      renderDetails(venueId);

      expect(
        screen.getByRole('heading', { name: venueName, level: 1 })
      ).toBeInTheDocument();
    }
  );

  test('uses the mapped local cover image for the Royal Garden', () => {
    const { container } = renderDetails('venue-004');

    expect(container.querySelector('.venue-gallery-main img')).toHaveAttribute(
      'src',
      '/images/wedding-venues/f6b603fbf90667c86f520a1ca05a3315.jpg'
    );
  });

  test('does not invent extra gallery or video images for single-cover venues', () => {
    const { container } = renderDetails('venue-004');

    expect(container.querySelectorAll('.venue-gallery-side-image')).toHaveLength(0);
    expect(container.querySelectorAll('.venue-gallery-thumbnails button')).toHaveLength(0);
    expect(screen.queryByRole('heading', { name: 'Venue Videos' })).not.toBeInTheDocument();
    expect(container.querySelector('.venue-details-gallery')).toHaveClass(
      'venue-details-gallery-single'
    );
  });

  test('redirects invalid venue IDs to venue browsing', () => {
    renderDetails('invalid-venue');

    expect(
      screen.getByRole('heading', { name: 'Venue browsing page' })
    ).toBeInTheDocument();
  });
});
