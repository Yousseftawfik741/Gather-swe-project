import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BirthdaySearch from './BirthdaySearch';
import { getLocalDateString } from '../utils/birthdaySearch';

import { getVenues } from '../services/venueService';
import { getMarketplaceServices } from '../services/serviceMarketplaceApi';
import { publishedVenue, publishedProvider } from '../utils/discoveryTestFixtures';

jest.mock('../services/venueService');
jest.mock('../services/serviceMarketplaceApi');

const mockNavigate = jest.fn();

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate
}));

const renderSearch = async () => {
  render(
    <MemoryRouter>
      <BirthdaySearch />
    </MemoryRouter>
  );
  await waitFor(() => expect(screen.getByLabelText(/^guests$/i).querySelector('option[value="300"]')).not.toBeNull());
};

const selectCategory = async (name) => {
  fireEvent.click(
    screen.getByRole('button', { name })
  );
  await waitFor(() => {
    const field = name === 'Venues' ? screen.getByLabelText(/^guests$/i) : screen.getByLabelText(/^location$/i);
    expect(field.querySelector(name === 'Venues' ? 'option[value="300"]' : 'option[value="Cairo"]')).not.toBeNull();
  });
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
  getVenues.mockResolvedValue({ venues: [publishedVenue] });
  getMarketplaceServices.mockResolvedValue([publishedProvider]);

  jest.spyOn(window, 'scrollTo')
    .mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('BirthdaySearch component', () => {
  test('renders all six search categories', async () => {
    await renderSearch();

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

  test('displays venue search fields by default', async () => {
    await renderSearch();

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

  test('opens and closes advanced venue filters', async () => {
    await renderSearch();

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

  test('switches from guest count to service type', async () => {
    await renderSearch();

    await selectCategory('Photography');

    expect(
      screen.getByLabelText(/service type/i)
    ).toBeInTheDocument();

    expect(
      screen.queryByLabelText(/^guests$/i)
    ).not.toBeInTheDocument();
  });

  test('does not display venue type for photography', async () => {
    await renderSearch();

    await selectCategory('Photography');
    openAdvancedFilters();

    expect(
      screen.getByLabelText(/maximum budget/i)
    ).toBeInTheDocument();

    expect(
      screen.queryByLabelText(/venue type/i)
    ).not.toBeInTheDocument();
  });

  test('preserves the selected date when switching categories', async () => {
    await renderSearch();

    const date = getLocalDateString();

    fireEvent.change(
      screen.getByLabelText(/birthday date/i),
      {
        target: { value: date }
      }
    );

    await selectCategory('Photography');

    expect(
      screen.getByLabelText(/birthday date/i)
    ).toHaveValue(date);
  });

  test('clears venue-specific filters when switching categories', async () => {
    await renderSearch();

    const guests = screen.getByLabelText(/^guests$/i);

    fireEvent.change(guests, {
      target: {
        value: getFirstOption(guests)
      }
    });

    await selectCategory('Photography');
    await selectCategory('Venues');

    expect(
      screen.getByLabelText(/^guests$/i)
    ).toHaveValue('');
  });

  test('displays the date availability notice', async () => {
    await renderSearch();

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

  test('rejects a past date without navigating', async () => {
    await renderSearch();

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

  test('navigates to venues for an empty search', async () => {
    await renderSearch();

    submitSearch();

    expect(mockNavigate).toHaveBeenCalledWith(
      '/venues?occasion=birthday'
    );
  });

  test('preserves selected venue filters during navigation', async () => {
    await renderSearch();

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
    expect(getVenues).toHaveBeenCalledWith(expect.objectContaining({ supportedEventType: 'BIRTHDAY' }));
  });

  test.each([
    ['Photography', 'photography'],
    ['Catering', 'catering'],
    ['Entertainment', 'entertainment']
  ])('navigates to the %s marketplace', async (label, category) => {
    await renderSearch();

    await selectCategory(label);
    submitSearch();

    expect(mockNavigate).toHaveBeenCalledTimes(1);

    const destination = mockNavigate.mock.calls[0][0];
    const [path, query] = destination.split('?');
    const params = new URLSearchParams(query);

    expect(path).toBe(`/services/${category}`);
    expect(params.get('occasion')).toBe('birthday');
    expect(params.get('view')).toBe('providers');
  });

  test('preserves live photography location and price without a demo collection', async () => {
    await renderSearch();
    await selectCategory('Photography');

    const serviceField = screen.getByLabelText(/service type/i);
    expect(Array.from(serviceField.options).filter(option => option.value)).toHaveLength(0);

    fireEvent.change(screen.getByLabelText(/^location$/i), { target: { value: publishedProvider.location } });
    openAdvancedFilters();
    fireEvent.change(screen.getByLabelText(/maximum budget/i), { target: { value: '5500' } });
    submitSearch();

    expect(mockNavigate).toHaveBeenCalledTimes(1);
    const params = new URLSearchParams(mockNavigate.mock.calls[0][0].split('?')[1]);
    expect(params.has('collection')).toBe(false);
    expect(params.get('location')).toBe('Cairo');
    expect(params.get('maxPrice')).toBe('5500');
    expect(getMarketplaceServices).toHaveBeenCalledWith({ occasion: 'birthday', categoryId: 'photography' });
    expect(params.get('occasion')).toBe('birthday');
    expect(params.has('guestCount')).toBe(false);
    expect(params.has('venueType')).toBe(false);
  });
});
