
import { useState } from 'react';

const expenseCategories = [
  'Venue',
  'Photography',
  'Videography',
  'Catering',
  'Decoration',
  'Entertainment',
  'Transportation',
  'Other'
];

function formatCurrency(amount) {
  return `EGP ${Number(amount || 0).toLocaleString('en-US')}`;
}

function EventBudgetManagement({
  plannedBudget,
  expenses,
  onBudgetChange,
  onExpensesChange
}) {
  const [newExpense, setNewExpense] = useState({
    category: '',
    description: '',
    amount: ''
  });

  const totalExpenses = expenses.reduce(
    (total, expense) => total + Number(expense.amount || 0),
    0
  );

  const remainingBudget = Number(plannedBudget || 0) - totalExpenses;

  const addExpense = (e) => {
    e.preventDefault();

    if (
      !newExpense.category ||
      !newExpense.description.trim() ||
      !newExpense.amount ||
      Number(newExpense.amount) <= 0
    ) {
      return;
    }

    onExpensesChange([
      ...expenses,
      {
        id: `${Date.now()}-${expenses.length}`,
        ...newExpense
      }
    ]);

    setNewExpense({
      category: '',
      description: '',
      amount: ''
    });
  };

  const removeExpense = (expenseId) => {
    onExpensesChange(
      expenses.filter((expense) => expense.id !== expenseId)
    );
  };

  return (
    <section className="event-builder-placeholder">
      <span className="event-builder-eyebrow">
        PLAN WITH CONFIDENCE
      </span>

      <h2>Manage your event budget.</h2>

      <p>
        Keep track of your planned spending and every expense
        involved in your celebration.
      </p>

      <div className="event-budget-overview">
        <div className="event-budget-card">
          <span>Total budget</span>

          <strong>
            {formatCurrency(plannedBudget)}
          </strong>
        </div>

        <div className="event-budget-card">
          <span>Total expenses</span>

          <strong>
            {formatCurrency(totalExpenses)}
          </strong>
        </div>

        <div className="event-budget-card">
          <span>Remaining budget</span>

          <strong className={remainingBudget < 0 ? 'over-budget' : ''}>
            {formatCurrency(remainingBudget)}
          </strong>
        </div>
      </div>

      <div className="event-budget-form-section">
        <h3>Set your total budget</h3>

        <label htmlFor="event-total-budget">
          Planned budget (EGP)
        </label>

        <input
          id="event-total-budget"
          type="number"
          min="0"
          step="0.01"
          value={plannedBudget}
          onChange={(e) => onBudgetChange(e.target.value)}
          placeholder="Enter your total event budget"
        />
      </div>

      <div className="event-budget-form-section">
        <h3>Add a new expense</h3>

        <form onSubmit={addExpense}>
          <div className="event-budget-fields">
            <div className="event-budget-field">
              <label htmlFor="expense-category">
                Expense category
              </label>

              <select
                id="expense-category"
                value={newExpense.category}
                onChange={(e) =>
                  setNewExpense((previous) => ({
                    ...previous,
                    category: e.target.value
                  }))
                }
              >
                <option value="">Select category</option>

                {expenseCategories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div className="event-budget-field">
              <label htmlFor="expense-description">
                Expense description
              </label>

              <input
                id="expense-description"
                type="text"
                value={newExpense.description}
                onChange={(e) =>
                  setNewExpense((previous) => ({
                    ...previous,
                    description: e.target.value
                  }))
                }
                placeholder="e.g. Wedding hall reservation"
              />
            </div>

            <div className="event-budget-field">
              <label htmlFor="expense-amount">
                Amount (EGP)
              </label>

              <input
                id="expense-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={newExpense.amount}
                onChange={(e) =>
                  setNewExpense((previous) => ({
                    ...previous,
                    amount: e.target.value
                  }))
                }
                placeholder="Enter amount"
              />
            </div>
          </div>

          <button
            type="submit"
            className="event-builder-primary"
          >
            + Add expense
          </button>
        </form>
      </div>

      <div className="event-budget-expenses">
        <h3>Your expenses</h3>

        {expenses.length === 0 ? (
          <p>No expenses added yet.</p>
        ) : (
          <div className="event-budget-expense-list">
            {expenses.map((expense) => (
              <div
                key={expense.id}
                className="event-budget-expense-item"
              >
                <div>
                  <strong>{expense.description}</strong>
                  <span>{expense.category}</span>
                </div>

                <strong>
                  {formatCurrency(expense.amount)}
                </strong>

                <button
                  type="button"
                  onClick={() => removeExpense(expense.id)}
                  aria-label={`Remove ${expense.description}`}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {remainingBudget < 0 && (
        <p className="event-budget-warning" role="alert">
          Your expenses exceed your planned budget.
        </p>
      )}
    </section>
  );
}

export default EventBudgetManagement;
