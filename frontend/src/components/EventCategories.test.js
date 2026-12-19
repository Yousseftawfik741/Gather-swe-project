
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

const categoryCases = [
  {
    title: 'Weddings',
    label: 'Explore weddings',
    path: '/events/weddings',
    destination: 'Wedding destination'
  },
  {
    title: 'Birthdays',
    label: 'Explore birthdays',
    path: '/events/birthdays',
    destination: 'Birthday destination'
  },
  {
    title: 'Parties & Celebrations',
    label: 'Explore parties and celebrations',
    path: '/events/celebrations',
    destination: 'Celebrations destination'
  },
  {
    title: 'Corporate Events',
    label: 'Explore corporate events',
    path: '/events/corporate',
    destination: 'Corporate destination'
  },
  {
    title: 'Live Entertainment',
    label: 'Explore live entertainment',
    path: '/events/live-entertainment',
    destination: 'Entertainment destination'
  }
];

function renderCategories() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route
          path="/"
          element={<EventCategories />}
        />

        {categoryCases.map((category) => (
          <Route
            key={category.path}
            path={category.path}
            element={<h1>{category.destination}</h1>}
          />
        ))}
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

    categoryCases.forEach(({ title }) => {
      expect(
        screen.getByRole('heading', { name: title })
      ).toBeInTheDocument();
    });
  });

  test('makes all five categories clickable', () => {
    renderCategories();

    expect(
      screen.getAllByRole('link')
    ).toHaveLength(5);
  });

  test.each(categoryCases)(
    'makes the entire $title card a navigation link',
    ({ title, label, path }) => {
      renderCategories();

      const link = screen.getByRole('link', {
        name: label
      });

      expect(link).toHaveAttribute('href', path);

      expect(link).toContainElement(
        screen.getByRole('heading', { name: title })
      );

      expect(link).toContainElement(
        screen.getByRole('img', { name: title })
      );
    }
  );

  test.each(categoryCases)(
    'navigates when the $title image is clicked',
    ({ title, destination }) => {
      renderCategories();

      fireEvent.click(
        screen.getByRole('img', { name: title })
      );

      expect(
        screen.getByRole('heading', {
          name: destination
        })
      ).toBeInTheDocument();
    }
  );

  test.each(categoryCases)(
    'navigates when the $title heading is clicked',
    ({ title, destination }) => {
      renderCategories();

      fireEvent.click(
        screen.getByRole('heading', { name: title })
      );

      expect(
        screen.getByRole('heading', {
          name: destination
        })
      ).toBeInTheDocument();
    }
  );
});
