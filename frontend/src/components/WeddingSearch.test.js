import { MemoryRouter } from 'react-router-dom';
import {
  render,
  screen,
  fireEvent,
  within
} from '@testing-library/react';

import WeddingSearch from './WeddingSearch';

import {
  getLocalDateString,
  MAX_LOCATION_LENGTH
} from '../utils/weddingSearch';

function getCategory(name) {
  return within(
    screen.getByRole('group', {
      name: /wedding service categories/i
    })
  ).getByRole('button', { name });
}

function getFutureDate() {
  const date = new Date();
  date.setDate(date.getDate() + 30);
  return getLocalDateString(date);
}

function getPastDate() {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return getLocalDateString(date);
}

function renderWeddingSearch() {
  return render(
    <MemoryRouter initialEntries={['/events/weddings']}>
      <WeddingSearch />
    </MemoryRouter>
  );
}
describe('WeddingSearch rendering', () => {
  test('renders the discovery heading', () => {
    renderWeddingSearch();

    expect(
      screen.getByRole('heading', {
        name: /discover your dream wedding/i
      })
    ).toBeInTheDocument();
  });

  test('renders the selected discovery banner image', () => {
    const { container } = renderWeddingSearch();

    const image = container.querySelector(
      '.gather-wedding-search-banner img'
    );

    expect(image).toHaveAttribute(
      'src',
      expect.stringContaining(
        '/images/wedding-discovery/romantic-couple.jpg'
      )
    );

    expect(image).toHaveAttribute('alt', '');
  });

  test('renders all six service categories', () => {
    renderWeddingSearch();

    const categories = within(
      screen.getByRole('group', {
        name: /wedding service categories/i
      })
    ).getAllByRole('button');

    expect(categories).toHaveLength(6);
  });

  test.each([
    'Venues',
    'Photography',
    'Decoration',
    'Catering',
    'Planners',
    'Entertainment'
  ])('renders the %s category', (category) => {
    renderWeddingSearch();

    expect(
      getCategory(category)
    ).toBeInTheDocument();
  });

  test('selects venues by default', () => {
    renderWeddingSearch();

    expect(
      getCategory('Venues')
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('renders the default explore button', () => {
    renderWeddingSearch();

    expect(
      screen.getByRole('button', {
        name: /explore venues/i
      })
    ).toBeInTheDocument();
  });

  test('renders accessible location and date fields', () => {
    renderWeddingSearch();

    expect(
      screen.getByLabelText('Location')
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Wedding date')
    ).toBeInTheDocument();
  });

  test('sets the maximum location length', () => {
    renderWeddingSearch();

    expect(
      screen.getByLabelText('Location')
    ).toHaveAttribute(
      'maxlength',
      String(MAX_LOCATION_LENGTH)
    );
  });

  test('sets the minimum wedding date to today', () => {
    renderWeddingSearch();

    expect(
      screen.getByLabelText('Wedding date')
    ).toHaveAttribute(
      'min',
      getLocalDateString()
    );
  });
});

describe('WeddingSearch category selection', () => {
  test.each([
    ['Photography', 'photography'],
    ['Decoration', 'decoration'],
    ['Catering', 'catering'],
    ['Planners', 'planners'],
    ['Entertainment', 'entertainment']
  ])(
    'selects %s and updates the explore button',
    (category, buttonLabel) => {
      renderWeddingSearch();

      fireEvent.click(getCategory(category));

      expect(
        getCategory(category)
      ).toHaveAttribute('aria-pressed', 'true');

      expect(
        getCategory('Venues')
      ).toHaveAttribute('aria-pressed', 'false');

      expect(
        screen.getByRole('button', {
          name: `Explore ${buttonLabel}`
        })
      ).toBeInTheDocument();
    }
  );

  test('allows returning to the venues category', () => {
    renderWeddingSearch();

    fireEvent.click(getCategory('Photography'));
    fireEvent.click(getCategory('Venues'));

    expect(
      getCategory('Venues')
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      getCategory('Photography')
    ).toHaveAttribute('aria-pressed', 'false');
  });

  test('keeps only one category selected', () => {
    renderWeddingSearch();

    fireEvent.click(getCategory('Catering'));
    fireEvent.click(getCategory('Decoration'));

    const categories = within(
      screen.getByRole('group', {
        name: /wedding service categories/i
      })
    ).getAllByRole('button');

    const selected = categories.filter(
      (button) =>
        button.getAttribute('aria-pressed') === 'true'
    );

    expect(selected).toHaveLength(1);
    expect(selected[0]).toHaveTextContent('Decoration');
  });
});

describe('WeddingSearch input fields', () => {
  test('updates the location field', () => {
    renderWeddingSearch();

    const location = screen.getByLabelText('Location');

    fireEvent.change(location, {
      target: { value: 'New Cairo' }
    });

    expect(location).toHaveValue('New Cairo');
  });

  test('updates the wedding date', () => {
    renderWeddingSearch();

    const date = screen.getByLabelText('Wedding date');
    const futureDate = getFutureDate();

    fireEvent.change(date, {
      target: { value: futureDate }
    });

    expect(date).toHaveValue(futureDate);
  });

  test('hides advanced filters initially', () => {
    renderWeddingSearch();

    expect(
      screen.getByRole('button', {
        name: /more filters/i
      })
    ).toHaveAttribute('aria-expanded', 'false');

    expect(
      screen.getByLabelText('Guest count')
    ).not.toBeVisible();

    expect(
      screen.getByLabelText('Budget')
    ).not.toBeVisible();
  });

  test('opens advanced filters', () => {
    renderWeddingSearch();

    fireEvent.click(
      screen.getByRole('button', {
        name: /more filters/i
      })
    );

    expect(
      screen.getByRole('button', {
        name: /fewer filters/i
      })
    ).toHaveAttribute('aria-expanded', 'true');

    expect(
      screen.getByLabelText('Guest count')
    ).toBeVisible();

    expect(
      screen.getByLabelText('Budget')
    ).toBeVisible();
  });

  test('closes advanced filters', () => {
    renderWeddingSearch();

    fireEvent.click(
      screen.getByRole('button', {
        name: /more filters/i
      })
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: /fewer filters/i
      })
    );

    expect(
      screen.getByLabelText('Guest count')
    ).not.toBeVisible();

    expect(
      screen.getByLabelText('Budget')
    ).not.toBeVisible();
  });

  test('updates guest count and budget', () => {
    renderWeddingSearch();

    fireEvent.click(
      screen.getByRole('button', {
        name: /more filters/i
      })
    );

    const guests = screen.getByLabelText('Guest count');
    const budget = screen.getByLabelText('Budget');

    fireEvent.change(guests, {
      target: { value: '101-200' }
    });

    fireEvent.change(budget, {
      target: { value: '50000-100000' }
    });

    expect(guests).toHaveValue('101-200');
    expect(budget).toHaveValue('50000-100000');
  });

  test('preserves advanced values when filters close', () => {
    renderWeddingSearch();

    fireEvent.click(
      screen.getByRole('button', {
        name: /more filters/i
      })
    );

    fireEvent.change(
      screen.getByLabelText('Guest count'),
      { target: { value: '201-300' } }
    );

    fireEvent.change(
      screen.getByLabelText('Budget'),
      { target: { value: '100000-200000' } }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: /fewer filters/i
      })
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: /more filters/i
      })
    );

    expect(
      screen.getByLabelText('Guest count')
    ).toHaveValue('201-300');

    expect(
      screen.getByLabelText('Budget')
    ).toHaveValue('100000-200000');
  });
});

