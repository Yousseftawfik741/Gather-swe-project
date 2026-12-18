import {
  render,
  screen
} from '@testing-library/react';

import { MemoryRouter } from 'react-router-dom';

import MyEvents from './MyEvents';

import {
  loadEventCollection
} from '../utils/eventCollectionStorage';

jest.mock('../components/Navbar', () => () => null);

jest.mock('../components/Footer', () => () => null);

jest.mock('../utils/eventCollectionStorage', () => ({
  ...jest.requireActual('../utils/eventCollectionStorage'),
  loadEventCollection: jest.fn()
}));

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/my-events']}>
      <MyEvents />
    </MemoryRouter>
  );
}

function getPrivacyNotice() {
  return screen.getByRole('note', {
    name: 'Demo privacy notice'
  });
}

describe('My Events demo storage privacy', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    loadEventCollection.mockReturnValue({
      success: true,
      events: []
    });
  });

  test('displays an accessible privacy notice', () => {
    renderDashboard();

    expect(getPrivacyNotice()).toBeVisible();
  });

  test('identifies the dashboard as demonstration only', () => {
    renderDashboard();

    expect(getPrivacyNotice()).toHaveTextContent(
      'Demonstration only.'
    );
  });

  test('explains that information is stored locally', () => {
    renderDashboard();

    expect(getPrivacyNotice()).toHaveTextContent(
      /this browser's local storage/i
    );
  });

  test('explains that data is not saved to the Gather account', () => {
    renderDashboard();

    expect(getPrivacyNotice()).toHaveTextContent(
      'not in your Gather account'
    );
  });

  test('warns that stored information is not protected by individual accounts', () => {
    renderDashboard();

    expect(getPrivacyNotice()).toHaveTextContent(
      /not protected by individual user accounts/i
    );
  });

  test('explains the shared browser access risk', () => {
    renderDashboard();

    expect(getPrivacyNotice()).toHaveTextContent(
      /Anyone using the same browser profile may be able to access it/i
    );
  });

  test('explains that clearing browser data may remove saved information', () => {
    renderDashboard();

    expect(getPrivacyNotice()).toHaveTextContent(
      /may be lost if browser data is cleared/i
    );
  });

  test('instructs users to use fictional information', () => {
    renderDashboard();

    expect(getPrivacyNotice()).toHaveTextContent(
      /Please use fictional event details and guest information/i
    );
  });

  test('warns users against entering sensitive personal information', () => {
    renderDashboard();

    expect(getPrivacyNotice()).toHaveTextContent(
      /Do not enter real names, email addresses, private addresses or other sensitive personal information/i
    );
  });

  test('preserves the privacy notice when storage fails', () => {
    loadEventCollection.mockReturnValue({
      success: false,
      events: [],
      error: 'Unable to load events.'
    });

    renderDashboard();

    expect(getPrivacyNotice()).toBeVisible();

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent('Unable to load events.');
  });

  test('preserves the privacy notice when storage produces a warning', () => {
    loadEventCollection.mockReturnValue({
      success: true,
      events: [],
      warning: 'An older draft could not be loaded.'
    });

    renderDashboard();

    expect(getPrivacyNotice()).toBeVisible();

    expect(
      screen.getByText('An older draft could not be loaded.')
    ).toBeInTheDocument();
  });
});