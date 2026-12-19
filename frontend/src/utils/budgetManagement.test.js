import {
  EXPENSE_CATEGORIES,
  parseMoney,
  formatMoneyInput,
  formatBudgetMoney,
  validateExpense,
  createExpenseId,
  getBudgetSummary,
  filterBudgetExpenses,
  updateBudgetExpense,
  removeBudgetExpense
} from './budgetManagement';

const expenses = [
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
    amount: '5000.50'
  },
  {
    id: 'expense-3',
    category: 'Venue',
    description: 'Additional venue equipment',
    amount: '2500.25'
  }
];

const validExpense = {
  category: 'Catering',
  description: 'Dinner reservation',
  amount: '3500'
};

describe('Budget money calculations', () => {
  test.each([
    ['0', 0],
    ['1', 100],
    ['1.5', 150],
    ['1.25', 125],
    ['1000.99', 100099],
    [' 10.50 ', 1050],
    [25.75, 2575],
    ['999999999.99', 99999999999]
  ])('converts %s into cents', (value, expected) => {
    expect(parseMoney(value)).toBe(expected);
  });

  test.each([
    '',
    '-1',
    'abc',
    '1.234',
    '1e5',
    'Infinity',
    '1000000000',
    null,
    undefined,
    true,
    {}
  ])('rejects invalid amount %s', (value) => {
    expect(parseMoney(value)).toBeNull();
  });

  test('formats stored monetary amounts', () => {
    expect(formatMoneyInput(1250)).toBe('12.50');
  });

  test('formats Egyptian pound amounts', () => {
    expect(formatBudgetMoney(125050))
      .toBe('EGP 1,250.50');
  });

  test('formats negative remaining amounts', () => {
    expect(formatBudgetMoney(-125050))
      .toBe('EGP -1,250.50');
  });
});

describe('Expense validation', () => {
  test('provides eight supported categories', () => {
    expect(EXPENSE_CATEGORIES).toHaveLength(8);
  });

  test('accepts a valid expense', () => {
    expect(validateExpense({
      category: 'Venue',
      description: ' Venue reservation ',
      amount: '2500.5'
    })).toEqual({
      valid: true,
      errors: {},
      expense: {
        category: 'Venue',
        description: 'Venue reservation',
        amount: '2500.50'
      }
    });
  });

  test('rejects an unsupported category', () => {
    expect(validateExpense({
      category: 'Unknown',
      description: 'Expense',
      amount: '100'
    }).errors.category).toBeDefined();
  });

  test('rejects an empty description', () => {
    expect(validateExpense({
      category: 'Venue',
      description: ' ',
      amount: '100'
    }).errors.description).toBeDefined();
  });

  test('rejects excessive description length', () => {
    expect(validateExpense({
      category: 'Venue',
      description: 'a'.repeat(151),
      amount: '100'
    }).errors.description).toBeDefined();
  });

  test.each(['0', '-1', '', 'invalid'])(
    'rejects invalid expense amount %s',
    (amount) => {
      expect(validateExpense({
        category: 'Venue',
        description: 'Expense',
        amount
      }).errors.amount).toBeDefined();
    }
  );
});

describe('Budget summary', () => {
  test('calculates planned, spent and remaining amounts', () => {
    const summary = getBudgetSummary('30000', expenses);

    expect(summary.budgetCents).toBe(3000000);
    expect(summary.totalCents).toBe(2250075);
    expect(summary.remainingCents).toBe(749925);
    expect(summary.expenseCount).toBe(3);
  });

  test('calculates budget utilization', () => {
    const summary = getBudgetSummary('30000', expenses);

    expect(summary.utilization).toBeCloseTo(75.0025);
  });

  test('identifies overspending', () => {
    const summary = getBudgetSummary('10000', expenses);

    expect(summary.overBudget).toBe(true);
    expect(summary.remainingCents).toBeLessThan(0);
  });

  test('does not mark an exact budget as overspending', () => {
    expect(
      getBudgetSummary('22500.75', expenses).overBudget
    ).toBe(false);
  });

  test('handles an unset budget', () => {
    const summary = getBudgetSummary('', expenses);

    expect(summary.hasBudget).toBe(false);
    expect(summary.utilization).toBe(0);
    expect(summary.invalidBudget).toBe(false);
  });

  test('identifies an invalid stored budget', () => {
    expect(
      getBudgetSummary('invalid', expenses).invalidBudget
    ).toBe(true);
  });

  test('handles an empty expense list', () => {
    const summary = getBudgetSummary('5000', []);

    expect(summary.totalCents).toBe(0);
    expect(summary.remainingCents).toBe(500000);
    expect(summary.expenseCount).toBe(0);
    expect(summary.utilization).toBe(0);
    expect(summary.overBudget).toBe(false);
  });

  test('groups expenses by category', () => {
    const { breakdown } = getBudgetSummary('30000', expenses);

    expect(breakdown).toHaveLength(2);

    expect(breakdown[0]).toEqual(
      expect.objectContaining({
        category: 'Venue',
        amountCents: 1750025
      })
    );

    expect(breakdown[1]).toEqual(
      expect.objectContaining({
        category: 'Photography',
        amountCents: 500050
      })
    );
  });

  test('calculates breakdown percentages', () => {
    const { breakdown } = getBudgetSummary('30000', expenses);

    const totalPercentage = breakdown.reduce(
      (total, category) => total + category.percentage,
      0
    );

    expect(totalPercentage).toBeCloseTo(100);
  });

  test('excludes invalid stored amounts', () => {
    const summary = getBudgetSummary('30000', [
      ...expenses,
      { id: 'invalid-1', amount: 'invalid' },
      { id: 'invalid-2', amount: '0' },
      { id: 'invalid-3', amount: '-500' }
    ]);

    expect(summary.invalidExpenseCount).toBe(3);
    expect(summary.totalCents).toBe(2250075);
  });

  test('groups expenses without a category under Other', () => {
    const { breakdown } = getBudgetSummary('1000', [
      { id: 'expense-4', amount: '100' }
    ]);

    expect(breakdown[0].category).toBe('Other');
  });
});

