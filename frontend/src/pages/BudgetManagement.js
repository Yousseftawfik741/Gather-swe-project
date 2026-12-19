import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

import {
  getEventById,
  saveEventRecord
} from '../utils/eventCollectionStorage';

import {
  EXPENSE_CATEGORIES,
  parseMoney,
  formatMoneyInput,
  formatBudgetMoney,
  getBudgetSummary,
  filterBudgetExpenses,
  updateBudgetExpense,
  removeBudgetExpense
} from '../utils/budgetManagement';

import './BudgetManagement.css';

const EMPTY_EXPENSE = {
  category: '',
  description: '',
  amount: ''
};

function saveRecordChange(eventId, builder) {
  const loaded = getEventById(eventId);

  if (!loaded.success || !loaded.event) {
    return {
      success: false,
      error: loaded.error || 'The event could not be found.'
    };
  }

  const change = builder(loaded.event);

  if (!change.success) {
    return change;
  }

  return saveEventRecord({
    ...loaded.event,
    ...change.changes
  });
}

function BudgetOverview({ summary }) {
  const remaining = summary.hasBudget
    ? formatBudgetMoney(summary.remainingCents)
    : 'Not set';

  return (
    <section
      className="gather-budget-panel"
      aria-labelledby="budget-overview-heading"
    >
      <h2 id="budget-overview-heading">Budget overview</h2>

      <div className="gather-budget-statistics">
        <div className="gather-budget-stat">
          <span>Planned budget</span>
          <strong>
            {summary.hasBudget
              ? formatBudgetMoney(summary.budgetCents)
              : 'Not set'}
          </strong>
        </div>

        <div className="gather-budget-stat">
          <span>Recorded expenses</span>
          <strong>
            {formatBudgetMoney(summary.totalCents)}
          </strong>
        </div>

        <div className="gather-budget-stat">
          <span>Remaining budget</span>
          <strong
            className={summary.overBudget
              ? 'gather-budget-negative'
              : undefined}
          >
            {remaining}
          </strong>
        </div>

        <div className="gather-budget-stat">
          <span>Expense count</span>
          <strong>{summary.expenseCount}</strong>
        </div>
      </div>

      {summary.hasBudget && (
        <div className="gather-budget-utilization">
          <div className="gather-budget-progress-heading">
            <span>Budget utilization</span>
            <strong>
              {summary.utilization.toFixed(1)}%
            </strong>
          </div>

          <progress
            aria-label="Budget utilization"
            max={100}
            value={Math.min(summary.utilization, 100)}
          />
        </div>
      )}

      {summary.overBudget && (
        <p className="gather-budget-warning" role="alert">
          Over budget by{' '}
          {formatBudgetMoney(-summary.remainingCents)}.
        </p>
      )}

      {summary.invalidBudget && (
        <p className="gather-budget-warning" role="alert">
          The stored budget is invalid. Enter a new budget.
        </p>
      )}

      {summary.invalidExpenseCount > 0 && (
        <p className="gather-budget-warning" role="alert">
          Some recorded expenses contain invalid amounts and
          have been excluded from the totals.
        </p>
      )}
    </section>
  );
}

function BudgetForm({
  value,
  error,
  onChange,
  onSubmit
}) {
  return (
    <section
      className="gather-budget-panel"
      aria-labelledby="budget-form-heading"
    >
      <h2 id="budget-form-heading">Planned budget</h2>

      <form onSubmit={onSubmit} noValidate>
        <div className="gather-budget-field">
          <label htmlFor="gather-planned-budget">
            Planned budget (EGP)
          </label>

          <input
            id="gather-planned-budget"
            inputMode="decimal"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error
              ? 'gather-planned-budget-error'
              : undefined}
            placeholder="Enter your planned budget"
          />

          {error && (
            <p
              id="gather-planned-budget-error"
              className="gather-budget-error"
              role="alert"
            >
              {error}
            </p>
          )}
        </div>

        <button
          type="submit"
          className="gather-budget-primary"
        >
          Save budget
        </button>
      </form>
    </section>
  );
}

