import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import VenueDetails from './VenueDetails';
import { getVenueById } from '../services/venueService';

jest.mock('../services/venueService', () => ({
  getVenueById: jest.fn()
}));

const venueId = '550e8400-e29b-41d4-a716-446655440000';
const backendVenue = {
  id: venueId,
  name: 'Accessibility Garden',
  description: 'A database-backed venue used for accessibility tests.',
  type: 'GARDEN',
  address: 'Garden Street',
  city: 'Cairo',
  capacity: 250,
  price: '45000.00',
  currency: 'EGP',
  supportedEventTypes: ['WEDDING', 'BIRTHDAY'],
  images: [
    { url: '/images/accessibility-garden-1.jpg', isPrimary: true, sortOrder: 0 },
    { url: '/images/accessibility-garden-2.jpg', isPrimary: false, sortOrder: 1 },
    { url: '/images/accessibility-garden-3.jpg', isPrimary: false, sortOrder: 2 }
  ],
  provider: { id: '650e8400-e29b-41d4-a716-446655440000', businessName: 'Accessibility Events' }
};

const dialogPrototype = HTMLDialogElement.prototype;
const originalShowModal = Object.getOwnPropertyDescriptor(dialogPrototype, 'showModal');
const originalClose = Object.getOwnPropertyDescriptor(dialogPrototype, 'close');

beforeAll(() => {
  Object.defineProperty(dialogPrototype, 'showModal', {
    configurable: true,
    value: function showModal() { this.setAttribute('open', ''); }
  });
  Object.defineProperty(dialogPrototype, 'close', {
    configurable: true,
    value: function close() { this.removeAttribute('open'); }
  });
});

afterAll(() => {
  if (originalShowModal) Object.defineProperty(dialogPrototype, 'showModal', originalShowModal);
  else Reflect.deleteProperty(dialogPrototype, 'showModal');
  if (originalClose) Object.defineProperty(dialogPrototype, 'close', originalClose);
  else Reflect.deleteProperty(dialogPrototype, 'close');
});

beforeEach(() => {
  jest.clearAllMocks();
  getVenueById.mockResolvedValue(backendVenue);
});

async function renderDetails(record = backendVenue) {
  getVenueById.mockResolvedValue(record);
  const result = render(
    <MemoryRouter initialEntries={[`/venues/${record.id}`]}>
      <Routes>
        <Route path="/venues" element={<h1>Venue browsing page</h1>} />
        <Route path="/venues/:venueId" element={<VenueDetails />} />
      </Routes>
    </MemoryRouter>
  );
  await screen.findByRole('heading', { name: record.name, level: 1 });
  return result;
}

function openPhotoViewer() {
  const trigger = screen.getByRole('button', { name: 'Open main venue photo' });
  trigger.focus();
  fireEvent.click(trigger);
  return { trigger, dialog: screen.getByRole('dialog') };
}

describe('Venue details accessibility with database-backed venues', () => {
  test('groups event nature radio buttons using a fieldset', async () => {
    await renderDetails();
    const group = screen.getByRole('group', { name: 'Event nature' });
    expect(group.tagName).toBe('FIELDSET');
    expect(within(group).getByRole('radio', { name: 'Professional' })).toBeInTheDocument();
    expect(within(group).getByRole('radio', { name: 'Private' })).toBeInTheDocument();
  });

  test('allows selecting either event nature', async () => {
    await renderDetails();
    const professional = screen.getByRole('radio', { name: 'Professional' });
    const privateEvent = screen.getByRole('radio', { name: 'Private' });
    fireEvent.click(professional);
    expect(professional).toBeChecked();
    expect(privateEvent).not.toBeChecked();
    fireEvent.click(privateEvent);
    expect(privateEvent).toBeChecked();
    expect(professional).not.toBeChecked();
  });

  test('provides an accessible accommodation checkbox', async () => {
    await renderDetails();
    const checkbox = screen.getByRole('checkbox', { name: 'Need accommodation?' });
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
    fireEvent.click(checkbox);
    expect(checkbox).not.toBeChecked();
  });

  test('opens the photo viewer as a native dialog', async () => {
    await renderDetails();
    const { dialog } = openPhotoViewer();
    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog).toHaveAttribute('open');
    expect(dialog).toHaveAccessibleName();
  });

  test('focuses the photo viewer close button', async () => {
    await renderDetails();
    const { dialog } = openPhotoViewer();
    expect(within(dialog).getByRole('button', { name: 'Close photo viewer' })).toHaveFocus();
  });

  test('supports next and previous photo navigation', async () => {
    await renderDetails();
    const { dialog } = openPhotoViewer();
    const originalImage = within(dialog).getByRole('img').getAttribute('src');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Next photo' }));
    expect(within(dialog).getByRole('img')).not.toHaveAttribute('src', originalImage);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Previous photo' }));
    expect(within(dialog).getByRole('img')).toHaveAttribute('src', originalImage);
  });

  test('closes the photo viewer and restores focus', async () => {
    await renderDetails();
    const { trigger, dialog } = openPhotoViewer();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close photo viewer' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  test('handles the native dialog cancel event', async () => {
    await renderDetails();
    const { trigger, dialog } = openPhotoViewer();
    fireEvent(dialog, new Event('cancel', { bubbles: true, cancelable: true }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  test('supports dismissing the photo viewer through its backdrop', async () => {
    await renderDetails();
    const { dialog } = openPhotoViewer();
    fireEvent.click(within(dialog).getByRole('button', { name: /^Dismiss / }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('does not invent video preview controls when the backend provides no videos', async () => {
    await renderDetails();
    expect(screen.queryByRole('heading', { name: 'Venue Videos' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^View .* preview$/ })).not.toBeInTheDocument();
  });

  test('supports opening and closing a single-image venue gallery', async () => {
    await renderDetails({
      ...backendVenue,
      images: [{ url: '/images/accessibility-garden-single.jpg', isPrimary: true, sortOrder: 0 }]
    });
    const { trigger, dialog } = openPhotoViewer();
    expect(within(dialog).getByRole('img')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close photo viewer' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
