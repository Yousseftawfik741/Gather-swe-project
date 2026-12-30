import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import QRCode from 'qrcode';
import { IntegratedEventDashboard } from './IntegratedEvents';
import apiRequest, { apiDownload } from '../services/api';
import { createInvitationImage } from '../utils/invitationImage';

jest.mock('../services/api');
jest.mock('../utils/invitationImage', () => ({ createInvitationImage: jest.fn() }));
jest.mock('qrcode', () => ({ __esModule: true, default: { toDataURL: jest.fn() } }));
jest.mock('../components/Navbar', () => () => null);
jest.mock('../components/Footer', () => () => null);

const eventId = '4f55c859-2938-47f9-838b-96c84842cb09';
const event = { id: eventId, title: 'Garden party', type: 'BIRTHDAY', status: 'PLANNED', currency: 'EGP', startDate: '2027-06-14T12:00:00.000Z', timeZone: 'Africa/Cairo' };
let routes;

function answer(path, options) {
  const reply = routes[`${options?.method || 'GET'} ${path.replace(`/events/${eventId}`, '')}`];
  if (!reply) return Promise.reject(new Error(`Unexpected request: ${options?.method || 'GET'} ${path}`));
  return Promise.resolve(reply(options)).then(data => ({ success: true, data }));
}

function open(section) {
  render(<MemoryRouter initialEntries={[`/my-events/${eventId}`]}><Routes><Route path="/my-events/:eventId" element={<IntegratedEventDashboard section={section} />} /></Routes></MemoryRouter>);
}

const sent = (method, ending) => apiRequest.mock.calls.filter(([path, options]) => (options?.method || 'GET') === method && path.endsWith(ending));

beforeEach(() => {
  jest.resetAllMocks();
  apiRequest.mockImplementation(answer);
  QRCode.toDataURL.mockResolvedValue('data:image/png;base64,qr');
  createInvitationImage.mockResolvedValue('data:image/png;base64,design');
  routes = { 'GET ': () => event };
});

