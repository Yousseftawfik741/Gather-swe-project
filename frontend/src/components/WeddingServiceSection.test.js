
import {
  render,
  screen,
  fireEvent,
  within
} from '@testing-library/react';

import WeddingServiceSection from './WeddingServiceSection';

import {
  weddingServices,
  getWeddingServiceById
} from '../data/weddingServices';

const standardServices = weddingServices.filter(
  (service) => service.layout !== 'panoramic'
);

const allCollections = weddingServices.flatMap(
  (service) =>
    service.collections.map((collection) => ({
      service,
      collection
    }))
);

function renderService(service) {
  const onExplore = jest.fn();

  const result = render(
    <WeddingServiceSection
      service={service}
      onExplore={onExplore}
    />
  );

  return {
    ...result,
    onExplore
  };
}

describe('WeddingServiceSection rendering', () => {
  test.each(weddingServices)(
    'renders the complete $id service section',
    (service) => {
      renderService(service);

      expect(
        screen.getByRole('heading', {
          name: service.title,
          level: 3
        })
      ).toBeInTheDocument();

      expect(
        screen.getByText(service.name)
      ).toBeInTheDocument();

      expect(
        screen.getByText(service.description)
      ).toBeInTheDocument();

      expect(
        screen.getByText(service.eyebrow)
      ).toBeInTheDocument();
    }
  );

  test.each(weddingServices)(
    'provides an accessible region for $id',
    (service) => {
      renderService(service);

      const region = screen.getByRole('region', {
        name: service.title
      });

      expect(region).toHaveAttribute(
        'id',
        `wedding-service-${service.id}`
      );

      expect(region).toHaveAttribute(
        'aria-labelledby',
        `wedding-service-${service.id}-heading`
      );
    }
  );

  test.each(weddingServices)(
    'applies the correct theme and layout for $id',
    (service) => {
      renderService(service);

      const region = screen.getByRole('region', {
        name: service.title
      });

      expect(region).toHaveClass(
        'wm-service-section',
        `wm-theme-${service.theme}`,
        `wm-layout-${service.layout}`
      );
    }
  );

  test.each(weddingServices)(
    'uses the approved main photograph for $id',
    (service) => {
      renderService(service);

      const image = screen.getByRole('img', {
        name: service.imageAlt
      });

      expect(image).toHaveAttribute('src', service.image);
      expect(image).toHaveAttribute('loading', 'lazy');
      expect(image).toHaveAttribute('decoding', 'async');
    }
  );

  test.each(weddingServices)(
    'renders the correct collection count for $id',
    (service) => {
      renderService(service);

      expect(screen.getAllByRole('article'))
        .toHaveLength(service.collections.length);
    }
  );

  test.each(weddingServices)(
    'preserves the chapter heading for $id',
    (service) => {
      renderService(service);

      expect(
        screen.getByText(service.chapter, {
          selector: '.wm-chapter-number'
        })
      ).toBeInTheDocument();
    }
  );

  test.each(weddingServices)(
    'does not overlay chapter numbers on $id photographs',
    (service) => {
      renderService(service);

      expect(
        screen.queryByText(service.chapter, {
          selector: '.wm-image-chapter'
        })
      ).not.toBeInTheDocument();
    }
  );

  test.each(weddingServices)(
    'renders the collection heading for $id',
    (service) => {
      renderService(service);

      expect(
        screen.getByRole('heading', {
          name: 'Discover the collections.',
          level: 4
        })
      ).toBeInTheDocument();
    }
  );
});

describe('WeddingServiceSection collection cards', () => {
  test.each(allCollections)(
    'renders collection $collection.title',
    ({ service, collection }) => {
      renderService(service);

      const card = screen.getAllByRole('article').find(
        (article) =>
          within(article).queryByRole('heading', {
            name: collection.title
          })
      );

      expect(card).toBeDefined();

      expect(
        within(card).getByText(collection.description)
      ).toBeInTheDocument();

      expect(
        within(card).getByRole('button', {
          name: `Explore ${collection.title}`
        })
      ).toBeInTheDocument();

      const image = within(card).getByAltText('');

      expect(image).toHaveAttribute(
        'src',
        collection.image
      );

      expect(image).toHaveAttribute('loading', 'lazy');
      expect(image).toHaveAttribute('decoding', 'async');
    }
  );

  test.each(allCollections)(
    'selects collection $collection.title',
    ({ service, collection }) => {
      const { onExplore } = renderService(service);

      fireEvent.click(
        screen.getByRole('button', {
          name: `Explore ${collection.title}`
        })
      );

      expect(onExplore).toHaveBeenCalledTimes(1);

      expect(onExplore).toHaveBeenCalledWith(
        service.id,
        collection.id
      );
    }
  );
});

describe('WeddingServiceSection navigation', () => {
  test.each(standardServices)(
    'links $id to its own collections',
    (service) => {
      const { onExplore } = renderService(service);

      const link = screen.getByRole('link', {
        name: service.actionLabel
      });

      expect(link).toHaveAttribute(
        'href',
        `#wedding-service-${service.id}-collections`
      );

      expect(
        document.getElementById(
          `wedding-service-${service.id}-collections`
        )
      ).toBeInTheDocument();

      expect(onExplore).not.toHaveBeenCalled();
    }
  );

  test('renders a button for the panoramic catering section', () => {
    const catering = getWeddingServiceById('catering');

    renderService(catering);

    expect(
      screen.getByRole('button', {
        name: catering.actionLabel
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('link', {
        name: catering.actionLabel
      })
    ).not.toBeInTheDocument();
  });

  test('selects the catering service without a collection', () => {
    const catering = getWeddingServiceById('catering');

    const { onExplore } = renderService(catering);

    fireEvent.click(
      screen.getByRole('button', {
        name: catering.actionLabel
      })
    );

    expect(onExplore).toHaveBeenCalledTimes(1);
    expect(onExplore).toHaveBeenCalledWith('catering');
  });

  test('does not trigger selection during initial rendering', () => {
    const { onExplore } = renderService(
      getWeddingServiceById('planning')
    );

    expect(onExplore).not.toHaveBeenCalled();
  });
});
