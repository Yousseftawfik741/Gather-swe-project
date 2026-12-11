import {
  render,
  screen,
  fireEvent,
  within
} from '@testing-library/react';

import PopularWeddingSettings from './PopularWeddingSettings';

const collections = [
  {
    title: 'Garden weddings',
    image: '61146aaa40fdfdece482bfc69251fc84.jpg'
  },
  {
    title: 'Grand ballrooms',
    image: 'd3942f8b92370b767e5723b7ea35705f.jpg'
  },
  {
    title: 'Outdoor terraces',
    image: 'f5d8c313e864903914ed3867654e1f2e (2).jpg'
  }
];

function getCollectionButton(title) {
  return screen.getByRole('button', {
    name: `Explore ${title.toLowerCase()}`
  });
}

describe('PopularWeddingSettings rendering', () => {
  test('renders the section heading', () => {
    render(<PopularWeddingSettings />);

    expect(
      screen.getByRole('heading', {
        name: /popular wedding settings/i
      })
    ).toBeInTheDocument();
  });

  test('renders exactly three collection cards', () => {
    render(<PopularWeddingSettings />);

    expect(
      screen.getAllByRole('article')
    ).toHaveLength(3);
  });

  test.each(collections)(
    'renders the $title collection',
    ({ title }) => {
      render(<PopularWeddingSettings />);

      expect(
        screen.getByRole('heading', {
          name: title
        })
      ).toBeInTheDocument();

      expect(
        getCollectionButton(title)
      ).toBeInTheDocument();
    }
  );

  test.each(collections)(
    'uses the correct image for $title',
    ({ title, image }) => {
      render(<PopularWeddingSettings />);

      const photograph = screen.getByRole('img', {
        name: title
      });

      expect(photograph).toHaveAttribute(
        'src',
        expect.stringContaining(
          `/images/wedding-venues/${image}`
        )
      );

      expect(photograph).toHaveAttribute(
        'loading',
        'lazy'
      );

      expect(photograph).toHaveAttribute(
        'decoding',
        'async'
      );
    }
  );

  test('renders one collection button per card', () => {
    render(<PopularWeddingSettings />);

    const cards = screen.getAllByRole('article');

    cards.forEach((card) => {
      expect(
        within(card).getAllByRole('button')
      ).toHaveLength(1);
    });
  });

  test('does not select any collection initially', () => {
    render(<PopularWeddingSettings />);

    collections.forEach(({ title }) => {
      expect(
        getCollectionButton(title)
      ).toHaveAttribute('aria-pressed', 'false');
    });

    expect(
      screen.queryByRole('status')
    ).not.toBeInTheDocument();
  });
});

describe('PopularWeddingSettings interactions', () => {
  test.each(collections)(
    'selects the $title collection',
    ({ title }) => {
      render(<PopularWeddingSettings />);

      fireEvent.click(getCollectionButton(title));

      expect(
        getCollectionButton(title)
      ).toHaveAttribute('aria-pressed', 'true');

      expect(
        screen.getByRole('status')
      ).toHaveTextContent(`${title} selected.`);
    }
  );

  test('updates feedback when switching collections', () => {
    render(<PopularWeddingSettings />);

    fireEvent.click(
      getCollectionButton('Garden weddings')
    );

    expect(
      screen.getByRole('status')
    ).toHaveTextContent('Garden weddings selected.');

    fireEvent.click(
      getCollectionButton('Grand ballrooms')
    );

    expect(
      screen.getByRole('status')
    ).toHaveTextContent('Grand ballrooms selected.');

    expect(
      screen.getByRole('status')
    ).not.toHaveTextContent('Garden weddings selected.');
  });

  test('keeps only one collection selected', () => {
    render(<PopularWeddingSettings />);

    fireEvent.click(
      getCollectionButton('Garden weddings')
    );

    fireEvent.click(
      getCollectionButton('Outdoor terraces')
    );

    expect(
      getCollectionButton('Garden weddings')
    ).toHaveAttribute('aria-pressed', 'false');

    expect(
      getCollectionButton('Grand ballrooms')
    ).toHaveAttribute('aria-pressed', 'false');

    expect(
      getCollectionButton('Outdoor terraces')
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('handles repeated selection consistently', () => {
    render(<PopularWeddingSettings />);

    const button = getCollectionButton('Garden weddings');

    fireEvent.click(button);
    fireEvent.click(button);

    expect(button).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    expect(
      screen.getAllByRole('status')
    ).toHaveLength(1);

    expect(
      screen.getByRole('status')
    ).toHaveTextContent('Garden weddings selected.');
  });

  test('discloses pending marketplace integration', () => {
    render(<PopularWeddingSettings />);

    fireEvent.click(
      getCollectionButton('Garden weddings')
    );

    expect(
      screen.getByRole('status')
    ).toHaveTextContent(
      'This collection will be connected to the shared venue marketplace when integration is ready.'
    );
  });
});