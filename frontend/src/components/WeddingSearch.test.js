import {
  render,
  screen,
  fireEvent,
  waitFor,
  within
} from '@testing-library/react';

import {
  MemoryRouter,
  useLocation
} from 'react-router-dom';

import WeddingSearch from './WeddingSearch';

import { getVenues } from '../services/venueService';
import { getMarketplaceServices } from '../services/serviceMarketplaceApi';
import { publishedVenue, publishedProvider, liveFixtureOptions } from '../utils/discoveryTestFixtures';

import {
  getLocalDateString,
  MAX_LOCATION_LENGTH
} from '../utils/weddingSearch';

jest.mock('../services/venueService');
jest.mock('../services/serviceMarketplaceApi');

const CATEGORIES = [
  ['Venues', 'venues'],
  ['Photography', 'photography'],
  ['Decoration', 'decoration'],
  ['Catering', 'catering'],
  ['Planners', 'planning'],
  ['Entertainment', 'entertainment']
];

function LocationDisplay() {
  const location = useLocation();

  return (
    <div data-testid="current-location">
      {location.pathname}{location.search}
    </div>
  );
}

async function renderSearch() {
  render(
    <MemoryRouter initialEntries={['/events/weddings']}>
      <WeddingSearch />
      <LocationDisplay />
    </MemoryRouter>
  );
  await waitFor(() => expect(screen.getByLabelText('Budget').querySelector('option[value="45000"]')).not.toBeNull());
}

function getCategory(name) {
  return within(
    screen.getByRole('group', {
      name: /wedding service categories/i
    })
  ).getByRole('button', { name });
}

async function selectCategory(name) {
  fireEvent.click(getCategory(name));
  await waitFor(() => expect(screen.getByLabelText('Budget').querySelector(name === 'Venues' ? 'option[value="45000"]' : 'option[value="5500"]')).not.toBeNull());
}

function changeField(label, value) {
  fireEvent.change(
    screen.getByLabelText(label),
    { target: { value } }
  );
}

function submitSearch(category = 'venues') {
  fireEvent.click(
    screen.getByRole('button', {
      name: `Explore ${category}`
    })
  );
}

function getCurrentUrl() {
  return new URL(
    screen.getByTestId('current-location').textContent,
    'https://gather.example'
  );
}

