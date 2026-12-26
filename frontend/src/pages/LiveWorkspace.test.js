import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { IntegratedMyEvents } from './IntegratedEvents';
import WeddingVenues from './WeddingVenues';
import apiRequest from '../services/api';
import { getVenues } from '../services/venueService';

jest.mock('../services/api');
jest.mock('../services/venueService');
jest.mock('../components/Navbar', () => () => null);
jest.mock('../components/Footer', () => () => null);
jest.mock('../utils/demoListings', () => ({ demoListingsEnabled: false }));

beforeEach(() => jest.resetAllMocks());

test('My Events displays an event returned by the server and not browser fixtures', async () => {
  localStorage.setItem('gather-events', JSON.stringify([{ title: 'Old local fixture' }]));
  apiRequest.mockResolvedValueOnce({ success: true, data: [{ id: '4f55c859-2938-47f9-838b-96c84842cb09', title: 'Server-owned event', type: 'WEDDING', status: 'PLANNED' }] })
    .mockResolvedValueOnce({ success: true, data: [] });
  render(<MemoryRouter><IntegratedMyEvents /></MemoryRouter>);
  expect(await screen.findByText('Server-owned event')).toBeInTheDocument();
  expect(screen.queryByText('Old local fixture')).not.toBeInTheDocument();
  localStorage.clear();
});

test('wedding page does not substitute sample venues when database is empty', async () => {
  getVenues.mockResolvedValue({ venues: [] });
  render(<MemoryRouter><WeddingVenues /></MemoryRouter>);
  expect(await screen.findByText('No wedding venues have been published yet.')).toBeInTheDocument();
});

test('wedding page displays an API failure rather than a sample listing', async () => {
  getVenues.mockRejectedValue(new Error('Network'));
  render(<MemoryRouter><WeddingVenues /></MemoryRouter>);
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load wedding venues');
});