function ExpenseForm({
  values,
  errors,
  editing,
  onChange,
  onSubmit,
  onCancel
}) {
  return (
    <section
      className="gather-budget-panel"
      aria-labelledby="expense-form-heading"
    >
      <h2 id="expense-form-heading">
        {editing ? 'Edit expense' : 'Add an expense'}
      </h2>

      <form onSubmit={onSubmit} noValidate>
        <div className="gather-budget-field">
          <label htmlFor="gather-expense-category">
            Expense category
          </label>

          <select
            id="gather-expense-category"
            value={values.category}
            onChange={(event) =>
              onChange('category', event.target.value)
            }
            aria-invalid={Boolean(errors.category)}
          >
            <option value="">Select category</option>

            {EXPENSE_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>

          {errors.category && (
            <p className="gather-budget-error" role="alert">
              {errors.category}
            </p>
          )}
        </div>

        <div className="gather-budget-field">
          <label htmlFor="gather-expense-description">
            Expense description
          </label>

          <input
            id="gather-expense-description"
            value={values.description}
            maxLength={150}
            onChange={(event) =>
              onChange('description', event.target.value)
            }
            aria-invalid={Boolean(errors.description)}
            placeholder="Describe this expense"
          />

          {errors.description && (
            <p className="gather-budget-error" role="alert">
              {errors.description}
            </p>
          )}
        </div>

        <div className="gather-budget-field">
          <label htmlFor="gather-expense-amount">
            Amount (EGP)
          </label>

          <input
            id="gather-expense-amount"
            inputMode="decimal"
            value={values.amount}
            onChange={(event) =>
              onChange('amount', event.target.value)
            }
            aria-invalid={Boolean(errors.amount)}
            placeholder="0.00"
          />

          {errors.amount && (
            <p className="gather-budget-error" role="alert">
              {errors.amount}
            </p>
          )}
        </div>

        <div className="gather-budget-actions">
          <button
            type="submit"
            className="gather-budget-primary"
          >
            {editing ? 'Save expense' : 'Add expense'}
          </button>

          {editing && (
            <button
              type="button"
              className="gather-budget-secondary"
              onClick={onCancel}
            >
              Cancel editing
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

function ExpenseBreakdown({ breakdown }) {
  return (
    <section
      className="gather-budget-panel"
      aria-labelledby="expense-breakdown-heading"
    >
      <h2 id="expense-breakdown-heading">
        Spending by category
      </h2>

      {breakdown.length === 0 ? (
        <p>No recorded spending yet.</p>
      ) : (
        <ul className="gather-budget-breakdown">
          {breakdown.map((item) => (
            <li key={item.category}>
              <div className="gather-budget-progress-heading">
                <span>{item.category}</span>
                <strong>
                  {formatBudgetMoney(item.amountCents)}
                </strong>
              </div>

              <progress
                max={100}
                value={Math.min(item.percentage, 100)}
                aria-label={`${item.category} spending percentage`}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ExpenseRow({
  expense,
  pendingRemove,
  onEdit,
  onRemove,
  onConfirm,
  onCancel
}) {
  const amount = parseMoney(expense.amount);

  return (
    <li className="gather-budget-expense-row">
      <div>
        <strong>{expense.description}</strong>
        <span>{expense.category}</span>
      </div>

      <strong>
        {amount !== null && amount > 0
          ? formatBudgetMoney(amount)
          : 'Invalid amount'}
      </strong>

      {pendingRemove ? (
        <div className="gather-budget-actions">
          <button
            type="button"
            className="gather-budget-danger"
            onClick={() => onConfirm(expense.id)}
          >
            Confirm removal
          </button>

          <button
            type="button"
            className="gather-budget-secondary"
            onClick={onCancel}
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="gather-budget-actions">
          <button
            type="button"
            className="gather-budget-secondary"
            aria-label={`Edit ${expense.description}`}
            onClick={() => onEdit(expense)}
          >
            Edit
          </button>

          <button
            type="button"
            className="gather-budget-danger"
            aria-label={`Remove ${expense.description}`}
            onClick={() => onRemove(expense.id)}
          >
            Remove
          </button>
        </div>
      )}
    </li>
  );
}

function BudgetWorkspace({ eventId }) {
  const [result, setResult] = useState(
    () => getEventById(eventId)
  );

  const [budget, setBudget] = useState(
    () => String(result.event?.event?.plannedBudget ?? '')
  );

  const [budgetError, setBudgetError] = useState('');
  const [expense, setExpense] = useState({ ...EMPTY_EXPENSE });
  const [expenseErrors, setExpenseErrors] = useState({});
  const [editingId, setEditingId] = useState('');
  const [pendingRemove, setPendingRemove] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All Categories');
  const [feedback, setFeedback] = useState(null);

  const record = result.event;

  function applyChange(builder, message) {
    const saved = saveRecordChange(eventId, builder);

    if (saved.success) {
      setResult({
        success: true,
        found: true,
        event: saved.event
      });

      setFeedback({
        type: 'success',
        message
      });
    } else if (saved.error || saved.errors?.general) {
      setFeedback({
        type: 'error',
        message: saved.error || saved.errors.general
      });
    }

    return saved;
  }

  function handleBudgetSubmit(event) {
    event.preventDefault();

    const cents = parseMoney(budget);

    if (budget.trim() && cents === null) {
      setBudgetError('Enter a valid planned budget.');
      return;
    }

    const normalizedBudget = budget.trim()
      ? formatMoneyInput(cents)
      : '';

    const saved = applyChange(
      (latest) => ({
        success: true,
        changes: {
          event: {
            ...latest.event,
            plannedBudget: normalizedBudget
          }
        }
      }),
      'Planned budget updated.'
    );

    if (saved.success) {
      setBudget(normalizedBudget);
      setBudgetError('');
    }
  }

  function updateExpenseField(field, value) {
    setExpense((previous) => ({
      ...previous,
      [field]: value
    }));

    setExpenseErrors((previous) => ({
      ...previous,
      [field]: undefined
    }));
  }

  function cancelEdit() {
    setEditingId('');
    setExpense({ ...EMPTY_EXPENSE });
    setExpenseErrors({});
  }

  function startEdit(selected) {
    setEditingId(selected.id);

    setExpense({
      category: selected.category,
      description: selected.description,
      amount: String(selected.amount)
    });

    setExpenseErrors({});
    setFeedback(null);
  }

  function handleExpenseSubmit(event) {
    event.preventDefault();

    const saved = applyChange(
      (latest) => {
        const updated = updateBudgetExpense(
          latest.expenses || [],
          editingId,
          expense
        );

        if (!updated.valid) {
          return {
            success: false,
            errors: updated.errors
          };
        }

        return {
          success: true,
          changes: {
            expenses: updated.expenses
          }
        };
      },
      editingId ? 'Expense updated.' : 'Expense added.'
    );

    if (saved.success) {
      cancelEdit();
    } else {
      setExpenseErrors(saved.errors || {});
    }
  }

  function confirmRemove(expenseId) {
    const saved = applyChange(
      (latest) => ({
        success: true,
        changes: {
          expenses: removeBudgetExpense(
            latest.expenses || [],
            expenseId
          )
        }
      }),
      'Expense removed.'
    );

    if (saved.success) {
      setPendingRemove('');

      if (editingId === expenseId) {
        cancelEdit();
      }
    }
  }

  if (!result.success || !record) {
    return (
      <section className="gather-budget-panel">
        <h1>Budget unavailable</h1>
        <p role="alert">
          {result.error || 'The selected event was not found.'}
        </p>
      </section>
    );
  }

  const expenses = record.expenses || [];

  const summary = getBudgetSummary(
    record.event.plannedBudget,
    expenses
  );

  const filteredExpenses = filterBudgetExpenses(
    expenses,
    search,
    category
  );

  return (
    <>
      <header className="gather-budget-header">
        <div>
          <span>Event planning</span>
          <h1>Budget &amp; Expenses</h1>
          <p>{record.event.title || 'Untitled event'}</p>
        </div>

        <Link
          to={`/event-builder?eventId=${encodeURIComponent(record.id)}`}
          className="gather-budget-secondary"
        >
          Open Event Builder
        </Link>
      </header>

      <p className="gather-budget-notice">
        This dashboard records demonstration expenses in
        this browser. It does not process payments.
      </p>

      <BudgetOverview summary={summary} />

      {feedback && (
        <output
          className={`gather-budget-feedback gather-budget-${feedback.type}`}
        >
          {feedback.message}
        </output>
      )}

      <div className="gather-budget-columns">
        <BudgetForm
          value={budget}
          error={budgetError}
          onChange={(value) => {
            setBudget(value);
            setBudgetError('');
          }}
          onSubmit={handleBudgetSubmit}
        />

        <ExpenseForm
          values={expense}
          errors={expenseErrors}
          editing={Boolean(editingId)}
          onChange={updateExpenseField}
          onSubmit={handleExpenseSubmit}
          onCancel={cancelEdit}
        />
      </div>

      <ExpenseBreakdown breakdown={summary.breakdown} />

      <section
        className="gather-budget-panel"
        aria-labelledby="expense-list-heading"
      >
        <h2 id="expense-list-heading">Recorded expenses</h2>

        <div className="gather-budget-columns">
          <div className="gather-budget-field">
            <label htmlFor="gather-expense-search">
              Search expenses
            </label>

            <input
              id="gather-expense-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search expenses"
            />
          </div>

          <div className="gather-budget-field">
            <label htmlFor="gather-expense-filter">
              Filter by category
            </label>

            <select
              id="gather-expense-filter"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="All Categories">
                All Categories
              </option>

              {EXPENSE_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredExpenses.length === 0 ? (
          <p>No matching expenses.</p>
        ) : (
          <ul className="gather-budget-expense-list">
            {filteredExpenses.map((item) => (
              <ExpenseRow
                key={item.id}
                expense={item}
                pendingRemove={pendingRemove === item.id}
                onEdit={startEdit}
                onRemove={setPendingRemove}
                onConfirm={confirmRemove}
                onCancel={() => setPendingRemove('')}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function BudgetManagement() {
  const { eventId } = useParams();

  return (
    <div className="gather-budget-page">
      <Navbar />

      <main className="gather-budget-main">
        <Link
          to="/my-events"
          className="gather-budget-back"
        >
          Back to My Events
        </Link>

        <BudgetWorkspace
          key={eventId}
          eventId={eventId}
        />
      </main>

      <Footer />
    </div>
  );
}

export default BudgetManagement;