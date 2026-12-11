
import {
  render,
  screen,
  fireEvent,
  within
} from '@testing-library/react';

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

const marketplaceNotice =
  'Collection selected. Provider listings and booking will be connected when marketplace integration is ready.';

const planningNotice =
  'The event planning experience will be connected when the event builder integration is ready.';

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

describe('WeddingMarketplace rendering', () => {
  test('renders the marketplace introduction heading', () => {
    render(<WeddingMarketplace />);

    expect(
      screen.getByRole('heading', {
        name: weddingMarketplaceIntroduction.title,
        level: 2
      })
    ).toBeInTheDocument();
  });

  test('provides an accessible marketplace region', () => {
    render(<WeddingMarketplace />);

    expect(
      screen.getByRole('region', {
        name: weddingMarketplaceIntroduction.title
      })
    ).toHaveAttribute('id', 'wedding-marketplace');
  });

  test('renders the introduction description', () => {
    render(<WeddingMarketplace />);

    expect(
      screen.getByText(
        weddingMarketplaceIntroduction.description
      )
    ).toBeInTheDocument();
  });

  test('renders all four introduction photographs', () => {
    render(<WeddingMarketplace />);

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
    render(<WeddingMarketplace />);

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
      render(<WeddingMarketplace />);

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
      render(<WeddingMarketplace />);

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
    render(<WeddingMarketplace />);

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
    render(<WeddingMarketplace />);

    expect(screen.getAllByRole('article'))
      .toHaveLength(19);
  });

  test('renders the marketplace closing content', () => {
    render(<WeddingMarketplace />);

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

  test('starts without an active marketplace selection', () => {
    render(<WeddingMarketplace />);

    expect(screen.getByRole('status'))
      .toBeEmptyDOMElement();

    expect(
      screen.queryByRole('button', {
        name: 'Dismiss marketplace selection'
      })
    ).not.toBeInTheDocument();
  });

  test('provides polite live selection feedback', () => {
    render(<WeddingMarketplace />);

    expect(screen.getByRole('status'))
      .toHaveAttribute('aria-live', 'polite');
  });
});

describe('WeddingMarketplace collection interactions', () => {
  test.each(allCollections)(
    'selects the $title collection',
    (collection) => {
      render(<WeddingMarketplace />);

      selectCollection(collection.title);

      const status = screen.getByRole('status');

      expect(
        within(status).getByText(collection.title)
      ).toBeInTheDocument();

      expect(status).toHaveTextContent(
        marketplaceNotice
      );
    }
  );

  test('switches between collections in different services', () => {
    render(<WeddingMarketplace />);

    selectCollection('Editorial portraits');

    expect(screen.getByRole('status'))
      .toHaveTextContent('Editorial portraits');

    selectCollection('Live musicians');

    expect(screen.getByRole('status'))
      .toHaveTextContent('Live musicians');

    expect(screen.getByRole('status'))
      .not.toHaveTextContent('Editorial portraits');
  });

  test('handles repeated collection selection consistently', () => {
    render(<WeddingMarketplace />);

    selectCollection('Concept development');
    selectCollection('Concept development');

    expect(screen.getAllByRole('status'))
      .toHaveLength(1);

    expect(screen.getByRole('status'))
      .toHaveTextContent('Concept development');

    expect(
      screen.getAllByRole('button', {
        name: 'Dismiss marketplace selection'
      })
    ).toHaveLength(1);
  });

  test('dismisses an active collection selection', () => {
    render(<WeddingMarketplace />);

    selectCollection('Personalized details');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Dismiss marketplace selection'
      })
    );

    expect(screen.getByRole('status'))
      .toBeEmptyDOMElement();

    expect(
      screen.queryByRole('button', {
        name: 'Dismiss marketplace selection'
      })
    ).not.toBeInTheDocument();
  });

  test('allows another selection after dismissal', () => {
    render(<WeddingMarketplace />);

    selectCollection('Wedding films');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Dismiss marketplace selection'
      })
    );

    selectCollection('Floral design');

    expect(screen.getByRole('status'))
      .toHaveTextContent('Floral design');
  });

  test('selects the complete catering service', () => {
    render(<WeddingMarketplace />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Explore catering collections'
      })
    );

    expect(
      within(screen.getByRole('status')).getByText(
        'Catering'
      )
    ).toBeInTheDocument();

    expect(screen.getByRole('status'))
      .toHaveTextContent(marketplaceNotice);
  });
});

describe('WeddingMarketplace planning interactions', () => {
  test('starts the wedding planning selection', () => {
    render(<WeddingMarketplace />);

    startPlanning();

    expect(screen.getByRole('status'))
      .toHaveTextContent('Your wedding journey');
  });

  test('discloses pending event builder integration', () => {
    render(<WeddingMarketplace />);

    startPlanning();

    expect(screen.getByRole('status'))
      .toHaveTextContent(planningNotice);
  });

  test('replaces collection feedback with planning feedback', () => {
    render(<WeddingMarketplace />);

    selectCollection('Live musicians');

    startPlanning();

    expect(screen.getByRole('status'))
      .toHaveTextContent('Your wedding journey');

    expect(screen.getByRole('status'))
      .not.toHaveTextContent('Live musicians');
  });

  test('replaces planning feedback with collection feedback', () => {
    render(<WeddingMarketplace />);

    startPlanning();

    selectCollection('Wedding desserts');

    expect(screen.getByRole('status'))
      .toHaveTextContent('Wedding desserts');

    expect(screen.getByRole('status'))
      .not.toHaveTextContent(planningNotice);
  });

  test('dismisses the wedding planning selection', () => {
    render(<WeddingMarketplace />);

    startPlanning();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Dismiss marketplace selection'
      })
    );

    expect(screen.getByRole('status'))
      .toBeEmptyDOMElement();
  });
});
