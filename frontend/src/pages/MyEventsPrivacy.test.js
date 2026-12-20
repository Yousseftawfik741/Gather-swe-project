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

function queryPrivacyNotice() {
  return screen.queryByRole('note', {
    name: 'Demo privacy notice'
  });
}

describe('My Events dashboard presentation', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    loadEventCollection.mockReturnValue({
      success: true,
      events: []
    });
  });

  test('does not display the former privacy notice', () => {
    renderDashboard();

    expect(
      queryPrivacyNotice()
    ).not.toBeInTheDocument();
  });

  test.each([
    /Demonstration only/i,
    /this browser's local storage/i,
    /not in your Gather account/i,
    /not protected by individual user accounts/i,
    /Anyone using the same browser profile/i,
    /may be lost if browser data is cleared/i,
    /Please use fictional event details/i,
    /Do not enter real names/i
  ])(
    'does not display the former description: %s',
    (description) => {
      renderDashboard();

      expect(
        screen.queryByText(description)
      ).not.toBeInTheDocument();
    }
  );

  test('displays genuine storage errors', () => {
    loadEventCollection.mockReturnValue({
      success: false,
      events: [],
      error: 'Unable to load events.'
    });

    renderDashboard();

    expect(
      queryPrivacyNotice()
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent('Unable to load events.');
  });

  test('displays genuine storage warnings', () => {
    loadEventCollection.mockReturnValue({
      success: true,
      events: [],
      warning: 'An older draft could not be loaded.'
    });

    renderDashboard();

    expect(
      queryPrivacyNotice()
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('An older draft could not be loaded.')
    ).toBeInTheDocument();
  });
});