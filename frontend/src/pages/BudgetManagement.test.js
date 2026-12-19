import {
  render,
  screen,
  fireEvent,
  within
} from '@testing-library/react';

import {
  MemoryRouter,
  Route,
  Routes
} from 'react-router-dom';

import BudgetManagement from './BudgetManagement';

import {
  getEventById,
  saveEventRecord
} from '../utils/eventCollectionStorage';

jest.mock('../components/Navbar', () => () => null);
jest.mock('../components/Footer', () => () => null);

jest.mock('../utils/eventCollectionStorage', () => ({
  getEventById: jest.fn(),
  saveEventRecord: jest.fn()
}));

const createRecord = () => ({
  id: 'event-1',
  status: 'DRAFT',
  event: {
    title: 'Wedding Celebration',
    plannedBudget: '30000.00'
  },
  expenses: [
    {
      id: 'expense-1',
      category: 'Venue',
      description: 'Venue reservation',
      amount: '15000.00'
    },
    {
      id: 'expense-2',
      category: 'Photography',
      description: 'Wedding photography',
      amount: '5000.00'
    }
  ],
  guests: [
    { id: 'guest-1', name: 'Demo Guest' }
  ],
  venue: {
    venueId: 'venue-1'
  },
  selectedServices: []
});

let currentRecord;

beforeEach(() => {
  jest.clearAllMocks();

  currentRecord = createRecord();

  getEventById.mockImplementation(() => ({
    success: true,
    found: true,
    event: currentRecord
  }));

  saveEventRecord.mockImplementation((record) => {
    currentRecord = record;

    return {
      success: true,
      event: record
    };
  });
});

function renderDashboard() {
  return render(
    <MemoryRouter
      initialEntries={['/my-events/event-1/budget']}
    >
      <Routes>
        <Route
          path="/my-events/:eventId/budget"
          element={<BudgetManagement />}
        />
      </Routes>
    </MemoryRouter>
  );
}

function changeField(label, value) {
  fireEvent.change(screen.getByLabelText(label), {
    target: { value }
  });
}

function fillExpense({
  category = 'Catering',
  description = 'Dinner reservation',
  amount = '2500'
} = {}) {
  changeField('Expense category', category);
  changeField('Expense description', description);
  changeField('Amount (EGP)', amount);
}

function getExpenseList() {
  return screen.getByRole('region', {
    name: 'Recorded expenses'
  });
}

