import {
  render,
  screen,
  fireEvent
} from '@testing-library/react';

import {
  MemoryRouter,
  Routes,
  Route
} from 'react-router-dom';

import EventCategories from './EventCategories';

function renderCategories() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route
          path="/"
          element={<EventCategories />}
        />

        <Route
          path="/events/weddings"
          element={<h1>Wedding destination</h1>}
        />

        <Route
          path="/events/birthdays"
          element={<h1>Birthday destination</h1>}
        />

        <Route
          path="/events/celebrations"
          element={<h1>Celebrations destination</h1>}
        />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('EventCategories navigation', () => {
  test('renders all five event categories', () => {
    renderCategories();

    [
      'Weddings',
      'Birthdays',
      'Parties & Celebrations',
      'Corporate Events',
      'Live Entertainment'
    ].forEach((title) => {
      expect(
        screen.getByRole('heading', { name: title })
      ).toBeInTheDocument();
    });
  });

  test('makes the entire wedding card a navigation link', () => {
    renderCategories();

    const link = screen.getByRole('link', {
      name: /weddings/i
    });

    expect(link).toHaveAttribute(
      'href',
      '/events/weddings'
    );

    expect(link).toContainElement(
      screen.getByRole('heading', {
        name: 'Weddings'
      })
    );

    expect(link).toContainElement(
      screen.getByRole('img', {
        name: 'Weddings'
      })
    );
  });

  test('navigates when the wedding card image is clicked', () => {
    renderCategories();

    fireEvent.click(
      screen.getByRole('img', {
        name: 'Weddings'
      })
    );

    expect(
      screen.getByRole('heading', {
        name: 'Wedding destination'
      })
    ).toBeInTheDocument();
  });

  test('navigates when the wedding card heading is clicked', () => {
    renderCategories();

    fireEvent.click(
      screen.getByRole('heading', {
        name: 'Weddings'
      })
    );

    expect(
      screen.getByRole('heading', {
        name: 'Wedding destination'
      })
    ).toBeInTheDocument();
  });

  test('makes the entire birthday card a navigation link', () => {
    renderCategories();

    const link = screen.getByRole('link', {
      name: /birthdays/i
    });

    expect(link).toHaveAttribute(
      'href',
      '/events/birthdays'
    );

    expect(link).toContainElement(
      screen.getByRole('heading', {
        name: 'Birthdays'
      })
    );

    expect(link).toContainElement(
      screen.getByRole('img', {
        name: 'Birthdays'
      })
    );
  });

  test('navigates when the birthday card image is clicked', () => {
    renderCategories();

    fireEvent.click(
      screen.getByRole('img', {
        name: 'Birthdays'
      })
    );

    expect(
      screen.getByRole('heading', {
        name: 'Birthday destination'
      })
    ).toBeInTheDocument();
  });

  test('navigates when the birthday card heading is clicked', () => {
    renderCategories();

    fireEvent.click(
      screen.getByRole('heading', {
        name: 'Birthdays'
      })
    );

    expect(
      screen.getByRole('heading', {
        name: 'Birthday destination'
      })
    ).toBeInTheDocument();
  });

  test('makes the entire celebrations card a navigation link', () => {
    renderCategories();

    const link = screen.getByRole('link', {
      name: 'Explore parties and celebrations'
    });

    expect(link).toHaveAttribute(
      'href',
      '/events/celebrations'
    );

    expect(link).toContainElement(
      screen.getByRole('heading', {
        name: 'Parties & Celebrations'
      })
    );

    expect(link).toContainElement(
      screen.getByRole('img', {
        name: 'Parties & Celebrations'
      })
    );
  });

  test('navigates when the celebrations card image is clicked', () => {
    renderCategories();

    fireEvent.click(
      screen.getByRole('img', {
        name: 'Parties & Celebrations'
      })
    );

    expect(
      screen.getByRole('heading', {
        name: 'Celebrations destination'
      })
    ).toBeInTheDocument();
  });

  test('navigates when the celebrations card heading is clicked', () => {
    renderCategories();

    fireEvent.click(
      screen.getByRole('heading', {
        name: 'Parties & Celebrations'
      })
    );

    expect(
      screen.getByRole('heading', {
        name: 'Celebrations destination'
      })
    ).toBeInTheDocument();
  });

  test('keeps unfinished event categories as non-clickable cards', () => {
    renderCategories();

    expect(
      screen.getAllByRole('link')
    ).toHaveLength(3);

    [
      'Corporate Events',
      'Live Entertainment'
    ].forEach((title) => {
      const heading = screen.getByRole('heading', {
        name: title
      });

      screen.getAllByRole('link').forEach((link) => {
        expect(link).not.toContainElement(heading);
      });
    });
  });
});