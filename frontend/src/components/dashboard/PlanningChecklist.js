import {
  getPlanningSummary
} from '../../utils/eventPlanningProgress';
import './PlanningChecklist.css';

export {
  getPlanningChecklist
} from '../../utils/eventPlanningProgress';

function ChecklistIcon({ completed, skipped }) {
  if (completed) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="m8 12 3 3 5-6" />
      </svg>
    );
  }

  if (skipped) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M8 12h8" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
    </svg>
  );
}

function getTaskStatus(task) {
  if (task.completed) {
    return 'Done';
  }

  if (task.skipped) {
    return 'Skipped';
  }

  return 'Pending';
}

function PlanningChecklist({ record, onOpen }) {
  const {
    tasks,
    completedCount,
    skippedCount,
    resolvedCount,
    totalCount,
    progress,
    isComplete
  } = getPlanningSummary(record);

  return (
    <section
      className="gather-checklist"
      aria-label="Event planning checklist"
    >
      <div className="gather-checklist-header">
        <span className="gather-checklist-eyebrow">
          ONE STEP AT A TIME
        </span>

        <h2>Your planning checklist.</h2>

        <p>
          Every little detail brings your event closer.
        </p>
      </div>

      {!record ? (
        <div className="gather-checklist-empty">
          <span aria-hidden="true">✧</span>

          <h3>Your journey starts here.</h3>

          <p>
            Create an event to start tracking your
            planning progress.
          </p>
        </div>
      ) : (
        <>
          <div className="gather-checklist-progress">
            <div className="gather-checklist-progress-heading">
              <span>Planning progress</span>

              <strong>{progress}%</strong>
            </div>

            <progress
              className="gather-checklist-progress-track"
              aria-label="Planning checklist progress"
              aria-valuetext={`${resolvedCount} of ${totalCount} sections resolved`}
              max={100}
              value={progress}
            />

            <p>
              {completedCount} of {totalCount} completed
              {skippedCount > 0 &&
                ` · ${skippedCount} optional ${
                  skippedCount === 1 ? 'section' : 'sections'
                } skipped`}
            </p>
          </div>

          <ul className="gather-checklist-items">
            {tasks.map((task) => (
              <li
                key={task.id}
                className={`gather-checklist-item ${
                  task.completed ? 'is-completed' : ''
                }`}
              >
                <div className="gather-checklist-icon">
                  <ChecklistIcon
                    completed={task.completed}
                    skipped={task.skipped}
                  />
                </div>

                <div className="gather-checklist-item-copy">
                  <h3>{task.title}</h3>

                  <p>
                    {task.description}
                    {task.optional && ' (Optional)'}
                  </p>
                </div>

                <span className="gather-checklist-status">
                  {getTaskStatus(task)}
                </span>
              </li>
            ))}
          </ul>

          {isComplete && (
            <output className="gather-checklist-success">
              {skippedCount > 0
                ? 'Your event plan is finalized. Optional sections were skipped.'
                : 'Your planning checklist is complete!'}
            </output>
          )}

          <button
            type="button"
            className="gather-checklist-action"
            disabled={typeof onOpen !== 'function'}
            onClick={() => onOpen(record.id)}
          >
            <span>View event plan</span>
            <span aria-hidden="true">→</span>
          </button>
        </>
      )}
    </section>
  );
}

export default PlanningChecklist;