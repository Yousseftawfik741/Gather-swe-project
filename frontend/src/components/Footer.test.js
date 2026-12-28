import {
  render,
  screen,
  fireEvent,
  within
} from '@testing-library/react';

import {
  MemoryRouter,
  Routes,
  Route,
  useLocation
} from 'react-router-dom';

import Footer from './Footer';
import EventCategories from './EventCategories';

const scrollIntoViewMock = jest.fn();

const originalScrollIntoView =
  Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'scrollIntoView'
  );

function LocationDisplay() {
  const location = useLocation();

  return (
    <output data-testid="current-location">
      {location.pathname}
      {location.hash}
    </output>
  );
}

function renderNavigation(initialPath = '/') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <LocationDisplay />

      <Routes>
        <Route
          path="/"
          element={
            <>
              <EventCategories />
              <Footer />
            </>
          }
        />

        <Route
          path="/venues"
          element={
            <>
              <h1>Venue marketplace</h1>
              <Footer />
            </>
          }
        />

        <Route
          path="/my-events"
          element={
            <>
              <h1>My events dashboard</h1>
              <Footer />
            </>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

function getFooterLink(name) {
  return within(
    screen.getByRole('contentinfo')
  ).getByRole('link', { name });
}

beforeEach(() => {
  jest.spyOn(window, 'scrollTo').mockImplementation(() => {});

  scrollIntoViewMock.mockClear();

  Object.defineProperty(
    HTMLElement.prototype,
    'scrollIntoView',
    {
      configurable: true,
      writable: true,
      value: scrollIntoViewMock
    }
  );
});

afterEach(() => {
  jest.restoreAllMocks();

  if (originalScrollIntoView) {
    Object.defineProperty(
      HTMLElement.prototype,
      'scrollIntoView',
      originalScrollIntoView
    );
  } else {
    Reflect.deleteProperty(
      HTMLElement.prototype,
      'scrollIntoView'
    );
  }
});

describe('Footer navigation', () => {
  test.each([
    'Home',
    /^Gather\s*\.$/
  ])('returns to the homepage top using %s', (name) => {
    renderNavigation('/venues');

    const link = getFooterLink(name);

    expect(link).toHaveAttribute(
      'href',
      '/#home'
    );

    fireEvent.click(link);

    expect(
      screen.getByTestId('current-location')
    ).toHaveTextContent('/#home');

    expect(
      window.scrollTo
    ).toHaveBeenCalledWith(0, 0);

    expect(
      scrollIntoViewMock
    ).not.toHaveBeenCalled();
  });

  test.each([
    [
      'Venues',
      '/venues',
      'Venue marketplace'
    ],
    [
      'My Events',
      '/my-events',
      'My events dashboard'
    ]
  ])(
    'opens the %s page',
    (name, destination, heading) => {
      renderNavigation();

      const link = getFooterLink(name);

      expect(link).toHaveAttribute(
        'href',
        destination
      );

      fireEvent.click(link);

      expect(
        screen.getByTestId('current-location')
      ).toHaveTextContent(destination);

      expect(
        screen.getByRole('heading', {
          name: heading
        })
      ).toBeInTheDocument();

      expect(
        window.scrollTo
      ).toHaveBeenCalledWith(0, 0);
    }
  );

  test.each([
    ['Events', 'events', 'start'],
    ['Explore Gather', 'events', 'start'],
    ['Weddings', 'category-weddings', 'center'],
    ['Birthdays', 'category-birthdays', 'center'],
    [
      'Parties & Celebrations',
      'category-celebrations',
      'center'
    ],
    [
      'Corporate Events',
      'category-corporate',
      'center'
    ],
    [
      'Live Entertainment',
      'category-entertainment',
      'center'
    ]
  ])(
    'navigates from another page to the %s destination',
    (name, targetId, block) => {
      renderNavigation('/venues');

      const link = getFooterLink(name);

      expect(link).toHaveAttribute(
        'href',
        `/#${targetId}`
      );

      fireEvent.click(link);

      expect(
        screen.getByTestId('current-location')
      ).toHaveTextContent(`/#${targetId}`);

      expect(
        scrollIntoViewMock
      ).toHaveBeenCalledWith({
        behavior: 'auto',
        block
      });

      expect(
        scrollIntoViewMock.mock.instances[0]
      ).toHaveAttribute('id', targetId);
    }
  );

  test('scrolls to the selected category from the homepage', () => {
    renderNavigation();

    fireEvent.click(
      getFooterLink('Birthdays')
    );

    expect(
      screen.getByTestId('current-location')
    ).toHaveTextContent('/#category-birthdays');

    expect(
      scrollIntoViewMock.mock.instances[0]
    ).toHaveAttribute('id', 'category-birthdays');
  });

  test('scrolls to the category when opening its direct URL', () => {
    renderNavigation('/#category-celebrations');

    expect(
      scrollIntoViewMock
    ).toHaveBeenCalledWith({
      behavior: 'auto',
      block: 'center'
    });

    expect(
      scrollIntoViewMock.mock.instances[0]
    ).toHaveAttribute('id', 'category-celebrations');
  });

  test('scrolls again when the same footer link is selected', () => {
    renderNavigation();

    fireEvent.click(
      getFooterLink('Events')
    );

    scrollIntoViewMock.mockClear();

    fireEvent.click(
      getFooterLink('Events')
    );

    expect(
      scrollIntoViewMock
    ).toHaveBeenCalledWith({
      behavior: 'auto',
      block: 'start'
    });
  });
});

test.each([
  ['Gather Partners', '/register?accountType=provider']
])('links %s to its separate login portal', (name, destination) => {
  renderNavigation();
  expect(getFooterLink(name)).toHaveAttribute('href', destination);
});


test('does not expose the administrator login in the public footer', () => {
  renderNavigation();
  expect(screen.queryByRole('link', { name: 'Staff Access' })).not.toBeInTheDocument();
});