describe('rebooking a cancelled selection', () => {
  const cancelled = { id: 'old', servicePackageId: 'pack', servicePackage: { name: 'Gold photos' }, estimatedPrice: '500', currency: 'EGP', status: 'SUBMITTED', bookingId: 'booking', booking: { status: 'CANCELLED' }, scheduledAt: '2027-06-14T12:00:00.000Z' };
  let selections;
  beforeEach(() => {
    selections = [cancelled];
    routes['GET /checklist'] = () => [];
    routes['GET /review'] = () => ({ currentTotal: '0', currency: 'EGP', warnings: [], selectionIds: [], canSubmit: false });
    routes['GET /selections'] = () => selections;
  });

  test('sends the new time and then hides the button', async () => {
    routes['POST /selections/old/rebook'] = () => {
      const next = { ...cancelled, id: 'new', status: 'SELECTED', bookingId: null, booking: null, rebookedFromSelectionId: 'old' };
      selections = [cancelled, next];
      return next;
    };
    open('dashboard');
    fireEvent.click(await screen.findByRole('button', { name: 'Book again' }));
    await waitFor(() => expect(sent('POST', '/rebook')).toHaveLength(1));
    expect(sent('POST', '/rebook')[0][1].body).toEqual({ scheduledAt: '2027-06-14T12:00:00.000Z' });
    expect(await screen.findByRole('button', { name: 'Remove' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Book again' })).not.toBeInTheDocument();
  });

  test('is not offered for a booking that is still active', async () => {
    selections = [{ ...cancelled, booking: { status: 'CONFIRMED' } }];
    open('dashboard');
    expect(await screen.findByText('Gold photos')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Book again' })).not.toBeInTheDocument();
  });
});

describe('expense payments', () => {
  const expense = { id: 'expense', description: 'Flowers', category: 'Decor', amount: '1000.00', currency: 'EGP', status: 'ACTIVE', paid: '0.00' };
  const payment = { id: 'pay', amount: '400.00', adjustedAmount: '400.00', refundableAmount: '400.00', currency: 'EGP', paidAt: '2027-01-02T10:00:00.000Z', refunds: [], adjustments: [] };
  let ledger;
  beforeEach(() => {
    ledger = { status: 'ACTIVE', currency: 'EGP', expenseAmount: '1000.00', paid: '400.00', outstandingAmount: '600.00', payments: [payment] };
    routes['GET /budget'] = () => ({ plannedBudget: '5000', actualRecordedCost: '1000', committedBookingCost: '0' });
    routes['GET /expenses'] = () => [expense];
    routes['GET /expenses/expense/payments'] = () => ledger;
  });
  async function openPayments() {
    open('budget');
    fireEvent.click(await screen.findByRole('button', { name: 'Payments' }));
    const panel = screen.getByRole('region', { name: 'Payments for Flowers' });
    await within(panel).findByText('EGP 600');
    return within(panel);
  }

  test('a retry after a failure uses the same key', async () => {
    let tries = 0;
    routes['POST /expenses/expense/payments'] = () => { if (!tries++) throw Object.assign(new Error('offline'), { status: 0 }); return payment; };
    apiRequest.mockImplementation(async (path, options) => answer(path, options));
    const panel = await openPayments();
    fireEvent.change(panel.getByLabelText('Amount paid (EGP)'), { target: { value: '250' } });
    fireEvent.click(panel.getByRole('button', { name: 'Record payment' }));
    expect(await panel.findByRole('alert')).toHaveTextContent('connection was interrupted');
    fireEvent.click(panel.getByRole('button', { name: 'Record payment' }));
    expect(await panel.findByText('Payment recorded.')).toBeInTheDocument();
    const [first, second] = sent('POST', '/payments').map(call => call[1].body);
    expect(first.amount).toBe('250');
    expect(first.idempotencyKey).toBeTruthy();
    expect(second).toEqual(first);
  });

  test('records a refund and a correction with their reasons', async () => {
    routes['POST /expenses/expense/payments/pay/refunds'] = () => ({ id: 'refund' });
    routes['POST /expenses/expense/payments/pay/adjustments'] = () => ({ id: 'change' });
    const panel = await openPayments();
    fireEvent.click(panel.getByRole('button', { name: 'Record refund' }));
    fireEvent.change(panel.getByLabelText('Refund amount'), { target: { value: '100' } });
    fireEvent.change(panel.getByLabelText('Reason'), { target: { value: 'Fewer flowers' } });
    fireEvent.click(panel.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent('POST', '/refunds')).toHaveLength(1));
    expect(sent('POST', '/refunds')[0][1].body).toMatchObject({ amount: '100', reason: 'Fewer flowers' });
    await waitFor(() => expect(panel.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument());
    fireEvent.click(await panel.findByRole('button', { name: 'Correct amount' }));
    fireEvent.change(panel.getByLabelText(/Change in amount/), { target: { value: '-50' } });
    fireEvent.change(panel.getByLabelText('Reason'), { target: { value: 'Typing mistake' } });
    fireEvent.click(panel.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent('POST', '/adjustments')).toHaveLength(1));
    expect(sent('POST', '/adjustments')[0][1].body).toMatchObject({ amountDelta: '-50', reason: 'Typing mistake' });
  });

  test('a waiting refund can be marked as received', async () => {
    ledger = { ...ledger, payments: [{ ...payment, refunds: [{ id: 'refund', amount: '100.00', status: 'PENDING', reason: 'Fewer flowers' }] }] };
    routes['PATCH /expenses/expense/payments/pay/refunds/refund'] = () => ({ id: 'refund' });
    const panel = await openPayments();
    fireEvent.click(panel.getByRole('button', { name: 'Refund received' }));
    fireEvent.click(panel.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent('PATCH', '/refunds/refund')).toHaveLength(1));
    expect(sent('PATCH', '/refunds/refund')[0][1].body).toEqual({ status: 'SUCCEEDED', refundedAt: expect.stringMatching(/Z$/) });
  });

  test('a voided expense is read only', async () => {
    routes['GET /expenses'] = () => [{ ...expense, status: 'VOIDED' }];
    ledger = { ...ledger, status: 'VOIDED' };
    const panel = await openPayments();
    for (const name of ['Record payment', 'Record refund', 'Correct amount']) expect(panel.queryByRole('button', { name })).not.toBeInTheDocument();
  });
});

describe('guest list file and invitation download', () => {
  const guest = { id: 'guest', name: 'Mona', rsvpStatus: 'ACCEPTED', checkIn: null };
  beforeEach(() => {
    routes['GET /guests?page=1&limit=100'] = () => ({ guests: [guest], total: 1 });
    routes['GET /guest-groups'] = () => [];
  });

  test('sends the chosen CSV file as it is', async () => {
    routes['POST /guests/import'] = () => ({ importedCount: 1 });
    open('guests');
    const file = new File(['name,email,phone,group\nSara,,,'], 'guests.csv', { type: 'text/csv' });
    fireEvent.change(await screen.findByLabelText('Guest CSV file'), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Import guests' }));
    expect(await screen.findByText('Guest list imported.')).toBeInTheDocument();
    expect(sent('POST', '/guests/import')[0][1]).toMatchObject({ headers: { 'Content-Type': 'text/csv' }, body: file });
  });

  test('shows which lines are wrong', async () => {
    routes['POST /guests/import'] = () => Promise.reject(Object.assign(new Error('Invalid guest CSV'), { status: 400, data: { errors: [{ row: 3, field: 'email', message: 'Invalid email address' }] } }));
    open('guests');
    fireEvent.change(await screen.findByLabelText('Guest CSV file'), { target: { files: [new File(['x'], 'guests.csv')] } });
    fireEvent.click(screen.getByRole('button', { name: 'Import guests' }));
    expect(await screen.findByText('Line 3, email: Invalid email address')).toBeInTheDocument();
  });

  test('leaves contact details out of the download unless asked', async () => {
    window.URL.createObjectURL = jest.fn(() => 'blob:guests');
    window.URL.revokeObjectURL = jest.fn();
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    apiDownload.mockResolvedValue(new Blob(['name']));
    open('guests');
    fireEvent.click(await screen.findByRole('button', { name: 'Download guest list' }));
    await waitFor(() => expect(apiDownload).toHaveBeenLastCalledWith(`/events/${eventId}/guests/export`));
    expect(await screen.findByText('Guest list downloaded.')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Include email and phone in the download'));
    fireEvent.click(screen.getByRole('button', { name: 'Download guest list' }));
    await waitFor(() => expect(apiDownload).toHaveBeenLastCalledWith(`/events/${eventId}/guests/export?includeContacts=true`));
  });

  test('offers the designed invitation with the event name', async () => {
    routes['POST /guests/guest/invitations'] = () => ({ token: 'secret-token' });
    open('guests');
    fireEvent.click(await screen.findByRole('button', { name: 'Issue invitation' }));
    const link = await screen.findByRole('link', { name: 'Download invitation' });
    expect(link).toHaveAttribute('href', 'data:image/png;base64,design');
    expect(createInvitationImage).toHaveBeenCalledWith('data:image/png;base64,qr', 'Mona', expect.objectContaining({ eventTitle: 'Garden party', action: 'Reply to this invitation' }));
  });
});
