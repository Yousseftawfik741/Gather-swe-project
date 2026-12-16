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

import WeddingMarketplace from './WeddingMarketplace';

import {
  weddingMarketplaceIntroduction,
  weddingServices,
  weddingMarketplaceClosing
} from '../data/weddingServices';

const allCollections = weddingServices.flatMap(
  (service) =>
    service.collections.map((collection) => ({
      serviceId: service.id,
      ...collection
    }))
);

const planningNotice =
  'The event planning experience will be connected when the event builder integration is ready.';

function LocationDisplay() {
  const location = useLocation();

  return (
    <div data-testid="current-location">
      {location.pathname}
      {location.search}
    </div>
  );
}

function renderMarketplace() {
  return render(
    <MemoryRouter initialEntries={['/events/weddings']}>
      <WeddingMarketplace />
      <LocationDisplay />
    </MemoryRouter>
  );
}

function selectCollection(title) {
  fireEvent.click(
    screen.getByRole('button', {
      name: `Explore ${title}`
    })
  );
}

function startPlanning() {
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Start planning your wedding'
    })
  );
}

function getCurrentLocation() {
  return screen.getByTestId('current-location')
    .textContent;
}

function expectMarketplaceDestination(
  serviceId,
  collectionId
) {
  const location = new URL(
    getCurrentLocation(),
    'http://localhost'
  );

  expect(location.pathname)
    .toBe(`/services/${serviceId}`);

  expect(location.searchParams.get('occasion'))
    .toBe('wedding');

  if (collectionId) {
    expect(location.searchParams.get('collection'))
      .toBe(collectionId);
  } else {
    expect(location.searchParams.has('collection'))
      .toBe(false);
  }
}

function findCollection(title) {
  const collection = allCollections.find(
    (item) => item.title === title
  );

  expect(collection).toBeDefined();

  return collection;
}

function expectCollectionDestination(title) {
  const collection = findCollection(title);

  expectMarketplaceDestination(
    collection.serviceId,
    collection.id
  );
}