beforeEach(() => {
  getVenues.mockResolvedValue({ venues: [publishedVenue] });
  getMarketplaceServices.mockResolvedValue([publishedProvider]);
  jest.spyOn(window, 'scrollTo')
    .mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('WeddingSearch rendering', () => {
  test('renders the wedding discovery heading', async () => {
    await renderSearch();

    expect(
      screen.getByRole('heading', {
        name: /discover your dream wedding/i
      })
    ).toBeInTheDocument();
  });

  test('renders all six search categories', async () => {
    await renderSearch();

    const group = screen.getByRole('group', {
      name: /wedding service categories/i
    });

    expect(
      within(group).getAllByRole('button')
    ).toHaveLength(6);
  });

  test.each(CATEGORIES)(
    'renders the %s category',
    async (label) => {
      await renderSearch();

      expect(getCategory(label))
        .toBeInTheDocument();
    }
  );

  test('uses venues as the default category', async () => {
    await renderSearch();

    expect(
      screen.getByRole('button', {
        name: /explore venues/i
      })
    ).toBeInTheDocument();
  });

  test('renders the location field', async () => {
    await renderSearch();

    expect(
      screen.getByLabelText('Location')
    ).toBeInTheDocument();
  });

  test('renders the wedding date field', async () => {
    await renderSearch();

    expect(
      screen.getByLabelText('Wedding date')
    ).toHaveAttribute('type', 'date');
  });

  test('prevents selecting dates before today', async () => {
    await renderSearch();

    expect(
      screen.getByLabelText('Wedding date')
    ).toHaveAttribute(
      'min',
      getLocalDateString()
    );
  });

  test('renders the venue type filter', async () => {
    await renderSearch();

    expect(
      screen.getByLabelText('Venue type')
    ).toBeVisible();
  });

  test('renders the guest count filter for venues', async () => {
    await renderSearch();

    expect(
      screen.getByLabelText('Guest count')
    ).toBeVisible();
  });

  test('renders the budget filter', async () => {
    await renderSearch();

    expect(
      screen.getByLabelText('Budget')
    ).toBeVisible();
  });

  test('discloses unverified date availability', async () => {
    await renderSearch();

    expect(
      screen.getByText(
        /date availability is not yet verified/i
      )
    ).toBeInTheDocument();
  });

  test('limits the location input length', async () => {
    await renderSearch();

    expect(
      screen.getByLabelText('Location')
    ).toHaveAttribute(
      'maxlength',
      String(MAX_LOCATION_LENGTH)
    );
  });
});

describe('WeddingSearch dynamic options', () => {
  test('provides location suggestions from venue data', async () => {
    await renderSearch();

    const input = screen.getByLabelText('Location');

    const datalist = document.getElementById(
      input.getAttribute('list')
    );

    const values = Array.from(
      datalist.options,
      (option) => option.value
    );

    expect(values).toEqual(
      liveFixtureOptions('venues').locations
    );
  });

  test('provides venue types from shared data', async () => {
    await renderSearch();

    const select = screen.getByLabelText('Venue type');

    const values = Array.from(
      select.options,
      (option) => option.value
    ).filter(Boolean);

    expect(values).toEqual(
      liveFixtureOptions('venues').types.map(
        (option) => option.value
      )
    );
  });

  test('provides guest counts from shared data', async () => {
    await renderSearch();

    const select = screen.getByLabelText('Guest count');

    const values = Array.from(
      select.options,
      (option) => option.value
    ).filter(Boolean);

    expect(values).toEqual(
      liveFixtureOptions('venues').guestCounts.map(
        (option) => option.value
      )
    );
  });

  test.each(CATEGORIES)(
    'provides category-specific budgets for %s',
    async (label, category) => {
      await renderSearch();

      await selectCategory(label);

      const select = screen.getByLabelText('Budget');

      const values = Array.from(
        select.options,
        (option) => option.value
      ).filter(Boolean);

      expect(values).toEqual(
        liveFixtureOptions(category).budgets.map(
          (option) => option.value
        )
      );
      if (category === 'venues') {
        expect(getVenues).toHaveBeenCalledWith(expect.objectContaining({ supportedEventType: 'WEDDING' }));
      } else {
        expect(getMarketplaceServices).toHaveBeenCalledWith({ occasion: 'wedding', categoryId: category });
      }
    }
  );

  test.each(CATEGORIES)(
    'provides category-specific locations for %s',
    async (label, category) => {
      await renderSearch();

      await selectCategory(label);

      const input = screen.getByLabelText('Location');

      const datalist = document.getElementById(
        input.getAttribute('list')
      );

      const values = Array.from(
        datalist.options,
        (option) => option.value
      );

      expect(values).toEqual(
        liveFixtureOptions(category).locations
      );
    }
  );

  test.each(CATEGORIES.slice(1))(
    'hides unsupported guest counts for %s',
    async (label) => {
      await renderSearch();

      await selectCategory(label);

      expect(
        screen.queryByLabelText('Guest count')
      ).not.toBeInTheDocument();
    }
  );

  test.each(CATEGORIES.slice(1))(
    'does not invent unsupported service collections for %s',
    async (label, category) => {
      await renderSearch();

      await selectCategory(label);

      const select = screen.getByLabelText(
        /service type/i
      );

      const values = Array.from(
        select.options,
        (option) => option.value
      ).filter(Boolean);

      expect(values).toEqual(
        liveFixtureOptions(category).types.map(
          (option) => option.value
        )
      );
    }
  );
});

describe('WeddingSearch interactions', () => {
  test('allows customers to type a custom location', async () => {
    await renderSearch();

    changeField('Location', 'Sheikh Zayed');

    expect(
      screen.getByLabelText('Location')
    ).toHaveValue('Sheikh Zayed');
  });

  test('allows customers to select a venue type', async () => {
    await renderSearch();

    const value =
      liveFixtureOptions('venues').types[0].value;

    changeField('Venue type', value);

    expect(
      screen.getByLabelText('Venue type')
    ).toHaveValue(value);
  });

  test('allows customers to select a guest count', async () => {
    await renderSearch();

    const value =
      liveFixtureOptions('venues').guestCounts[0].value;

    changeField('Guest count', value);

    expect(
      screen.getByLabelText('Guest count')
    ).toHaveValue(value);
  });

  test('allows customers to select a budget', async () => {
    await renderSearch();

    const value =
      liveFixtureOptions('venues').budgets[0].value;

    changeField('Budget', value);

    expect(
      screen.getByLabelText('Budget')
    ).toHaveValue(value);
  });

  test('clears incompatible filters when changing category', async () => {
    await renderSearch();

    changeField(
      'Venue type',
      liveFixtureOptions('venues').types[0].value
    );

    changeField(
      'Guest count',
      liveFixtureOptions('venues').guestCounts[0].value
    );

    changeField(
      'Budget',
      liveFixtureOptions('venues').budgets[0].value
    );

    await selectCategory('Photography');

    expect(
      screen.getByLabelText('Budget')
    ).toHaveValue('');

    expect(
      screen.queryByLabelText('Guest count')
    ).not.toBeInTheDocument();

    expect(
      screen.queryByLabelText('Venue type')
    ).not.toBeInTheDocument();
  });

  test('preserves the selected date when changing category', async () => {
    await renderSearch();

    const future = new Date();

    future.setDate(future.getDate() + 30);

    const date = getLocalDateString(future);

    changeField('Wedding date', date);

    await selectCategory('Catering');

    expect(
      screen.getByLabelText('Wedding date')
    ).toHaveValue(date);
  });

  test('does not navigate when only changing category', async () => {
    await renderSearch();

    await selectCategory('Photography');

    expect(getCurrentUrl().pathname)
      .toBe('/events/weddings');
  });

  test('restores venue filters when returning to venues', async () => {
    await renderSearch();

    await selectCategory('Photography');
    await selectCategory('Venues');

    expect(
      screen.getByLabelText('Guest count')
    ).toBeVisible();

    expect(
      screen.getByLabelText('Venue type')
    ).toBeVisible();
  });

  test('preserves values when selecting the active category', async () => {
    await renderSearch();

    changeField('Location', 'Cairo');

    await selectCategory('Venues');

    expect(
      screen.getByLabelText('Location')
    ).toHaveValue('Cairo');
  });
});

describe('WeddingSearch submission', () => {
  test('submits an empty venue search', async () => {
    await renderSearch();

    submitSearch();

    expect(getCurrentUrl().pathname)
      .toBe('/venues');

    expect(getCurrentUrl().search)
      .toBe('?occasion=wedding');
  });

  test('normalizes whitespace in submitted locations', async () => {
    await renderSearch();

    changeField('Location', '  New Cairo  ');

    submitSearch();

    expect(
      getCurrentUrl().searchParams.get('location')
    ).toBe('New Cairo');
  });

  test('submits a non-venue service category', async () => {
    await renderSearch();

    await selectCategory('Photography');

    submitSearch('photography');

    expect(getCurrentUrl().pathname)
      .toBe('/services/photography');

    expect(
      getCurrentUrl().searchParams.get('view')
    ).toBe('providers');
  });

  test('rejects a past wedding date', async () => {
    await renderSearch();

    const past = new Date();

    past.setDate(past.getDate() - 1);

    changeField(
      'Wedding date',
      getLocalDateString(past)
    );

    submitSearch();

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(/past/i);

    expect(getCurrentUrl().pathname)
      .toBe('/events/weddings');
  });

  test('clears the date error after correction', async () => {
    await renderSearch();

    const past = new Date();

    past.setDate(past.getDate() - 1);

    changeField(
      'Wedding date',
      getLocalDateString(past)
    );

    submitSearch();

    expect(
      screen.getByRole('alert')
    ).toBeInTheDocument();

    changeField(
      'Wedding date',
      getLocalDateString()
    );

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument();
  });

  test('scrolls to the top after valid submission', async () => {
    await renderSearch();

    submitSearch();

    expect(window.scrollTo)
      .toHaveBeenCalledWith(0, 0);
  });
});
