import {
  render,
  screen,
  fireEvent,
  within
} from '@testing-library/react';

import {
  MemoryRouter,
  useLocation
} from 'react-router-dom';

import PopularWeddingSettings from './PopularWeddingSettings';

import { loadPublishedVenues } from '../utils/useLiveDiscoveryOptions';

jest.mock('../utils/useLiveDiscoveryOptions', () => ({
  loadPublishedVenues: jest.fn(),
  venueDiscoveryOptions: (records) => ({
    locations: ['Cairo'],
    types: records.map((venue) => ({ value: venue.type, label: venue.type })),
    budgets: [{ value: '50000', label: 'Up to EGP 50,000' }],
    guestCounts: [{ value: '150', label: '150 guests' }],
    supportsGuestCount: true,
    supportsDateAvailability: false
  })
}));

const publishedVenues = [
  { id: 'garden-1', name: 'Published Garden', type: 'Gardens', images: ['/images/published-garden.jpg'] },
  { id: 'hotel-1', name: 'Published Hotel', type: 'Hotels', images: ['/images/published-hotel.jpg'] },
  { id: 'beach-1', name: 'Published Beach Resort', type: 'Beach Resorts', images: ['/images/published-beach.jpg'] }
];

const SETTINGS = [
  {
    title: 'Garden weddings',
    venueType: 'Gardens'
  },
  {
    title: 'Luxury hotel weddings',
    venueType: 'Hotels'
  },
  {
    title: 'Beachfront weddings',
    venueType: 'Beach Resorts'
  }
];

function LocationDisplay() {
  const location = useLocation();

  return (
    <div data-testid="current-location">
      {location.pathname}{location.search}
    </div>
  );
}

async function renderSettings() {
  render(
    <MemoryRouter initialEntries={['/events/weddings']}>
      <PopularWeddingSettings />
      <LocationDisplay />
    </MemoryRouter>
  );
  await screen.findByRole('heading', { name: 'Garden weddings' });
}

function getCurrentUrl() {
  return new URL(
    screen.getByTestId('current-location').textContent,
    'https://gather.example'
  );
}

describe('PopularWeddingSettings rendering', () => {
  beforeEach(() => {
    loadPublishedVenues.mockResolvedValue(publishedVenues);
    jest.spyOn(window, 'scrollTo')
      .mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders the section heading', async () => {
    await renderSettings();

    expect(
      screen.getByRole('heading', {
        name: /popular wedding settings/i
      })
    ).toBeInTheDocument();
  });

  test('renders the section introduction', async () => {
    await renderSettings();

    expect(
      screen.getByText('FIND YOUR PERFECT SETTING')
    ).toBeInTheDocument();
  });

  test('renders three wedding setting cards', async () => {
    await renderSettings();

    expect(
      screen.getAllByRole('article')
    ).toHaveLength(3);
  });

  test.each(SETTINGS)(
    'renders the $title collection',
    async ({ title }) => {
      await renderSettings();

      expect(
        screen.getByRole('heading', {
          name: title
        })
      ).toBeInTheDocument();
    }
  );

  test.each(SETTINGS)(
    'uses the shared venue image for $title',
    async ({ title, venueType }) => {
      await renderSettings();

      const venue = publishedVenues.find(
        (item) => item.type === venueType
      );

      expect(venue).toBeDefined();

      expect(
        screen.getByRole('img', {
          name: title
        })
      ).toHaveAttribute('src', venue.images[0]);
    }
  );

  test.each(SETTINGS)(
    'uses accessible image attributes for $title',
    async ({ title }) => {
      await renderSettings();

      const image = screen.getByRole('img', {
        name: title
      });

      expect(image).toHaveAttribute('alt', title);
      expect(image).toHaveAttribute('loading', 'lazy');
      expect(image).toHaveAttribute('decoding', 'async');
    }
  );

  test('renders one collection button per card', async () => {
    await renderSettings();

    const cards = screen.getAllByRole('article');

    cards.forEach((card) => {
      expect(
        within(card).getAllByRole('button')
      ).toHaveLength(1);
    });
  });

  test('does not navigate automatically', async () => {
    await renderSettings();

    expect(getCurrentUrl().pathname)
      .toBe('/events/weddings');

    expect(getCurrentUrl().search).toBe('');
  });

  test('does not render unsupported wedding settings', async () => {
    await renderSettings();

    expect(
      screen.queryByRole('heading', {
        name: 'Grand ballrooms'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Outdoor terraces'
      })
    ).not.toBeInTheDocument();
  });
});

describe('PopularWeddingSettings navigation', () => {
  beforeEach(() => {
    loadPublishedVenues.mockResolvedValue(publishedVenues);
    jest.spyOn(window, 'scrollTo')
      .mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test.each(SETTINGS)(
    'navigates to the correct venue type for $title',
    async ({ title, venueType }) => {
      await renderSettings();

      fireEvent.click(
        screen.getByRole('button', {
          name: `Explore ${title.toLowerCase()}`
        })
      );

      const url = getCurrentUrl();

      expect(url.pathname).toBe('/venues');

      expect(url.searchParams.get('occasion'))
        .toBe('wedding');

      expect(url.searchParams.get('venueType'))
        .toBe(venueType);
    }
  );

  test.each(SETTINGS)(
    'scrolls to the top when exploring $title',
    async ({ title }) => {
      await renderSettings();

      fireEvent.click(
        screen.getByRole('button', {
          name: `Explore ${title.toLowerCase()}`
        })
      );

      expect(window.scrollTo)
        .toHaveBeenCalledWith(0, 0);
    }
  );

  test('updates the destination when switching collections', async () => {
    await renderSettings();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Explore garden weddings'
      })
    );

    expect(
      getCurrentUrl().searchParams.get('venueType')
    ).toBe('Gardens');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Explore luxury hotel weddings'
      })
    );

    expect(
      getCurrentUrl().searchParams.get('venueType')
    ).toBe('Hotels');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Explore beachfront weddings'
      })
    );

    expect(
      getCurrentUrl().searchParams.get('venueType')
    ).toBe('Beach Resorts');
  });

  test('handles repeated collection navigation consistently', async () => {
    await renderSettings();

    const button = screen.getByRole('button', {
      name: 'Explore garden weddings'
    });

    fireEvent.click(button);

    const firstDestination = getCurrentUrl().href;

    fireEvent.click(button);

    expect(getCurrentUrl().href)
      .toBe(firstDestination);
  });

  test('does not include unselected search filters', async () => {
    await renderSettings();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Explore garden weddings'
      })
    );

    const params = getCurrentUrl().searchParams;

    expect(params.has('location')).toBe(false);
    expect(params.has('date')).toBe(false);
    expect(params.has('guestCount')).toBe(false);
    expect(params.has('maxPrice')).toBe(false);
  });
});
