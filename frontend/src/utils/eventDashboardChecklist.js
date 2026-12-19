const STORAGE_PREFIX = 'gather.event-dashboard.checklist.v1.';
const MAX_TASKS = 100;
const MAX_TITLE_LENGTH = 100;

function isValidEventId(eventId) {
  return typeof eventId === 'string' && eventId.trim().length > 0;
}

function getStorageKey(eventId) {
  return `${STORAGE_PREFIX}${encodeURIComponent(eventId)}`;
}

function isValidTask(task) {
  return (
    task !== null &&
    typeof task === 'object' &&
    typeof task.id === 'string' &&
    task.id.trim().length > 0 &&
    typeof task.title === 'string' &&
    task.title.trim().length > 0 &&
    task.title.trim().length <= MAX_TITLE_LENGTH &&
    typeof task.completed === 'boolean'
  );
}

function isValidTaskList(tasks) {
  return (
    Array.isArray(tasks) &&
    tasks.length <= MAX_TASKS &&
    tasks.every(isValidTask) &&
    new Set(tasks.map((task) => task.id)).size === tasks.length
  );
}

function normalizeTask(task) {
  return {
    id: task.id,
    title: task.title.trim(),
    completed: task.completed
  };
}

function createTaskId(tasks) {
  const existingIds = new Set(
    tasks.map((task) => task.id)
  );

  let index = 1;

  while (existingIds.has(`task-${index}`)) {
    index += 1;
  }

  return `task-${index}`;
}

export function validateChecklistTitle(title) {
  const normalizedTitle =
    typeof title === 'string' ? title.trim() : '';

  if (!normalizedTitle) {
    return {
      valid: false,
      error: 'Enter a task name.'
    };
  }

  if (normalizedTitle.length > MAX_TITLE_LENGTH) {
    return {
      valid: false,
      error: `Task names cannot exceed ${MAX_TITLE_LENGTH} characters.`
    };
  }

  return {
    valid: true,
    title: normalizedTitle
  };
}

export function loadEventChecklist(eventId) {
  if (!isValidEventId(eventId)) {
    return {
      success: false,
      tasks: [],
      error: 'Invalid event identifier.'
    };
  }

  try {
    const stored = window.localStorage.getItem(
      getStorageKey(eventId)
    );

    if (stored === null) {
      return {
        success: true,
        tasks: []
      };
    }

    const parsed = JSON.parse(stored);

    if (
      parsed?.version !== 1 ||
      !isValidTaskList(parsed.tasks)
    ) {
      return {
        success: false,
        tasks: [],
        error: 'The saved checklist could not be restored.'
      };
    }

    return {
      success: true,
      tasks: parsed.tasks.map(normalizeTask)
    };
  } catch {
    return {
      success: false,
      tasks: [],
      error: 'Unable to access your planning checklist.'
    };
  }
}

export function saveEventChecklist(eventId, tasks) {
  if (!isValidEventId(eventId) || !isValidTaskList(tasks)) {
    return {
      success: false,
      error: 'Invalid checklist information.'
    };
  }

  try {
    const normalizedTasks = tasks.map(normalizeTask);

    window.localStorage.setItem(
      getStorageKey(eventId),
      JSON.stringify({
        version: 1,
        tasks: normalizedTasks
      })
    );

    return {
      success: true,
      tasks: normalizedTasks
    };
  } catch {
    return {
      success: false,
      error: 'Your checklist could not be saved.'
    };
  }
}

export function addChecklistTask(tasks, title, id) {
  if (!isValidTaskList(tasks)) {
    return {
      success: false,
      error: 'Invalid checklist information.'
    };
  }

  const validation = validateChecklistTitle(title);

  if (!validation.valid) {
    return {
      success: false,
      error: validation.error
    };
  }

  if (tasks.length >= MAX_TASKS) {
    return {
      success: false,
      error: `A checklist can contain up to ${MAX_TASKS} tasks.`
    };
  }

  const taskId =
    id === undefined ? createTaskId(tasks) : id;

  if (
    typeof taskId !== 'string' ||
    !taskId.trim() ||
    tasks.some((task) => task.id === taskId)
  ) {
    return {
      success: false,
      error: 'Invalid or duplicate task identifier.'
    };
  }

  return {
    success: true,
    tasks: [
      ...tasks,
      {
        id: taskId,
        title: validation.title,
        completed: false
      }
    ]
  };
}

export function updateChecklistTask(tasks, taskId, changes) {
  if (
    !isValidTaskList(tasks) ||
    !changes ||
    typeof changes !== 'object' ||
    Array.isArray(changes)
  ) {
    return {
      success: false,
      error: 'Invalid checklist information.'
    };
  }

  const existingTask = tasks.find(
    (task) => task.id === taskId
  );

  if (!existingTask) {
    return {
      success: false,
      error: 'The requested task could not be found.'
    };
  }

  let title = existingTask.title;
  let completed = existingTask.completed;

  if (Object.hasOwn(changes, 'title')) {
    const validation = validateChecklistTitle(changes.title);

    if (!validation.valid) {
      return {
        success: false,
        error: validation.error
      };
    }

    title = validation.title;
  }

  if (Object.hasOwn(changes, 'completed')) {
    if (typeof changes.completed !== 'boolean') {
      return {
        success: false,
        error: 'Invalid task completion status.'
      };
    }

    completed = changes.completed;
  }

  return {
    success: true,
    tasks: tasks.map((task) =>
      task.id === taskId
        ? {
            ...task,
            title,
            completed
          }
        : task
    )
  };
}

export function removeChecklistTask(tasks, taskId) {
  if (!isValidTaskList(tasks)) {
    return {
      success: false,
      error: 'Invalid checklist information.'
    };
  }

  if (!tasks.some((task) => task.id === taskId)) {
    return {
      success: false,
      error: 'The requested task could not be found.'
    };
  }

  return {
    success: true,
    tasks: tasks.filter((task) => task.id !== taskId)
  };
}

export function getCustomChecklistSummary(tasks) {
  const validTasks = isValidTaskList(tasks) ? tasks : [];

  const completedCount = validTasks.filter(
    (task) => task.completed
  ).length;

  const totalCount = validTasks.length;

  return {
    totalCount,
    completedCount,
    pendingCount: totalCount - completedCount,
    progress:
      totalCount === 0
        ? 0
        : Math.round((completedCount / totalCount) * 100),
    isComplete:
      totalCount > 0 && completedCount === totalCount
  };
}