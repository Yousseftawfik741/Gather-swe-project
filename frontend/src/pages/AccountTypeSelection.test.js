import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import GuestRoute from '../routing/GuestRoute';
import Register from './Register';
import Login from './Login';
import { AuthApiError, getCurrentUser, registerUser } from '../services/authService';

import { getAccountType, getAuthEntryPath, getAuthReturnPath } from '../routing/accountType';

describe('Gather account entry points', () => {
  test.each([
    ['/register', 'customer'],
    ['/login', 'customer'],
    ['/partner/register', 'provider'],
    ['/partner/login', 'provider'],
    ['/admin/login', 'admin']
  ])('identifies %s as the %s account flow', (pathname, expected) => {
    expect(getAccountType({ pathname, search: '' })).toBe(expected);
  });

  test.each([
    ['/register?accountType=provider', 'customer'],
    ['/login?accountType=admin', 'customer'],
    ['/login?accountType=ADMIN', 'customer'],
    ['/partner/register?accountType=admin', 'provider'],
    ['/admin/login?accountType=provider', 'admin']
  ])('does not derive privileged account type from query parameters at %s', (entry, expected) => {
    const url = new URL(entry, 'http://localhost');
    expect(getAccountType({ pathname: url.pathname, search: url.search })).toBe(expected);
  });

  test.each([
    ['/login', '/register'],
    ['/partner/login', '/register'],
    ['/admin/login', '/register']
  ])('generates the correct registration entry from %s', (pathname, expected) => {
    expect(getAuthEntryPath('/register', { pathname, search: '' })).toBe(expected);
  });

  test('returns administrators to the administrator dashboard', () => {
    expect(getAuthReturnPath({ state: {} }, { role: 'ADMIN' })).toBe('/admin');
  });

  test('returns providers to the provider dashboard', () => {
    expect(getAuthReturnPath({ state: {} }, { role: 'PROVIDER' })).toBe('/provider/dashboard');
  });

  test('does not allow customer return paths into privileged areas', () => {
    expect(getAuthReturnPath({ state: { from: { pathname: '/admin' } } }, { role: 'CUSTOMER' })).toBe('/');
    expect(getAuthReturnPath({ state: { from: { pathname: '/partner/register' } } }, { role: 'CUSTOMER' })).toBe('/');
    expect(getAuthReturnPath({ state: { from: { pathname: '/provider/dashboard' } } }, { role: 'CUSTOMER' })).toBe('/');
  });

  test('preserves a safe customer return destination', () => {
    expect(getAuthReturnPath({ state: { from: { pathname: '/account' } } }, { role: 'CUSTOMER' })).toBe('/account');
  });
});

jest.mock('../services/authService', () => ({
  ...jest.requireActual('../services/authService'),
  getCurrentUser: jest.fn(),
  registerUser: jest.fn()
}));

const customer = { id: 'customer-1', firstName: 'Test', lastName: 'User', email: 'test@example.com', role: 'CUSTOMER' };
const provider = { ...customer, id: 'provider-1', role: 'PROVIDER' };

function renderAccount(entry) {
  return render(<MemoryRouter initialEntries={[entry]}><AuthProvider><Routes>
    <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />
    <Route path="/partner/register" element={<GuestRoute><Register /></GuestRoute>} />
    <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
    <Route path="/partner/login" element={<GuestRoute><Login /></GuestRoute>} />
    <Route path="/admin/login" element={<GuestRoute><Login /></GuestRoute>} />
    <Route path="/" element={<h1>Gather homepage</h1>} />
    <Route path="/provider/dashboard" element={<h1>Provider dashboard</h1>} />
    <Route path="/admin" element={<h1>Administrator dashboard</h1>} />
  </Routes></AuthProvider></MemoryRouter>);
}

async function fillRegistration(isProvider) {
  const button = await screen.findByRole('button', { name: isProvider ? 'Create provider account' : 'Create account' });
  await waitFor(() => expect(button).toBeEnabled());
  const values = { 'First name': 'Test', 'Last name': 'User', 'Email address': 'test@example.com', 'Password': 'Test1234', 'Confirm password': 'Test1234' };
  if (isProvider) Object.assign(values, { 'Business name': 'Gather Test Studio', 'Business phone': '+201000000000', 'Business address': 'Giza, Egypt' });
  Object.entries(values).forEach(([label, value]) => fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } }));
  return button;
}

beforeEach(() => {
  getCurrentUser.mockRejectedValue(new AuthApiError('Authentication required', 401));
  registerUser.mockResolvedValue({ success: true, data: { user: customer } });
});

test('customer registration ignores administrator URL requests', async () => {
  renderAccount('/register?accountType=admin');
  expect(await screen.findByRole('heading', { name: 'Create an account' })).toBeInTheDocument();
  expect(screen.queryByLabelText('Business name')).not.toBeInTheDocument();
  fireEvent.click(await fillRegistration(false));
  expect(await screen.findByRole('heading', { name: 'Gather homepage' })).toBeInTheDocument();
  expect(registerUser).toHaveBeenCalledWith({ firstName: 'Test', lastName: 'User', email: 'test@example.com', password: 'Test1234' });
});

test('partner registration requires the distinct business fields', async () => {
  renderAccount('/partner/register');
  const button = await screen.findByRole('button', { name: 'Create provider account' });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  expect(screen.getByText('Enter your business name.')).toBeInTheDocument();
  expect(screen.getByText('Enter your business phone.')).toBeInTheDocument();
  expect(screen.getByText('Enter your business address.')).toBeInTheDocument();
  expect(registerUser).not.toHaveBeenCalled();
});

test('registers a provider from the shared registration page and opens the provider dashboard', async () => {
  registerUser.mockResolvedValue({ success: true, data: { user: provider } });
  renderAccount('/register');
  const choice = await screen.findByRole('radio', { name: 'Provider' });
  await waitFor(() => expect(choice).toBeEnabled());
  fireEvent.click(choice);
  fireEvent.click(await fillRegistration(true));
  expect(await screen.findByRole('heading', { name: 'Provider dashboard' })).toBeInTheDocument();
  expect(registerUser).toHaveBeenCalledWith({ firstName: 'Test', lastName: 'User', email: 'test@example.com', password: 'Test1234', accountType: 'provider', businessName: 'Gather Test Studio', phone: '+201000000000', address: 'Giza, Egypt' });
});

test('preserves partner registration and sign-in navigation', async () => {
  renderAccount('/partner/register');
  fireEvent.click(await screen.findByRole('link', { name: 'Sign in' }));
  expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register');
});

test('never offers public administrator registration', async () => {
  renderAccount('/register?accountType=admin');
  expect(await screen.findByRole('radio', { name: 'Customer' })).toBeChecked();
  expect(screen.queryByRole('radio', { name: /admin/i })).not.toBeInTheDocument();
});

test('verifies an uncertain provider registration instead of submitting twice', async () => {
  registerUser.mockRejectedValue(new AuthApiError('Connection unavailable', 0));
  renderAccount('/partner/register');
  fireEvent.click(await fillRegistration(true));
  const verify = await screen.findByRole('button', { name: 'Verify session' });
  getCurrentUser.mockResolvedValue({ success: true, data: { user: provider } });
  fireEvent.click(verify);
  expect(await screen.findByRole('heading', { name: 'Provider dashboard' })).toBeInTheDocument();
  expect(registerUser).toHaveBeenCalledTimes(1);
});
