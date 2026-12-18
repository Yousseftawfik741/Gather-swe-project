import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BirthdaySearch from './BirthdaySearch';
import { getLocalDateString } from '../utils/birthdaySearch';

const mockNavigate = jest.fn();

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate
}));

const renderSearch = () =>
  render(
    <MemoryRouter>
      <BirthdaySearch />
    </MemoryRouter>
  );

const selectCategory = (name) => {
  fireEvent.click(
    screen.getByRole('button', { name })
  );
};

const submitSearch = () => {
  fireEvent.click(
    screen.getByRole('button', {
      name: /find my celebration/i
    })
  );
};

const openAdvancedFilters = () => {
  fireEvent.click(
    screen.getByRole('button', {
      name: /^advanced filters$/i
    })
  );
};

const getFirstOption = (field) =>
  Array.from(field.options).find(
    (option) => option.value !== ''
  ).value;

beforeEach(() => {
  mockNavigate.mockClear();

  jest.spyOn(window, 'scrollTo')
    .mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('BirthdaySearch component', () => {
  test('renders all six search categories', () => {
    renderSearch();

    [
      'Venues',
      'Decoration',
      'Photography',
      'Catering',
      'Entertainment',
      'Planning'
    ].forEach((category) => {
      expect(
        screen.getByRole('button', {
          name: category
        })
      ).toBeInTheDocument();
    });
  });

  test('displays venue search fields by default', () => {
    renderSearch();

    expect(
      screen.getByLabelText(/^location$/i)
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(/birthday date/i)
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(/^guests$/i)
    ).toBeInTheDocument();

    expect(
      screen.queryByLabelText(/service type/i)
    ).not.toBeInTheDocument();
  });

  test('opens and closes advanced venue filters', () => {
    renderSearch();

    expect(
      screen.queryByLabelText(/maximum budget/i)
    ).not.toBeInTheDocument();

    openAdvancedFilters();

    expect(
      screen.getByLabelText(/maximum budget/i)
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(/venue type/i)
    ).toBeInTheDocument();

    const hideButton = screen.getByRole('button', {
      name: /hide advanced filters/i
    });

    expect(hideButton).toHaveAttribute(
      'aria-expanded',
      'true'
    );

    fireEvent.click(hideButton);

    expect(
      screen.queryByLabelText(/maximum budget/i)
    ).not.toBeInTheDocument();
  });

  test('switches from guest count to service type', () => {
    renderSearch();

    selectCategory('Photography');

    expect(
      screen.getByLabelText(/service type/i)
    ).toBeInTheDocument();

    expect(
      screen.queryByLabelText(/^guests$/i)
    ).not.toBeInTheDocument();
  });

  test('does not display venue type for photography', () => {
    renderSearch();

    selectCategory('Photography');
    openAdvancedFilters();

    expect(
      screen.getByLabelText(/maximum budget/i)
    ).toBeInTheDocument();

    expect(
      screen.queryByLabelText(/venue type/i)
    ).not.toBeInTheDocument();
  });

  test('preserves the selected date when switching categories', () => {
    renderSearch();

    const date = getLocalDateString();

    fireEvent.change(
      screen.getByLabelText(/birthday date/i),
      {
        target: { value: date }
      }
    );

    selectCategory('Photography');

    expect(
      screen.getByLabelText(/birthday date/i)
    ).toHaveValue(date);
  });

  test('clears venue-specific filters when switching categories', () => {
    renderSearch();

    const guests = screen.getByLabelText(/^guests$/i);

    fireEvent.change(guests, {
      target: {
        value: getFirstOption(guests)
      }
    });

    selectCategory('Photography');
    selectCategory('Venues');

    expect(
      screen.getByLabelText(/^guests$/i)
    ).toHaveValue('');
  });

  test('displays the date availability notice', () => {
    renderSearch();

    fireEvent.change(
      screen.getByLabelText(/birthday date/i),
      {
        target: {
          value: getLocalDateString()
        }
      }
    );

    expect(
      screen.getByText(
        /date availability must be confirmed with the provider/i
      )
    ).toBeInTheDocument();
  });

  test('rejects a past date without navigating', () => {
    renderSearch();

    const dateField = screen.getByLabelText(
      /birthday date/i
    );

    fireEvent.change(dateField, {
      target: {
        value: '2000-01-01'
      }
    });

    submitSearch();

    expect(dateField).toHaveAttribute(
      'aria-invalid',
      'true'
    );

    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test('navigates to venues for an empty search', () => {
    renderSearch();

    submitSearch();

    expect(mockNavigate).toHaveBeenCalledWith(
      '/venues?occasion=birthday'
    );
  });

  test('preserves selected venue filters during navigation', () => {
    renderSearch();

    fireEvent.change(
      screen.getByLabelText(/^location$/i),
      {
        target: { value: 'Cairo' }
      }
    );

    const date = getLocalDateString();

    fireEvent.change(
      screen.getByLabelText(/birthday date/i),
      {
        target: { value: date }
      }
    );

    const guests = screen.getByLabelText(/^guests$/i);
    const guestCount = getFirstOption(guests);

    fireEvent.change(guests, {
      target: { value: guestCount }
    });

    openAdvancedFilters();

    const budgetField = screen.getByLabelText(
      /maximum budget/i
    );

    const budget = getFirstOption(budgetField);

    fireEvent.change(budgetField, {
      target: { value: budget }
    });

    const venueTypeField = screen.getByLabelText(
      /venue type/i
    );

    const venueType = getFirstOption(venueTypeField);

    fireEvent.change(venueTypeField, {
      target: { value: venueType }
    });

    submitSearch();

    expect(mockNavigate).toHaveBeenCalledTimes(1);

    const destination = mockNavigate.mock.calls[0][0];
    const [path, query] = destination.split('?');
    const params = new URLSearchParams(query);

    expect(path).toBe('/venues');
    expect(params.get('occasion')).toBe('birthday');
    expect(params.get('location')).toBe('Cairo');
    expect(params.get('date')).toBe(date);
    expect(params.get('guestCount')).toBe(guestCount);
    expect(params.get('maxPrice')).toBe(budget);
    expect(params.get('venueType')).toBe(venueType);
  });

  test.each([
    ['Photography', 'photography'],
    ['Catering', 'catering'],
    ['Entertainment', 'entertainment']
  ])('navigates to the %s marketplace', (label, category) => {
    renderSearch();

    selectCategory(label);
    submitSearch();

    expect(mockNavigate).toHaveBeenCalledTimes(1);

    const destination = mockNavigate.mock.calls[0][0];
    const [path, query] = destination.split('?');
    const params = new URLSearchParams(query);

    expect(path).toBe(`/services/${category}`);
    expect(params.get('occasion')).toBe('birthday');
    expect(params.get('view')).toBe('providers');
  });

  test('preserves the selected photography collection', () => {
    renderSearch();

    selectCategory('Photography');

    const serviceField = screen.getByLabelText(
      /service type/i
    );

    const serviceType = getFirstOption(serviceField);

    fireEvent.change(serviceField, {
      target: { value: serviceType }
    });

    submitSearch();

    expect(mockNavigate).toHaveBeenCalledTimes(1);

    const destination = mockNavigate.mock.calls[0][0];

    const params = new URLSearchParams(
      destination.split('?')[1]
    );

    expect(params.get('collection')).toBe(serviceType);
    expect(params.get('occasion')).toBe('birthday');
    expect(params.has('guestCount')).toBe(false);
    expect(params.has('venueType')).toBe(false);
  });
});