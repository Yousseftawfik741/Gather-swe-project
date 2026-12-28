
import {
  fireEvent,
  render,
  screen
} from '@testing-library/react';

import {
  MemoryRouter,
  Route,
  Routes,
  useLocation
} from 'react-router-dom';

import CorporateEvents from '../pages/CorporateEvents';
import LiveEntertainment from '../pages/LiveEntertainment';
import { loadPublishedVenues } from '../utils/useLiveDiscoveryOptions';

jest.mock('../utils/useLiveDiscoveryOptions', () => ({ loadPublishedVenues: jest.fn() }));
beforeEach(() => loadPublishedVenues.mockResolvedValue([]));

jest.mock('./Navbar', () => () => (
  <nav aria-label="Main navigation" />
));

jest.mock('./Footer', () => () => (
  <footer />
));

function Destination() {
  const location = useLocation();

  return (
    <main>
      <h1>Destination</h1>
      <p>{location.pathname}{location.search}</p>
      <p>
        {location.state?.occasion || 'No occasion selected'}
      </p>
    </main>
  );
}

function renderDiscovery(Page) {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route
          path="/"
          element={<Page />}
        />

        <Route
          path="*"
          element={<Destination />}
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('Corporate Events Discovery', () => {
  test('renders the corporate hero', () => {
    renderDiscovery(CorporateEvents);

    expect(
      screen.getByRole('heading', {
        name: 'Make Business Events Extraordinary'
      })
    ).toBeInTheDocument();
  });

  test('renders six corporate event types', () => {
    renderDiscovery(CorporateEvents);

    [
      'Conferences',
      'Business Meetings',
      'Corporate Dinners',
      'Product Launches',
      'Networking Events',
      'Team Building'
    ].forEach((title) => {
      expect(
        screen.getByRole('button', {
          name: new RegExp(title, 'i')
        })
      ).toBeInTheDocument();
    });
  });

  test('selects conferences by default', () => {
    renderDiscovery(CorporateEvents);

    expect(
      screen.getByRole('button', {
        name: /Conferences/i
      })
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('updates the selected corporate event', () => {
    renderDiscovery(CorporateEvents);

    const meeting = screen.getByRole('button', {
      name: /Business Meetings/i
    });

    fireEvent.click(meeting);

    expect(meeting).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    expect(
      screen.getByRole('button', {
        name: /Conferences/i
      })
    ).toHaveAttribute('aria-pressed', 'false');
  });

  test('passes conference to the Event Builder', () => {
    renderDiscovery(CorporateEvents);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Plan This Event'
      })
    );

    expect(
      screen.getByText('/event-builder?mode=new')
    ).toBeInTheDocument();

    expect(
      screen.getByText('conference')
    ).toBeInTheDocument();
  });

  test('passes corporate for business meetings', () => {
    renderDiscovery(CorporateEvents);

    fireEvent.click(
      screen.getByRole('button', {
        name: /Business Meetings/i
      })
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Plan This Event'
      })
    );

    expect(
      screen.getByText('corporate')
    ).toBeInTheDocument();
  });

  test('provides venue marketplace navigation', () => {
    renderDiscovery(CorporateEvents);

    expect(
      screen.getByRole('link', {
        name: 'Explore Venues'
      })
    ).toHaveAttribute('href', '/venues?occasion=conference');
  });

  test.each([
    ['Catering', '/services/catering'],
    ['Event Planning', '/services/planning'],
    ['Photography', '/services/photography']
  ])(
    'links %s to the existing marketplace',
    (title, path) => {
      renderDiscovery(CorporateEvents);

      expect(
        screen.getByRole('link', {
          name: new RegExp(`^${title}`, 'i')
        })
      ).toHaveAttribute('href', path + '?occasion=conference');
    }
  );
});

describe('Live Entertainment Discovery', () => {
  test('renders the entertainment hero', () => {
    renderDiscovery(LiveEntertainment);

    expect(
      screen.getByRole('heading', {
        name: 'Experience Entertainment Like Never Before'
      })
    ).toBeInTheDocument();
  });

  test('renders six entertainment categories', () => {
    renderDiscovery(LiveEntertainment);

    [
      'Concerts',
      'Live Bands',
      'DJ Events',
      'Festivals',
      'Stage Shows',
      'Private Shows'
    ].forEach((title) => {
      expect(
        screen.getByRole('button', {
          name: new RegExp(title, 'i')
        })
      ).toBeInTheDocument();
    });
  });

  test('selects concerts by default', () => {
    renderDiscovery(LiveEntertainment);

    expect(
      screen.getByRole('button', {
        name: /Concerts/i
      })
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('updates the selected entertainment category', () => {
    renderDiscovery(LiveEntertainment);

    const festival = screen.getByRole('button', {
      name: /Festivals/i
    });

    fireEvent.click(festival);

    expect(festival).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    expect(
      screen.getByRole('button', {
        name: /Concerts/i
      })
    ).toHaveAttribute('aria-pressed', 'false');
  });

  test('uses the supported other occasion for concerts', () => {
    renderDiscovery(LiveEntertainment);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Plan This Event'
      })
    );

    expect(
      screen.getByText('/event-builder?mode=new')
    ).toBeInTheDocument();

    expect(
      screen.getByText('other')
    ).toBeInTheDocument();
  });

  test('passes private-party for private shows', () => {
    renderDiscovery(LiveEntertainment);

    fireEvent.click(
      screen.getByRole('button', {
        name: /Private Shows/i
      })
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Plan This Event'
      })
    );

    expect(
      screen.getByText('private-party')
    ).toBeInTheDocument();
  });

  test('provides venue marketplace navigation', () => {
    renderDiscovery(LiveEntertainment);

    expect(
      screen.getByRole('link', {
        name: 'Explore Venues'
      })
    ).toHaveAttribute('href', '/venues?occasion=other');
  });

  test.each([
    ['Music and Performers', '/services/entertainment'],
    ['Event Coordination', '/services/planning'],
    ['Food and Hospitality', '/services/catering']
  ])(
    'links %s to the existing marketplace',
    (title, path) => {
      renderDiscovery(LiveEntertainment);

      expect(
        screen.getByRole('link', {
          name: new RegExp(`^${title}`, 'i')
        })
      ).toHaveAttribute('href', path + '?occasion=other');
    }
  );
});

test('shows approved venue photographs and links to venue details', async () => {
  loadPublishedVenues.mockResolvedValueOnce([{ id: 'venue-1', name: 'Conference venue', city: 'Cairo', type: 'Conference Halls', capacity: 100, images: ['/images/demo-venues/summitevents.jpg'] }]);
  renderDiscovery(CorporateEvents);
  const card = await screen.findByRole('link', { name: /Conference venue/i });
  expect(card).toHaveAttribute('href', '/venues/venue-1');
  expect(card.querySelector('img')).toHaveAttribute('src', '/images/demo-venues/summitevents.jpg');
});
