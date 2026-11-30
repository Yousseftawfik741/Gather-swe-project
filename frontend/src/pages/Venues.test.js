import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Venues from './Venues';

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <Venues />
    </MemoryRouter>
  );

describe('Venue browsing', () => {
  test('displays the venue cards', () => {
    renderPage();

    expect(document.querySelectorAll('.venue-card').length).toBe(3);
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

    expect(prices.length).toBe(3);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  test('venue cards link to their details pages', () => {
    renderPage();

    expect(
      screen.getByRole('link', { name: /The Grand Garden/ })
    ).toHaveAttribute('href', '/venues/venue-001');
  });
});