describe('Budget Management dashboard', () => {
  test('renders the selected event', () => {
    renderDashboard();

    expect(
      screen.getByRole('heading', {
        name: 'Budget & Expenses'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText('Wedding Celebration')
    ).toBeInTheDocument();
  });

  test('displays budget and expense statistics', () => {
    renderDashboard();

    const overview = within(
      screen.getByRole('region', {
        name: 'Budget overview'
      })
    );

    expect(
      overview.getByText('EGP 30,000.00')
    ).toBeInTheDocument();

    expect(
      overview.getByText('EGP 20,000.00')
    ).toBeInTheDocument();

    expect(
      overview.getByText('EGP 10,000.00')
    ).toBeInTheDocument();
  });

  test('displays spending categories', () => {
    renderDashboard();

    const breakdown = within(
      screen.getByRole('region', {
        name: 'Spending by category'
      })
    );

    expect(
      breakdown.getByText('Venue')
    ).toBeInTheDocument();

    expect(
      breakdown.getByText('Photography')
    ).toBeInTheDocument();
  });

  test('updates the planned budget', () => {
    renderDashboard();

    changeField('Planned budget (EGP)', '40000');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Save budget'
      })
    );

    expect(currentRecord.event.plannedBudget)
      .toBe('40000.00');

    expect(
      screen.getByText('Planned budget updated.')
    ).toBeInTheDocument();
  });

  test('rejects an invalid planned budget', () => {
    renderDashboard();

    changeField('Planned budget (EGP)', '-100');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Save budget'
      })
    );

    expect(
      screen.getByText('Enter a valid planned budget.')
    ).toBeInTheDocument();

    expect(saveEventRecord).not.toHaveBeenCalled();
  });

  test('clears the planned budget', () => {
    renderDashboard();

    changeField('Planned budget (EGP)', '');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Save budget'
      })
    );

    expect(currentRecord.event.plannedBudget).toBe('');
  });

  test('shows an overspending warning', () => {
    currentRecord.event.plannedBudget = '10000';

    renderDashboard();

    expect(
      screen.getByText(/Over budget by EGP 10,000.00/i)
    ).toBeInTheDocument();
  });

  test('adds a new expense', () => {
    renderDashboard();

    fillExpense();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Add expense'
      })
    );

    expect(currentRecord.expenses).toHaveLength(3);

    expect(
      within(getExpenseList()).getByText('Dinner reservation')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Expense added.')
    ).toBeInTheDocument();
  });

  test('rejects invalid expense information', () => {
    renderDashboard();

    fillExpense({ amount: '-50' });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Add expense'
      })
    );

    expect(
      screen.getByText('Enter a valid amount greater than zero.')
    ).toBeInTheDocument();

    expect(saveEventRecord).not.toHaveBeenCalled();
  });

  test('edits an existing expense', () => {
    renderDashboard();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Edit Venue reservation'
      })
    );

    changeField('Amount (EGP)', '12000');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Save expense'
      })
    );

    expect(currentRecord.expenses[0].amount)
      .toBe('12000.00');

    expect(currentRecord.expenses).toHaveLength(2);

    expect(
      screen.getByText('Expense updated.')
    ).toBeInTheDocument();
  });

  test('cancels expense editing', () => {
    renderDashboard();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Edit Venue reservation'
      })
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cancel editing'
      })
    );

    expect(
      screen.getByLabelText('Expense description')
    ).toHaveValue('');

    expect(saveEventRecord).not.toHaveBeenCalled();
  });

  test('removes an expense after confirmation', () => {
    renderDashboard();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remove Venue reservation'
      })
    );

    expect(currentRecord.expenses).toHaveLength(2);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Confirm removal'
      })
    );

    expect(currentRecord.expenses).toHaveLength(1);

    expect(
      within(getExpenseList()).queryByText('Venue reservation')
    ).not.toBeInTheDocument();
  });

  test('cancels expense removal', () => {
    renderDashboard();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remove Venue reservation'
      })
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cancel'
      })
    );

    expect(currentRecord.expenses).toHaveLength(2);
    expect(saveEventRecord).not.toHaveBeenCalled();
  });

  test('filters expenses by search text', () => {
    renderDashboard();

    changeField('Search expenses', 'photography');

    const list = within(getExpenseList());

    expect(
      list.getByText('Wedding photography')
    ).toBeInTheDocument();

    expect(
      list.queryByText('Venue reservation')
    ).not.toBeInTheDocument();
  });

  test('filters expenses by category', () => {
    renderDashboard();

    changeField('Filter by category', 'Venue');

    const list = within(getExpenseList());

    expect(
      list.getByText('Venue reservation')
    ).toBeInTheDocument();

    expect(
      list.queryByText('Wedding photography')
    ).not.toBeInTheDocument();
  });

  test('shows an empty search result', () => {
    renderDashboard();

    changeField('Search expenses', 'Unmatched expense');

    expect(
      screen.getByText('No matching expenses.')
    ).toBeInTheDocument();
  });

  test('preserves updated guest and venue information', () => {
    renderDashboard();

    currentRecord = {
      ...currentRecord,
      guests: [
        ...currentRecord.guests,
        { id: 'guest-2', name: 'Another Guest' }
      ]
    };

    changeField('Planned budget (EGP)', '35000');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Save budget'
      })
    );

    expect(currentRecord.guests).toHaveLength(2);

    expect(currentRecord.venue.venueId)
      .toBe('venue-1');
  });

  test('handles a storage failure', () => {
    renderDashboard();

    saveEventRecord.mockReturnValueOnce({
      success: false,
      error: 'Unable to save your event.'
    });

    changeField('Planned budget (EGP)', '35000');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Save budget'
      })
    );

    expect(
      screen.getByText('Unable to save your event.')
    ).toBeInTheDocument();

    expect(currentRecord.event.plannedBudget)
      .toBe('30000.00');
  });

  test('handles a missing event', () => {
    getEventById.mockReturnValue({
      success: true,
      found: false,
      event: null
    });

    renderDashboard();

    expect(
      screen.getByRole('heading', {
        name: 'Budget unavailable'
      })
    ).toBeInTheDocument();
  });

  test('provides navigation back to My Events', () => {
    renderDashboard();

    expect(
      screen.getByRole('link', {
        name: 'Back to My Events'
      })
    ).toHaveAttribute('href', '/my-events');
  });

  test('preserves the event ID in Event Builder navigation', () => {
    renderDashboard();

    expect(
      screen.getByRole('link', {
        name: 'Open Event Builder'
      })
    ).toHaveAttribute(
      'href',
      '/event-builder?eventId=event-1'
    );
  });
});