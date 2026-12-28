import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Venues from './Venues';
import { getVenues } from '../services/venueService';

jest.mock('../services/venueService', () => ({ getVenues: jest.fn() }));

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});

const backendVenues = [
  { id: '550e8400-e29b-41d4-a716-446655440001', name: 'Cairo Garden', description: 'Garden venue for weddings', type: 'GARDEN', address: 'Garden Road', city: 'Cairo', capacity: 250, price: '35000', currency: 'EGP', supportedEventTypes: ['WEDDING'], images: [] },
  { id: '550e8400-e29b-41d4-a716-446655440002', name: 'Cairo Hotel', description: 'Luxury hotel venue', type: 'HOTEL', address: 'Hotel Road', city: 'Cairo', capacity: 300, price: '60000', currency: 'EGP', supportedEventTypes: ['WEDDING'], images: [] },
  { id: '550e8400-e29b-41d4-a716-446655440003', name: 'Alex Beach Resort', description: 'Beachfront wedding venue', type: 'BEACH_RESORT', address: 'Coast Road', city: 'Alexandria', capacity: 500, price: '90000', currency: 'EGP', supportedEventTypes: ['WEDDING'], images: [] },
  { id: '550e8400-e29b-41d4-a716-446655440004', name: 'Giza Garden', description: 'Outdoor garden venue', type: 'GARDEN', address: 'Garden Avenue', city: 'Giza', capacity: 150, price: '45000', currency: 'EGP', supportedEventTypes: ['WEDDING'], images: [] },
  { id: '550e8400-e29b-41d4-a716-446655440005', name: 'Cairo Wedding Hall', description: 'Indoor wedding hall', type: 'WEDDING_HALL', address: 'Hall Street', city: 'Cairo', capacity: 200, price: '50000', currency: 'EGP', supportedEventTypes: ['WEDDING'], images: [] },
  { id: '550e8400-e29b-41d4-a716-446655440006', name: 'Giza Outdoor Venue', description: 'Outdoor celebration space', type: 'OUTDOOR', address: 'Outdoor Road', city: 'Giza', capacity: 350, price: '70000', currency: 'EGP', supportedEventTypes: ['WEDDING'], images: [] },
  { id: '550e8400-e29b-41d4-a716-446655440007', name: 'Alex Ballroom', description: 'Elegant wedding ballroom', type: 'WEDDING_HALL', address: 'Ballroom Street', city: 'Alexandria', capacity: 450, price: '80000', currency: 'EGP', supportedEventTypes: ['WEDDING'], images: [] },
  { id: '550e8400-e29b-41d4-a716-446655440008', name: 'Cairo Garden Terrace', description: 'Garden terrace for weddings', type: 'GARDEN', address: 'Terrace Road', city: 'Cairo', capacity: 100, price: '25000', currency: 'EGP', supportedEventTypes: ['WEDDING'], images: [] },
  { id: '550e8400-e29b-41d4-a716-446655440009', name: 'Cairo Birthday Restaurant', description: 'Restaurant for birthday celebrations', type: 'RESTAURANT', address: 'Restaurant Street', city: 'Cairo', capacity: 80, price: '20000', currency: 'EGP', supportedEventTypes: ['BIRTHDAY'], images: [] },
  { id: '550e8400-e29b-41d4-a716-446655440010', name: 'Cairo Conference Hall', description: 'Corporate conference venue', type: 'CONFERENCE_HALL', address: 'Conference Road', city: 'Cairo', capacity: 600, price: '120000', currency: 'EGP', supportedEventTypes: ['BUSINESS'], images: [] }
];

const renderPage = (initialEntry = '/venues') => render(
  <MemoryRouter initialEntries={[initialEntry]}>
    <Venues />
  </MemoryRouter>
);

async function renderLoadedPage(initialEntry = '/venues', expectedCount = 10) {
  renderPage(initialEntry);
  await screen.findByText(`${expectedCount} venues found`);
}

beforeEach(() => {
  jest.clearAllMocks();
  getVenues.mockResolvedValue({
    venues: backendVenues,
    pagination: { totalPages: 1 }
  });
});

