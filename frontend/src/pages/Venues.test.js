import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Venues from './Venues';

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});

const renderPage = (initialEntry = '/venues') =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Venues />
    </MemoryRouter>
  );

describe('Venue browsing', () => {
  test('displays all ten unique venue cards', () => {
    renderPage();

    const cards = document.querySelectorAll('.venue-card');
    const links = Array.from(document.querySelectorAll('.venue-card-link'));

    expect(cards).toHaveLength(10);
    expect(new Set(links.map((link) => link.getAttribute('href'))).size).toBe(10);
  });

  test('preserves the original three venues', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'The Grand Garden' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Royal Palace Hotel' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Azure Beach Resort' })).toBeInTheDocument();
  });

  test('includes the seven additional Wedding demo venues', () => {
    renderPage();

    [
      'The Royal Garden',
      'The Grand Ballroom',
      'Garden of Dreams',
      'The White Palace',
      'Rosewood Gardens',
      'The Royal Terrace',
      'Grand Celebration Hall'
    ].forEach((name) => {
      expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    });
  });

  test('filters venues using the search field', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Advanced filters/ }));

    fireEvent.change(
      screen.getByPlaceholderText('Try a venue name or location...'),
      { target: { value: 'Azure' } }
    );

    expect(screen.getByRole('heading', { name: 'Azure Beach Resort' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'The Grand Garden' })).not.toBeInTheDocument();
  });

  test('sorts venue prices from lowest to highest', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Sort by'), {
      target: { value: 'price-low' }
    });

    const prices = Array.from(
      document.querySelectorAll('.venue-card-details strong')
    ).map((element) => Number(element.textContent.replace(/[^\d]/g, '')));

    expect(prices).toHaveLength(10);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  test('filters by the wedding occasion query parameter', () => {
    renderPage('/venues?occasion=wedding');

    expect(document.querySelectorAll('.venue-card')).toHaveLength(10);
    expect(screen.getByRole('heading', { name: 'The Royal Garden' })).toBeInTheDocument();
  });

  test('venue cards link to their shared details pages', () => {
    renderPage();

    expect(
      screen.getByRole('link', { name: /The Grand Garden/ })
    ).toHaveAttribute('href', '/venues/venue-001');

    expect(
      screen.getByRole('link', { name: /Grand Celebration Hall/ })
    ).toHaveAttribute('href', '/venues/venue-010');
  });
});

describe('Venue filtering and sorting', () => {
  test('filters venues by location', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: 'Cairo' }
    });

    expect(document.querySelectorAll('.venue-card')).toHaveLength(2);
    expect(screen.getByRole('heading', { name: 'The Grand Garden' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Royal Palace Hotel' })).toBeInTheDocument();
  });

  test('filters venues by Gardens type', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Venue type'), {
      target: { value: 'Gardens' }
    });

    expect(document.querySelectorAll('.venue-card')).toHaveLength(4);
  });

  test('filters venues by Wedding Halls type', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Venue type'), {
      target: { value: 'Wedding Halls' }
    });

    expect(document.querySelectorAll('.venue-card')).toHaveLength(4);
  });

  test('filters venues by guest capacity', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Guest capacity'), {
      target: { value: '101-300' }
    });

    expect(document.querySelectorAll('.venue-card')).toHaveLength(6);
  });

  test('filters venues by maximum price', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Maximum price'), {
      target: { value: '50000' }
    });

    expect(document.querySelectorAll('.venue-card')).toHaveLength(3);
  });

  test('sorts prices from highest to lowest', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Sort by'), {
      target: { value: 'price-high' }
    });

    const prices = Array.from(
      document.querySelectorAll('.venue-card-details strong')
    ).map((element) => Number(element.textContent.replace(/[^\d]/g, '')));

    expect(prices).toHaveLength(10);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
  });

  test('sorts venues by largest capacity', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Sort by'), {
      target: { value: 'capacity' }
    });

    const capacities = Array.from(
      document.querySelectorAll('.venue-card-details span')
    ).map((element) => Number(element.textContent.replace(/[^\d]/g, '')));

    expect(capacities).toHaveLength(10);
    expect(capacities).toEqual([...capacities].sort((a, b) => b - a));
  });

  test('combines venue type and maximum price filters', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Venue type'), {
      target: { value: 'Wedding Halls' }
    });

    fireEvent.change(screen.getByLabelText('Maximum price'), {
      target: { value: '75000' }
    });

    expect(document.querySelectorAll('.venue-card')).toHaveLength(3);
  });
});

describe('Wedding Discovery URL integration', () => {
  test('applies the location URL parameter', () => {
    renderPage('/venues?occasion=wedding&location=Cairo');

    expect(document.querySelectorAll('.venue-card')).toHaveLength(2);
    expect(screen.getByRole('heading', { name: 'The Grand Garden' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Royal Palace Hotel' })).toBeInTheDocument();
  });

  test('applies the numeric guest count URL parameter', () => {
    renderPage('/venues?occasion=wedding&guestCount=250');

    expect(document.querySelectorAll('.venue-card')).toHaveLength(8);
  });

  test('applies a custom maximum price URL parameter', () => {
    renderPage('/venues?occasion=wedding&maxPrice=50000');

    expect(document.querySelectorAll('.venue-card')).toHaveLength(3);
  });

  test('applies the venue type URL parameter', () => {
    renderPage('/venues?occasion=wedding&venueType=Gardens');

    expect(document.querySelectorAll('.venue-card')).toHaveLength(4);
  });

  test('preserves and displays the requested event date', () => {
    renderPage('/venues?occasion=wedding&date=2026-12-20');

    expect(screen.getByText(/Requested event date: 2026-12-20/)).toBeInTheDocument();
    expect(document.querySelectorAll('.venue-card')).toHaveLength(10);
  });

  test('applies multiple URL parameters together', () => {
    renderPage('/venues?occasion=wedding&location=Cairo&guestCount=250');

    expect(document.querySelectorAll('.venue-card')).toHaveLength(2);
  });

  test('preserves the wedding occasion when clearing filters', () => {
    renderPage('/venues?occasion=wedding&location=Cairo');

    fireEvent.click(screen.getByRole('button', { name: 'Clear all filters' }));

    expect(document.querySelectorAll('.venue-card')).toHaveLength(10);
    expect(screen.getByRole('heading', { name: 'The Grand Garden' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Azure Beach Resort' })).toBeInTheDocument();
  });
  test('does not display wedding-only venues for birthday occasion', () => {
    renderPage('/venues?occasion=birthday');

    expect(document.querySelectorAll('.venue-card')).toHaveLength(0);
    expect(screen.getByRole('heading', { name: 'No venues found' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'The Grand Garden' })).not.toBeInTheDocument();
  });

  test('preserves birthday occasion when clearing filters', () => {
    renderPage('/venues?occasion=birthday&location=Cairo');

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    expect(document.querySelectorAll('.venue-card')).toHaveLength(0);
    expect(screen.getByRole('heading', { name: 'No venues found' })).toBeInTheDocument();
  });
});