describe('Expense identifiers', () => {
  test('creates a non-empty expense identifier', () => {
    expect(createExpenseId(expenses)).toMatch(
      /^expense-\d+-\d+$/
    );
  });

  test('avoids existing identifiers', () => {
    const id = createExpenseId([]);

    const secondId = createExpenseId([
      { id }
    ]);

    expect(secondId).not.toBe(id);
  });
});

describe('Expense filtering', () => {
  test('returns all expenses by default', () => {
    expect(filterBudgetExpenses(expenses)).toEqual(expenses);
  });

  test('filters by description', () => {
    const result = filterBudgetExpenses(
      expenses,
      'reservation'
    );

    expect(result.map((expense) => expense.id))
      .toEqual(['expense-1']);
  });

  test('supports case-insensitive search', () => {
    expect(
      filterBudgetExpenses(expenses, 'PHOTOGRAPHY')
    ).toEqual([expenses[1]]);
  });

  test('filters expenses by category', () => {
    expect(
      filterBudgetExpenses(expenses, '', 'Venue')
    ).toEqual([expenses[0], expenses[2]]);
  });

  test('combines search and category filters', () => {
    expect(
      filterBudgetExpenses(expenses, 'equipment', 'Venue')
    ).toEqual([expenses[2]]);
  });

  test('returns no expenses for unmatched search', () => {
    expect(
      filterBudgetExpenses(expenses, 'Unmatched')
    ).toEqual([]);
  });
});

describe('Expense management', () => {
  test('adds a valid expense', () => {
    const result = updateBudgetExpense(
      expenses,
      '',
      validExpense
    );

    expect(result.valid).toBe(true);
    expect(result.expenses).toHaveLength(4);

    expect(result.expenses[3]).toEqual(
      expect.objectContaining({
        category: 'Catering',
        description: 'Dinner reservation',
        amount: '3500.00'
      })
    );

    expect(expenses).toHaveLength(3);
  });

  test('updates an existing expense', () => {
    const result = updateBudgetExpense(
      expenses,
      'expense-1',
      validExpense
    );

    expect(result.valid).toBe(true);
    expect(result.expenses).toHaveLength(3);

    expect(result.expenses[0]).toEqual({
      id: 'expense-1',
      category: 'Catering',
      description: 'Dinner reservation',
      amount: '3500.00'
    });

    expect(expenses[0].category).toBe('Venue');
  });

  test('preserves unrelated expenses during updates', () => {
    const result = updateBudgetExpense(
      expenses,
      'expense-1',
      validExpense
    );

    expect(result.expenses[1]).toEqual(expenses[1]);
    expect(result.expenses[2]).toEqual(expenses[2]);
  });

  test('rejects invalid expense updates', () => {
    const result = updateBudgetExpense(
      expenses,
      'expense-1',
      {
        ...validExpense,
        amount: '-100'
      }
    );

    expect(result.valid).toBe(false);
    expect(result.errors.amount).toBeDefined();
    expect(result.expenses).toEqual(expenses);
  });

  test('rejects updating a missing expense', () => {
    const result = updateBudgetExpense(
      expenses,
      'missing-expense',
      validExpense
    );

    expect(result.valid).toBe(false);
    expect(result.errors.general).toBeDefined();
    expect(result.expenses).toEqual(expenses);
  });

  test('removes the selected expense', () => {
    const result = removeBudgetExpense(
      expenses,
      'expense-2'
    );

    expect(result).toEqual([
      expenses[0],
      expenses[2]
    ]);

    expect(expenses).toHaveLength(3);
  });

  test('preserves expenses when the identifier is missing', () => {
    expect(
      removeBudgetExpense(expenses, 'missing-expense')
    ).toEqual(expenses);
  });
});