describe('Live venue browsing', () => {
  test('displays all ten unique database-backed venue cards', async () => {
    await renderLoadedPage();
    const links = Array.from(document.querySelectorAll('.venue-card-link'));
    expect(new Set(links.map((link) => link.getAttribute('href'))).size).toBe(10);
    expect(getVenues).toHaveBeenCalledWith({ page: 1, limit: 50 });
  });

  test('displays venue records returned by the backend', async () => {
    await renderLoadedPage();
    expect(screen.getByRole('heading', { name: 'Cairo Garden' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cairo Hotel' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Alex Beach Resort' })).toBeInTheDocument();
  });

  test('does not display venues when the backend returns an empty catalog', async () => {
    getVenues.mockResolvedValue({ venues: [], pagination: { totalPages: 1 } });
    renderPage();
    expect(await screen.findByRole('heading', { name: 'No venues found' })).toBeInTheDocument();
    expect(document.querySelectorAll('.venue-card')).toHaveLength(0);
  });

  test('filters venues using the search field', async () => {
    await renderLoadedPage();
    fireEvent.click(screen.getByRole('button', { name: /Advanced filters/ }));
    fireEvent.change(screen.getByPlaceholderText('Try a venue name or location...'), { target: { value: 'Beach' } });
    expect(screen.getByRole('heading', { name: 'Alex Beach Resort' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Cairo Garden' })).not.toBeInTheDocument();
  });

  test('sorts venue prices from lowest to highest', async () => {
    await renderLoadedPage();
    fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'price-low' } });
    const prices = Array.from(document.querySelectorAll('.venue-card-details strong')).map((element) => Number(element.textContent.replace(/[^\d]/g, '')));
    expect(prices).toHaveLength(10);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  test('filters venues by the wedding occasion', async () => {
    await renderLoadedPage('/venues?occasion=wedding', 8);
    expect(document.querySelectorAll('.venue-card')).toHaveLength(8);
    expect(screen.getByRole('heading', { name: 'Cairo Garden' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Cairo Birthday Restaurant' })).not.toBeInTheDocument();
  });

  test('venue cards link to their backend details pages', async () => {
    await renderLoadedPage();
    expect(screen.getByRole('heading', { name: 'Cairo Garden' }).closest('a')).toHaveAttribute('href', `/venues/${backendVenues[0].id}`);
  });
});

describe('Live venue filtering and sorting', () => {
  test('filters venues by location', async () => {
    await renderLoadedPage();
    fireEvent.change(screen.getByLabelText('Location'), { target: { value: 'Cairo' } });
    expect(document.querySelectorAll('.venue-card')).toHaveLength(6);
    expect(screen.getByRole('heading', { name: 'Cairo Garden' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Alex Beach Resort' })).not.toBeInTheDocument();
  });

  test('filters venues by Gardens type', async () => {
    await renderLoadedPage();
    fireEvent.change(screen.getByLabelText('Venue type'), { target: { value: 'Gardens' } });
    expect(document.querySelectorAll('.venue-card')).toHaveLength(3);
  });

  test('includes compatible hotels and halls in the Wedding Halls type', async () => {
    await renderLoadedPage();
    fireEvent.change(screen.getByLabelText('Venue type'), { target: { value: 'Wedding Halls' } });
    expect(document.querySelectorAll('.venue-card')).toHaveLength(3);
    expect(screen.getByRole('heading', { name: 'Cairo Hotel' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cairo Wedding Hall' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Alex Ballroom' })).toBeInTheDocument();
  });

  test('filters by guest capacity', async () => {
    await renderLoadedPage();
    fireEvent.change(screen.getByLabelText('Guest capacity'), { target: { value: '101-300' } });
    expect(document.querySelectorAll('.venue-card')).toHaveLength(4);
  });

  test('filters by maximum price', async () => {
    await renderLoadedPage();
    fireEvent.change(screen.getByLabelText('Maximum price'), { target: { value: '50000' } });
    expect(document.querySelectorAll('.venue-card')).toHaveLength(5);
  });

  test('sorts prices from highest to lowest', async () => {
    await renderLoadedPage();
    fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'price-high' } });
    const prices = Array.from(document.querySelectorAll('.venue-card-details strong')).map((element) => Number(element.textContent.replace(/[^\d]/g, '')));
    expect(prices).toHaveLength(10);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
  });

  test('sorts venues by largest capacity', async () => {
    await renderLoadedPage();
    fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'capacity' } });
    const capacities = Array.from(document.querySelectorAll('.venue-card-details span')).map((element) => Number(element.textContent.replace(/[^\d]/g, '')));
    expect(capacities).toHaveLength(10);
    expect(capacities).toEqual([...capacities].sort((a, b) => b - a));
  });

  test('combines venue type and maximum price filters', async () => {
    await renderLoadedPage();
    fireEvent.change(screen.getByLabelText('Venue type'), { target: { value: 'Wedding Halls' } });
    fireEvent.change(screen.getByLabelText('Maximum price'), { target: { value: '75000' } });
    expect(document.querySelectorAll('.venue-card')).toHaveLength(2);
    expect(screen.getByRole('heading', { name: 'Cairo Hotel' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cairo Wedding Hall' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Alex Ballroom' })).not.toBeInTheDocument();
  });
});

describe('Venue search URL integration', () => {
  test('applies the location URL parameter', async () => {
    await renderLoadedPage('/venues?occasion=wedding&location=Cairo', 4);
    expect(document.querySelectorAll('.venue-card')).toHaveLength(4);
  });

  test('applies the numeric guest count URL parameter', async () => {
    await renderLoadedPage('/venues?occasion=wedding&guestCount=250', 5);
    expect(document.querySelectorAll('.venue-card')).toHaveLength(5);
  });

  test('applies a custom maximum price URL parameter', async () => {
    await renderLoadedPage('/venues?occasion=wedding&maxPrice=50000', 4);
    expect(document.querySelectorAll('.venue-card')).toHaveLength(4);
  });

  test('applies the venue type URL parameter', async () => {
    await renderLoadedPage('/venues?occasion=wedding&venueType=Gardens', 3);
    expect(document.querySelectorAll('.venue-card')).toHaveLength(3);
  });

  test('preserves and displays the requested event date', async () => {
    await renderLoadedPage('/venues?occasion=wedding&date=2026-12-20', 8);
    expect(screen.getByText(/Requested event date: 2026-12-20/)).toBeInTheDocument();
    expect(document.querySelectorAll('.venue-card')).toHaveLength(8);
  });

  test('applies multiple URL parameters together', async () => {
    await renderLoadedPage('/venues?occasion=wedding&location=Cairo&guestCount=250', 2);
    expect(document.querySelectorAll('.venue-card')).toHaveLength(2);
  });

  test('preserves the wedding occasion when clearing filters', async () => {
    await renderLoadedPage('/venues?occasion=wedding&location=Cairo', 4);
    fireEvent.click(screen.getByRole('button', { name: 'Clear all filters' }));
    expect(document.querySelectorAll('.venue-card')).toHaveLength(8);
    expect(screen.getByRole('heading', { name: 'Cairo Garden' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Cairo Birthday Restaurant' })).not.toBeInTheDocument();
  });

  test('shows only birthday-compatible database venues for birthday occasion', async () => {
    renderPage('/venues?occasion=birthday');
    await waitFor(() => expect(document.querySelectorAll('.venue-card')).toHaveLength(1));
    expect(screen.getByRole('heading', { name: 'Cairo Birthday Restaurant' })).toBeInTheDocument();
  });

  test('preserves birthday occasion when clearing filters', async () => {
    renderPage('/venues?occasion=birthday&location=Giza');
    await screen.findByRole('heading', { name: 'No venues found' });
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(document.querySelectorAll('.venue-card')).toHaveLength(1));
    expect(screen.getByRole('heading', { name: 'Cairo Birthday Restaurant' })).toBeInTheDocument();
  });
});
