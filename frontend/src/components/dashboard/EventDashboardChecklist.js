import { useState } from 'react';

import {
  getCustomChecklistSummary
} from '../../utils/eventDashboardChecklist';

function EventDashboardChecklist({
  tasks,
  onAdd,
  onUpdate,
  onRemove,
  disabled = false,
  storageError = ''
}) {
  const [newTitle, setNewTitle] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const summary = getCustomChecklistSummary(tasks);

  function handleAdd(event) {
    event.preventDefault();

    setError('');
    setNotice('');

    const result = onAdd(newTitle);

    if (!result.success) {
      setError(result.error || 'Unable to add the task.');
      return;
    }

    setNewTitle('');
    setNotice('Task added.');
  }

  function handleStartEditing(task) {
    setEditingId(task.id);
    setEditingTitle(task.title);
    setError('');
    setNotice('');
  }

  function handleCancelEditing() {
    setEditingId(null);
    setEditingTitle('');
    setError('');
  }

  function handleSaveEditing(event) {
    event.preventDefault();

    setError('');
    setNotice('');

    const result = onUpdate(editingId, {
      title: editingTitle
    });

    if (!result.success) {
      setError(result.error || 'Unable to update the task.');
      return;
    }

    setEditingId(null);
    setEditingTitle('');
    setNotice('Task updated.');
  }

  function handleToggle(task, completed) {
    setError('');
    setNotice('');

    const result = onUpdate(task.id, {
      completed
    });

    if (!result.success) {
      setError(result.error || 'Unable to update the task.');
      return;
    }

    setNotice(
      completed
        ? 'Task completed.'
        : 'Task reopened.'
    );
  }

  function handleRemove(taskId) {
    setError('');
    setNotice('');

    const result = onRemove(taskId);

    if (!result.success) {
      setError(result.error || 'Unable to remove the task.');
      return;
    }

    if (editingId === taskId) {
      setEditingId(null);
      setEditingTitle('');
    }

    setNotice('Task removed.');
  }

  return (
    <section
      className="gather-event-dashboard-panel"
      aria-labelledby="custom-checklist-heading"
    >
      <header className="gather-event-dashboard-panel-header">
        <div>
          <h2 id="custom-checklist-heading">
            Your personal checklist
          </h2>

          <p>
            Organize the extra details for your event.
          </p>
        </div>

        <strong className="gather-event-dashboard-percentage">
          {summary.progress}%
        </strong>
      </header>

      <div className="gather-event-dashboard-checklist-progress">
        <progress
          max={100}
          value={summary.progress}
          aria-label="Custom checklist progress"
        />

        <p>
          {summary.completedCount} of {summary.totalCount} tasks completed
        </p>
      </div>

      {storageError && (
        <p
          className="gather-event-dashboard-error"
          role="alert"
        >
          {storageError}
        </p>
      )}

      <form
        className="gather-event-dashboard-checklist-form"
        onSubmit={handleAdd}
      >
        <label htmlFor="dashboard-new-task">
          Add a task
        </label>

        <div className="gather-event-dashboard-input-row">
          <input
            id="dashboard-new-task"
            type="text"
            value={newTitle}
            maxLength={100}
            placeholder="e.g. Confirm flower arrangements"
            disabled={disabled}
            onChange={(event) => setNewTitle(event.target.value)}
          />

          <button
            type="submit"
            className="gather-event-dashboard-button"
            disabled={disabled}
          >
            Add task
          </button>
        </div>
      </form>

      {error && (
        <p
          className="gather-event-dashboard-error"
          role="alert"
        >
          {error}
        </p>
      )}

      {notice && (
        <output className="gather-event-dashboard-notice">
          {notice}
        </output>
      )}

      {tasks.length === 0 ? (
        <div className="gather-event-dashboard-empty-tasks">
          <h3>No personal tasks yet</h3>

          <p>
            Add a task to start organizing your own checklist.
          </p>
        </div>
      ) : (
        <ul className="gather-event-dashboard-task-list">
          {tasks.map((task) => (
            <li
              key={task.id}
              className={[
                'gather-event-dashboard-task',
                task.completed
                  ? 'gather-event-dashboard-task--completed'
                  : ''
              ].filter(Boolean).join(' ')}
            >
              {editingId === task.id ? (
                <form
                  className="gather-event-dashboard-edit-form"
                  onSubmit={handleSaveEditing}
                >
                  <label htmlFor={`dashboard-edit-${task.id}`}>
                    Edit task
                  </label>

                  <input
                    id={`dashboard-edit-${task.id}`}
                    type="text"
                    maxLength={100}
                    value={editingTitle}
                    disabled={disabled}
                    onChange={(event) =>
                      setEditingTitle(event.target.value)
                    }
                  />

                  <div className="gather-event-dashboard-task-actions">
                    <button
                      type="submit"
                      className="gather-event-dashboard-button"
                      disabled={disabled}
                    >
                      Save
                    </button>

                    <button
                      type="button"
                      className="gather-event-dashboard-secondary-button"
                      onClick={handleCancelEditing}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <label className="gather-event-dashboard-task-label">
                    <input
                      type="checkbox"
                      checked={task.completed}
                      disabled={disabled}
                      onChange={(event) =>
                        handleToggle(
                          task,
                          event.target.checked
                        )
                      }
                    />

                    <span>{task.title}</span>
                  </label>

                  <div className="gather-event-dashboard-task-actions">
                    <button
                      type="button"
                      className="gather-event-dashboard-text-button"
                      aria-label={`Edit ${task.title}`}
                      disabled={disabled}
                      onClick={() => handleStartEditing(task)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className="gather-event-dashboard-text-button gather-event-dashboard-remove-button"
                      aria-label={`Remove ${task.title}`}
                      disabled={disabled}
                      onClick={() => handleRemove(task.id)}
                    >
                      Remove
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default EventDashboardChecklist;