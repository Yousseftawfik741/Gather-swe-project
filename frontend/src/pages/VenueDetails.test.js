import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import VenueDetails from './VenueDetails';

describe('Venue details', () => {
  test('redirects invalid venue IDs to venue browsing', () => {
    render(
      <MemoryRouter initialEntries={['/venues/invalid-venue']}>
        <Routes>
          <Route path="/venues" element={<h1>Venue browsing page</h1>} />
          <Route path="/venues/:venueId" element={<VenueDetails />} />
        </Routes>
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', { name: 'Venue browsing page' })
    ).toBeInTheDocument();
  });
});