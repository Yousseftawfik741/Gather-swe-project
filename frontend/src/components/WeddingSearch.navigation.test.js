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

import {
  getLocalDateString
} from '../utils/weddingSearch';

import { getVenues } from '../services/venueService';
import { getMarketplaceServices } from '../services/serviceMarketplaceApi';
import { publishedVenue, publishedProvider, liveFixtureOptions } from '../utils/discoveryTestFixtures';

jest.mock('../services/venueService');
jest.mock('../services/serviceMarketplaceApi');

const SERVICE_CATEGORIES = [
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

async function selectCategory(name) {
  const categories = screen.getByRole('group', {
    name: /wedding service categories/i
  });

  fireEvent.click(
    within(categories).getByRole('button', { name })
  );
  await waitFor(() => expect(screen.getByLabelText('Budget').querySelector(name === 'Venues' ? 'option[value="45000"]' : 'option[value="5500"]')).not.toBeNull());
}

function submitSearch(category) {
  fireEvent.click(
    screen.getByRole('button', {
      name: `Explore ${category.toLowerCase()}`
    })
  );
}

function changeField(label, value) {
  fireEvent.change(
    screen.getByLabelText(label),
    { target: { value } }
  );
}

function getCurrentUrl() {
  return new URL(
    screen.getByTestId('current-location').textContent,
    'https://gather.example'
  );
}

function getFutureDate() {
  const date = new Date();

  date.setDate(date.getDate() + 30);

  return getLocalDateString(date);
}

describe('WeddingSearch navigation integration', () => {
  beforeEach(() => {
    getVenues.mockResolvedValue({ venues: [publishedVenue] });
    getMarketplaceServices.mockResolvedValue([publishedProvider]);
    jest.spyOn(window, 'scrollTo')
      .mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test.each(SERVICE_CATEGORIES)(
    'navigates to the %s marketplace',
    async (label, category) => {
      await renderSearch();

      await selectCategory(label);
      submitSearch(label);

      const url = getCurrentUrl();

      expect(url.pathname)
        .toBe(`/services/${category}`);

      expect(url.searchParams.get('occasion'))
        .toBe('wedding');

      expect(url.searchParams.get('view'))
        .toBe('providers');
    }
  );

  test('does not navigate when only selecting a category', async () => {
    await renderSearch();

    await selectCategory('Photography');

    expect(getCurrentUrl().pathname)
      .toBe('/events/weddings');

    expect(window.scrollTo)
      .not.toHaveBeenCalled();
  });

  test('navigates to the venue marketplace', async () => {
    await renderSearch();

    submitSearch('Venues');

    expect(getCurrentUrl().pathname)
      .toBe('/venues');

    expect(getCurrentUrl().search)
      .toBe('?occasion=wedding');
  });

  test('preserves all selected venue filters', async () => {
    await renderSearch();

    const options = liveFixtureOptions('venues');
    const date = getFutureDate();

    const location = options.locations[0];
    const venueType = options.types[0].value;
    const guestCount = options.guestCounts[0].value;
    const budget = options.budgets[0].value;

    changeField('Location', location);
    changeField('Wedding date', date);
    changeField('Venue type', venueType);
    changeField('Guest count', guestCount);
    changeField('Budget', budget);

    submitSearch('Venues');

    const url = getCurrentUrl();

    expect(url.pathname).toBe('/venues');

    expect(url.searchParams.get('occasion'))
      .toBe('wedding');

    expect(url.searchParams.get('location'))
      .toBe(location);

    expect(url.searchParams.get('date'))
      .toBe(date);

    expect(url.searchParams.get('venueType'))
      .toBe(venueType);

    expect(url.searchParams.get('guestCount'))
      .toBe(guestCount);

    expect(url.searchParams.get('maxPrice'))
      .toBe(budget);

    expect(url.searchParams.has('guestRange'))
      .toBe(false);

    expect(url.searchParams.has('budget'))
      .toBe(false);
  });

  test.each(SERVICE_CATEGORIES)(
    'preserves selected filters for %s',
    async (label, category) => {
      await renderSearch();

      await selectCategory(label);

      const options = liveFixtureOptions(category);
      const date = getFutureDate();

      const location = options.locations[0];
      const budget = options.budgets[0].value;

      changeField('Location', location);
      changeField('Wedding date', date);
      changeField('Budget', budget);

      submitSearch(label);

      const url = getCurrentUrl();

      expect(url.pathname)
        .toBe(`/services/${category}`);

      expect(url.searchParams.get('occasion'))
        .toBe('wedding');

      expect(url.searchParams.get('location'))
        .toBe(location);

      expect(url.searchParams.get('date'))
        .toBe(date);

      expect(url.searchParams.has('collection')).toBe(false);

      expect(url.searchParams.get('maxPrice'))
        .toBe(budget);

      expect(url.searchParams.get('view'))
        .toBe('providers');

      expect(url.searchParams.has('guestCount'))
        .toBe(false);

      expect(url.searchParams.has('venueType'))
        .toBe(false);
    }
  );

  test('prevents navigation when the wedding date is invalid', async () => {
    await renderSearch();

    await selectCategory('Entertainment');

    const pastDate = new Date();

    pastDate.setDate(pastDate.getDate() - 1);

    changeField(
      'Wedding date',
      getLocalDateString(pastDate)
    );

    submitSearch('Entertainment');

    expect(getCurrentUrl().pathname)
      .toBe('/events/weddings');

    expect(screen.getByRole('alert'))
      .toHaveTextContent(/past/i);

    expect(window.scrollTo)
      .not.toHaveBeenCalled();
  });

  test('uses the most recently selected service category', async () => {
    await renderSearch();

    await selectCategory('Photography');
    await selectCategory('Entertainment');

    submitSearch('Entertainment');

    expect(getCurrentUrl().pathname)
      .toBe('/services/entertainment');
  });

  test('does not transfer incompatible venue filters', async () => {
    await renderSearch();

    const options = liveFixtureOptions('venues');

    changeField(
      'Venue type',
      options.types[0].value
    );

    changeField(
      'Guest count',
      options.guestCounts[0].value
    );

    changeField(
      'Budget',
      options.budgets[0].value
    );

    await selectCategory('Photography');

    submitSearch('Photography');

    const params = getCurrentUrl().searchParams;

    expect(params.has('venueType')).toBe(false);
    expect(params.has('guestCount')).toBe(false);
    expect(params.has('maxPrice')).toBe(false);
  });

  test('preserves special characters in location searches', async () => {
    await renderSearch();

    const location = 'Cairo & Giza #1?';

    changeField('Location', location);

    submitSearch('Venues');

    const url = getCurrentUrl();

    expect(url.searchParams.get('location'))
      .toBe(location);

    expect(url.hash).toBe('');
  });

  test('allows custom locations without matching suggestions', async () => {
    await renderSearch();

    await selectCategory('Photography');

    changeField('Location', 'Unknown Location');

    submitSearch('Photography');

    expect(getCurrentUrl().pathname)
      .toBe('/services/photography');

    expect(
      getCurrentUrl().searchParams.get('location')
    ).toBe('Unknown Location');
  });

  test('omits empty optional filters', async () => {
    await renderSearch();

    await selectCategory('Catering');

    submitSearch('Catering');

    expect(getCurrentUrl().search)
      .toBe('?occasion=wedding&view=providers');
  });

  test('scrolls to the top after successful navigation', async () => {
    await renderSearch();

    await selectCategory('Photography');

    submitSearch('Photography');

    expect(window.scrollTo)
      .toHaveBeenCalledWith(0, 0);
  });
});
