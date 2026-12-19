export const EXPENSE_CATEGORIES = Object.freeze([
  'Venue',
  'Photography',
  'Videography',
  'Catering',
  'Decoration',
  'Entertainment',
  'Transportation',
  'Other'
]);

export function parseMoney(value) {
  if (
    typeof value !== 'string' &&
    typeof value !== 'number'
  ) {
    return null;
  }

  const normalized = String(value).trim();

  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const [whole, fraction = ''] = normalized.split('.');

  return (
    Number(whole) * 100 +
    Number(fraction.padEnd(2, '0'))
  );
}

export function formatMoneyInput(cents) {
  return (cents / 100).toFixed(2);
}

export function formatBudgetMoney(cents) {
  const amount = (cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  return `EGP ${amount}`;
}

export function validateExpense(values = {}) {
  const category = String(values.category ?? '').trim();
  const description = String(values.description ?? '').trim();
  const amount = parseMoney(values.amount);

  const errors = {};

  if (!EXPENSE_CATEGORIES.includes(category)) {
    errors.category = 'Select a valid expense category.';
  }

  if (!description || description.length > 150) {
    errors.description =
      'Enter a description between 1 and 150 characters.';
  }

  if (amount === null || amount <= 0) {
    errors.amount = 'Enter a valid amount greater than zero.';
  }

  const valid = Object.keys(errors).length === 0;

  return {
    valid,
    errors,
    expense: valid
      ? {
          category,
          description,
          amount: formatMoneyInput(amount)
        }
      : null
  };
}

export function createExpenseId(expenses = []) {
  const existingIds = new Set(
    expenses.map((expense) => expense.id)
  );

  const prefix = `expense-${Date.now()}`;

  let index = 1;
  let id = `${prefix}-${index}`;

  while (existingIds.has(id)) {
    index += 1;
    id = `${prefix}-${index}`;
  }

  return id;
}

export function getBudgetSummary(
  plannedBudget,
  expenses = []
) {
  const parsedBudget = parseMoney(plannedBudget);
  const budgetCents = parsedBudget ?? 0;

  const totalsByCategory = new Map();

  let totalCents = 0;
  let invalidExpenseCount = 0;

  expenses.forEach((expense) => {
    const cents = parseMoney(expense.amount);

    if (
      cents === null ||
      cents <= 0 ||
      !Number.isSafeInteger(totalCents + cents)
    ) {
      invalidExpenseCount += 1;
      return;
    }

    totalCents += cents;

    const category = expense.category || 'Other';

    totalsByCategory.set(
      category,
      (totalsByCategory.get(category) || 0) + cents
    );
  });

  const breakdown = Array.from(
    totalsByCategory,
    ([category, amountCents]) => ({
      category,
      amountCents,
      percentage: totalCents > 0
        ? (amountCents / totalCents) * 100
        : 0
    })
  ).sort(
    (first, second) =>
      second.amountCents - first.amountCents
  );

  return {
    budgetCents,
    totalCents,
    remainingCents: budgetCents - totalCents,
    hasBudget: budgetCents > 0,

    utilization: budgetCents > 0
      ? (totalCents / budgetCents) * 100
      : 0,

    overBudget: budgetCents > 0 &&
      totalCents > budgetCents,

    invalidBudget: Boolean(
      String(plannedBudget ?? '').trim()
    ) && parsedBudget === null,

    invalidExpenseCount,
    expenseCount: expenses.length,
    breakdown
  };
}

export function filterBudgetExpenses(
  expenses = [],
  search = '',
  category = 'All Categories'
) {
  const query = search.trim().toLowerCase();

  return expenses.filter((expense) => {
    const matchesCategory =
      category === 'All Categories' ||
      expense.category === category;

    const searchableText = [
      expense.description,
      expense.category
    ].join(' ').toLowerCase();

    return (
      matchesCategory &&
      searchableText.includes(query)
    );
  });
}

export function updateBudgetExpense(
  expenses,
  expenseId,
  values
) {
  const validation = validateExpense(values);

  if (!validation.valid) {
    return {
      ...validation,
      expenses
    };
  }

  const existing = expenses.some(
    (expense) => expense.id === expenseId
  );

  if (expenseId && !existing) {
    return {
      valid: false,
      errors: {
        general: 'The selected expense was not found.'
      },
      expenses
    };
  }

  const updatedExpenses = expenseId
    ? expenses.map((expense) =>
        expense.id === expenseId
          ? { ...expense, ...validation.expense }
          : expense
      )
    : [
        ...expenses,
        {
          id: createExpenseId(expenses),
          ...validation.expense
        }
      ];

  return {
    valid: true,
    errors: {},
    expenses: updatedExpenses
  };
}

export function removeBudgetExpense(
  expenses,
  expenseId
) {
  return expenses.filter(
    (expense) => expense.id !== expenseId
  );
}