beforeEach(() => {
  jest.spyOn(window, 'scrollTo')
    .mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('WeddingMarketplace rendering', () => {
  test('renders the marketplace introduction heading', () => {
    renderMarketplace();

    expect(
      screen.getByRole('heading', {
        name: weddingMarketplaceIntroduction.title,
        level: 2
      })
    ).toBeInTheDocument();
  });

  test('provides an accessible marketplace region', () => {
    renderMarketplace();

    expect(
      screen.getByRole('region', {
        name: weddingMarketplaceIntroduction.title
      })
    ).toHaveAttribute('id', 'wedding-marketplace');
  });

  test('renders the introduction description', () => {
    renderMarketplace();

    expect(
      screen.getByText(
        weddingMarketplaceIntroduction.description
      )
    ).toBeInTheDocument();
  });

  test('renders all four introduction photographs', () => {
    renderMarketplace();

    weddingMarketplaceIntroduction.images.forEach(
      (source) => {
        const image = screen.getAllByAltText('').find(
          (element) =>
            element.getAttribute('src') === source
        );

        expect(image).toBeDefined();
        expect(image).toHaveAttribute('loading', 'lazy');
        expect(image).toHaveAttribute('decoding', 'async');
      }
    );
  });

  test('renders exactly five category navigation links', () => {
    renderMarketplace();

    const navigation = screen.getByRole('navigation', {
      name: 'Wedding service categories'
    });

    expect(
      within(navigation).getAllByRole('link')
    ).toHaveLength(5);
  });

  test.each(weddingServices)(
    'renders the $id service section',
    (service) => {
      renderMarketplace();

      expect(
        screen.getByRole('region', {
          name: service.title
        })
      ).toBeInTheDocument();
    }
  );

  test.each(weddingServices)(
    'links the $id category to its existing section',
    (service) => {
      renderMarketplace();

      const navigation = screen.getByRole('navigation', {
        name: 'Wedding service categories'
      });

      const link = within(navigation).getByRole('link', {
        name: service.navigationLabel
      });

      const target = `wedding-service-${service.id}`;

      expect(link).toHaveAttribute('href', `#${target}`);

      expect(
        document.getElementById(target)
      ).toBeInTheDocument();
    }
  );

  test('renders the categories in the approved order', () => {
    renderMarketplace();

    const navigation = screen.getByRole('navigation', {
      name: 'Wedding service categories'
    });

    const links = within(navigation).getAllByRole('link');

    expect(
      links.map((link) => link.textContent.trim())
    ).toEqual([
      'Photography',
      'Decoration',
      'Catering',
      'Planning',
      'Entertainment'
    ]);
  });

  test('renders all nineteen collection cards', () => {
    renderMarketplace();

    expect(screen.getAllByRole('article'))
      .toHaveLength(19);
  });

  test('renders the marketplace closing content', () => {
    renderMarketplace();

    expect(
      screen.getByRole('heading', {
        name: weddingMarketplaceClosing.title
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        weddingMarketplaceClosing.description
      )
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: weddingMarketplaceClosing.actionLabel
      })
    ).toBeInTheDocument();
  });

  test('starts on the wedding discovery page', () => {
    renderMarketplace();

    expect(getCurrentLocation())
      .toBe('/events/weddings');
  });

  test('does not display inactive selection controls', () => {
    renderMarketplace();

    expect(
      screen.queryByRole('button', {
        name: 'Dismiss marketplace selection'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText(
        /provider listings and booking will be connected/i
      )
    ).not.toBeInTheDocument();
  });
});

describe('WeddingMarketplace collection interactions', () => {
  test.each(allCollections)(
    'navigates to the $title collection',
    (collection) => {
      renderMarketplace();

      selectCollection(collection.title);

      expectMarketplaceDestination(
        collection.serviceId,
        collection.id
      );
    }
  );

  test('switches between collections in different services', () => {
    renderMarketplace();

    selectCollection('Editorial portraits');

    expectCollectionDestination('Editorial portraits');

    selectCollection('Live musicians');

    expectCollectionDestination('Live musicians');
  });

  test('handles repeated collection selection consistently', () => {
    renderMarketplace();

    selectCollection('Concept development');

    const firstDestination = getCurrentLocation();

    selectCollection('Concept development');

    expect(getCurrentLocation())
      .toBe(firstDestination);

    expectCollectionDestination('Concept development');
  });

  test('includes the selected collection in the destination', () => {
    renderMarketplace();

    selectCollection('Personalized details');

    expectCollectionDestination('Personalized details');
  });

  test('updates the destination when another collection is selected', () => {
    renderMarketplace();

    selectCollection('Wedding films');

    const firstDestination = getCurrentLocation();

    expectCollectionDestination('Wedding films');

    selectCollection('Floral design');

    expectCollectionDestination('Floral design');

    expect(getCurrentLocation())
      .not.toBe(firstDestination);
  });

  test('opens the complete catering service', () => {
    renderMarketplace();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Explore catering collections'
      })
    );

    expectMarketplaceDestination('catering');
  });
});

describe('WeddingMarketplace planning interactions', () => {
  test('displays the wedding planning selection', () => {
    renderMarketplace();

    startPlanning();

    expect(screen.getByRole('status'))
      .toHaveTextContent('Your wedding journey');
  });

  test('displays pending event builder integration feedback', () => {
    renderMarketplace();

    startPlanning();

    expect(screen.getByRole('status'))
      .toHaveTextContent(planningNotice);
  });

  test('remains on wedding discovery when starting planning', () => {
    renderMarketplace();

    startPlanning();

    expect(getCurrentLocation())
      .toBe('/events/weddings');
  });

  test('dismisses the wedding planning selection', () => {
    renderMarketplace();

    startPlanning();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Dismiss marketplace selection'
      })
    );

    expect(screen.getByRole('status'))
      .toBeEmptyDOMElement();
  });

  test('allows collection navigation after dismissing planning feedback', () => {
    renderMarketplace();

    startPlanning();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Dismiss marketplace selection'
      })
    );

    selectCollection('Wedding desserts');

    expectCollectionDestination('Wedding desserts');
  });
});