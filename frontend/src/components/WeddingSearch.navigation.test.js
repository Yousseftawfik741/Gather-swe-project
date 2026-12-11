import {
  render,
  screen,
  fireEvent,
  within
} from '@testing-library/react';

import WeddingSearch from './WeddingSearch';

import {
  scrollToWeddingService
} from '../utils/weddingNavigation';

import {
  getLocalDateString
} from '../utils/weddingSearch';

jest.mock('../utils/weddingNavigation', () => ({
  scrollToWeddingService: jest.fn()
}));

function selectCategory(name) {
  const categories = screen.getByRole('group', {
    name: /wedding service categories/i
  });

  fireEvent.click(
    within(categories).getByRole('button', { name })
  );
}

function submitSearch(category) {
  fireEvent.click(
    screen.getByRole('button', {
      name: `Explore ${category.toLowerCase()}`
    })
  );
}

describe('WeddingSearch navigation integration', () => {
  beforeEach(() => {
    scrollToWeddingService.mockReset();
    scrollToWeddingService.mockReturnValue(true);
  });

  test.each([
    ['Photography', 'photography'],
    ['Decoration', 'decoration'],
    ['Catering', 'catering'],
    ['Planners', 'planning'],
    ['Entertainment', 'entertainment']
  ])(
    'navigates to the %s service section',
    (label, category) => {
      render(<WeddingSearch />);

      selectCategory(label);
      submitSearch(label);

      expect(scrollToWeddingService)
        .toHaveBeenCalledTimes(1);

      expect(scrollToWeddingService)
        .toHaveBeenCalledWith(category);

      expect(screen.getByRole('status'))
        .toHaveTextContent(label);
    }
  );

  test('does not scroll when only selecting a category', () => {
    render(<WeddingSearch />);

    selectCategory('Photography');

    expect(scrollToWeddingService)
      .not.toHaveBeenCalled();
  });

  test('preserves the existing venue search behavior', () => {
    render(<WeddingSearch />);

    submitSearch('Venues');

    expect(scrollToWeddingService)
      .not.toHaveBeenCalled();

    expect(screen.getByRole('status'))
      .toHaveTextContent('Venues');
  });

  test('prevents navigation when the wedding date is invalid', () => {
    render(<WeddingSearch />);

    selectCategory('Entertainment');

    const pastDate = new Date();

    pastDate.setDate(pastDate.getDate() - 1);

    fireEvent.change(
      screen.getByLabelText('Wedding date'),
      {
        target: {
          value: getLocalDateString(pastDate)
        }
      }
    );

    submitSearch('Entertainment');

    expect(scrollToWeddingService)
      .not.toHaveBeenCalled();

    expect(screen.getByRole('alert'))
      .toHaveTextContent(/past/i);

    expect(screen.queryByRole('status'))
      .not.toBeInTheDocument();
  });

  test('preserves search preferences during navigation', () => {
    render(<WeddingSearch />);

    selectCategory('Catering');

    fireEvent.change(
      screen.getByLabelText('Location'),
      {
        target: {
          value: 'New Cairo'
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: /more filters/i
      })
    );

    fireEvent.change(
      screen.getByLabelText('Guest count'),
      {
        target: {
          value: '101-200'
        }
      }
    );

    fireEvent.change(
      screen.getByLabelText('Budget'),
      {
        target: {
          value: '50000-100000'
        }
      }
    );

    submitSearch('Catering');

    expect(scrollToWeddingService)
      .toHaveBeenCalledWith('catering');

    expect(screen.getByLabelText('Location'))
      .toHaveValue('New Cairo');

    expect(screen.getByLabelText('Guest count'))
      .toHaveValue('101-200');

    expect(screen.getByLabelText('Budget'))
      .toHaveValue('50000-100000');

    expect(screen.getByRole('status'))
      .toHaveTextContent('New Cairo');
  });

  test('handles unavailable service sections safely', () => {
    scrollToWeddingService.mockReturnValue(false);

    render(<WeddingSearch />);

    selectCategory('Decoration');

    submitSearch('Decoration');

    expect(scrollToWeddingService)
      .toHaveBeenCalledWith('decoration');

    expect(screen.getByRole('status'))
      .toHaveTextContent('Decoration');
  });

  test('uses the most recently selected service category', () => {
    render(<WeddingSearch />);

    selectCategory('Photography');
    selectCategory('Entertainment');

    submitSearch('Entertainment');

    expect(scrollToWeddingService)
      .toHaveBeenCalledTimes(1);

    expect(scrollToWeddingService)
      .toHaveBeenCalledWith('entertainment');
  });
});