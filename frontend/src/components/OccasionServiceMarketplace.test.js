import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import OccasionServiceMarketplace from './OccasionServiceMarketplace';
import { getMarketplaceCategory } from '../data/serviceMarketplace';

jest.mock('./RegisteredServiceMarketplace', () => ({ occasion, filters }) => (
  <div data-testid="registered-list">{occasion}:{filters.location}:{filters.collection}</div>
));

function LocationProbe() {
  const { search } = useLocation();
  return <output data-testid="current-location">{search}</output>;
}

function page() {
  render(
    <MemoryRouter initialEntries={['/services/photography?occasion=birthday&eventId=draft-1&location=Giza']}>
      <OccasionServiceMarketplace category={getMarketplaceCategory('photography')} occasion="birthday"
        collection={null} urlFilters={{ location: 'Giza', maxPrice: '', date: '' }} />
      <LocationProbe />
    </MemoryRouter>
  );
}

test('renders registered birthday services without wedding demonstrations', () => {
  page();
  expect(screen.getByTestId('registered-list')).toHaveTextContent('birthday:Giza:');
  expect(screen.getByRole('heading', { name: /for Birthday/ })).toBeInTheDocument();
  expect(screen.queryByText('Demonstration marketplace')).not.toBeInTheDocument();
});

test('keeps the event ID when applying service filters', () => {
  page();
  fireEvent.change(screen.getByLabelText('Location'), { target: { value: 'Cairo' } });
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
  const params = new URLSearchParams(screen.getByTestId('current-location').textContent);
  expect(params.get('eventId')).toBe('draft-1');
  expect(params.get('occasion')).toBe('birthday');
  expect(params.get('location')).toBe('Cairo');
});

test('keeps event and occasion context when resetting filters', () => {
  page();
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
  const params = new URLSearchParams(screen.getByTestId('current-location').textContent);
  expect(params.get('eventId')).toBe('draft-1');
  expect(params.get('occasion')).toBe('birthday');
  expect(params.has('location')).toBe(false);
});