describe('WeddingSearch validation and submission', () => {
  test('accepts an empty optional search', () => {
    renderWeddingSearch();

    fireEvent.click(
      screen.getByRole('button', {
        name: /explore venues/i
      })
    );

    const feedback = screen.getByRole('status');

    expect(feedback).toHaveTextContent(
      'Search preferences saved for this view.'
    );

    expect(feedback).toHaveTextContent('All locations');
    expect(feedback).toHaveTextContent('Any date');
    expect(feedback).toHaveTextContent('Any guest count');
    expect(feedback).toHaveTextContent('Any budget');
  });

  test('submits complete valid search preferences', () => {
    renderWeddingSearch();

    const futureDate = getFutureDate();

    fireEvent.change(
      screen.getByLabelText('Location'),
      { target: { value: 'New Cairo' } }
    );

    fireEvent.change(
      screen.getByLabelText('Wedding date'),
      { target: { value: futureDate } }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: /more filters/i
      })
    );

    fireEvent.change(
      screen.getByLabelText('Guest count'),
      { target: { value: '101-200' } }
    );

    fireEvent.change(
      screen.getByLabelText('Budget'),
      { target: { value: '50000-100000' } }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: /explore venues/i
      })
    );

    const feedback = screen.getByRole('status');

    expect(feedback).toHaveTextContent('Venues');
    expect(feedback).toHaveTextContent('New Cairo');
    expect(feedback).toHaveTextContent(futureDate);
    expect(feedback).toHaveTextContent('101â€“200 guests');

    expect(feedback).toHaveTextContent(
      'EGP 50,000â€“100,000'
    );
  });

  test('rejects past wedding dates', () => {
    renderWeddingSearch();

    const date = screen.getByLabelText('Wedding date');

    fireEvent.change(date, {
      target: { value: getPastDate() }
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: /explore venues/i
      })
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your wedding date cannot be in the past.'
    );

    expect(date).toHaveAttribute('aria-invalid', 'true');

    expect(date).toHaveAttribute(
      'aria-describedby',
      'wedding-date-error'
    );

    expect(
      screen.queryByRole('status')
    ).not.toBeInTheDocument();
  });

  test('accepts the current wedding date', () => {
    renderWeddingSearch();

    fireEvent.change(
      screen.getByLabelText('Wedding date'),
      { target: { value: getLocalDateString() } }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: /explore venues/i
      })
    );

    expect(
      screen.getByRole('status')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument();
  });

  test('clears validation errors when the date changes', () => {
    renderWeddingSearch();

    const date = screen.getByLabelText('Wedding date');

    fireEvent.change(date, {
      target: { value: getPastDate() }
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: /explore venues/i
      })
    );

    expect(
      screen.getByRole('alert')
    ).toBeInTheDocument();

    fireEvent.change(date, {
      target: { value: getFutureDate() }
    });

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument();

    expect(date).toHaveAttribute('aria-invalid', 'false');
  });

  test('clears previous feedback when location changes', () => {
    renderWeddingSearch();

    fireEvent.click(
      screen.getByRole('button', {
        name: /explore venues/i
      })
    );

    expect(
      screen.getByRole('status')
    ).toBeInTheDocument();

    fireEvent.change(
      screen.getByLabelText('Location'),
      { target: { value: 'Sheikh Zayed' } }
    );

    expect(
      screen.queryByRole('status')
    ).not.toBeInTheDocument();
  });

  test('clears previous feedback when category changes', () => {
    renderWeddingSearch();

    fireEvent.click(
      screen.getByRole('button', {
        name: /explore venues/i
      })
    );

    expect(
      screen.getByRole('status')
    ).toBeInTheDocument();

    fireEvent.click(getCategory('Photography'));

    expect(
      screen.queryByRole('status')
    ).not.toBeInTheDocument();
  });

  test('submits a non-venue service category', () => {
    renderWeddingSearch();

    fireEvent.click(getCategory('Photography'));

    fireEvent.click(
      screen.getByRole('button', {
        name: /explore photography/i
      })
    );

    expect(
      screen.getByRole('status')
    ).toHaveTextContent('Photography');
  });

  test('normalizes whitespace in submitted locations', () => {
    renderWeddingSearch();

    fireEvent.change(
      screen.getByLabelText('Location'),
      { target: { value: '  New Cairo  ' } }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: /explore venues/i
      })
    );

    expect(
      screen.getByRole('status')
    ).toHaveTextContent('New Cairo');
  });

  test('discloses that live filtering is not connected', () => {
    renderWeddingSearch();

    fireEvent.click(
      screen.getByRole('button', {
        name: /explore venues/i
      })
    );

    expect(
      screen.getByRole('status')
    ).toHaveTextContent(
      'Live marketplace filtering and availability are not connected yet.'
    );
  });
});