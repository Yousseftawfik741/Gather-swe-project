import {
  validateChecklistTitle,
  loadEventChecklist,
  saveEventChecklist,
  addChecklistTask,
  updateChecklistTask,
  removeChecklistTask,
  getCustomChecklistSummary
} from './eventDashboardChecklist';

const sampleTasks = [
  {
    id: 'task-1',
    title: 'Contact photographer',
    completed: true
  },
  {
    id: 'task-2',
    title: 'Confirm menu',
    completed: false
  }
];

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Checklist title validation', () => {
  test('accepts and trims a valid title', () => {
    expect(
      validateChecklistTitle(' Confirm venue ')
    ).toEqual({
      valid: true,
      title: 'Confirm venue'
    });
  });

  test.each([
    '',
    ' ',
    null,
    undefined,
    123,
    {},
    []
  ])('rejects invalid title %p', (title) => {
    expect(
      validateChecklistTitle(title).valid
    ).toBe(false);
  });

  test('accepts a 100-character title', () => {
    expect(
      validateChecklistTitle('a'.repeat(100)).valid
    ).toBe(true);
  });

  test('rejects excessive title length', () => {
    expect(
      validateChecklistTitle('a'.repeat(101)).valid
    ).toBe(false);
  });
});

describe('Checklist task creation', () => {
  test('creates the first checklist task', () => {
    expect(
      addChecklistTask([], 'Confirm venue')
    ).toEqual({
      success: true,
      tasks: [
        {
          id: 'task-1',
          title: 'Confirm venue',
          completed: false
        }
      ]
    });
  });

  test('generates a unique sequential identifier', () => {
    const result = addChecklistTask(
      sampleTasks,
      'Send invitations'
    );

    expect(result.success).toBe(true);

    expect(result.tasks[2]).toEqual({
      id: 'task-3',
      title: 'Send invitations',
      completed: false
    });
  });

  test('accepts an explicitly supplied identifier', () => {
    const result = addChecklistTask(
      [],
      'Choose decorations',
      'custom-task'
    );

    expect(result.success).toBe(true);
    expect(result.tasks[0].id).toBe('custom-task');
  });

  test('rejects a duplicate identifier', () => {
    expect(
      addChecklistTask(sampleTasks, 'New task', 'task-1')
        .success
    ).toBe(false);
  });

  test('rejects an invalid checklist', () => {
    expect(
      addChecklistTask(null, 'New task').success
    ).toBe(false);
  });

  test('rejects an empty task name', () => {
    expect(
      addChecklistTask(sampleTasks, '').success
    ).toBe(false);
  });

  test('does not mutate the original checklist', () => {
    addChecklistTask(sampleTasks, 'New task');

    expect(sampleTasks).toHaveLength(2);
  });

  test('prevents exceeding the task limit', () => {
    const tasks = Array.from(
      { length: 100 },
      (_, index) => ({
        id: `task-${index + 1}`,
        title: `Task ${index + 1}`,
        completed: false
      })
    );

    expect(
      addChecklistTask(tasks, 'Extra task').success
    ).toBe(false);
  });
});

describe('Checklist task updates', () => {
  test('updates a task title', () => {
    const result = updateChecklistTask(
      sampleTasks,
      'task-2',
      {
        title: ' Confirm final menu '
      }
    );

    expect(result.success).toBe(true);

    expect(result.tasks[1]).toEqual({
      id: 'task-2',
      title: 'Confirm final menu',
      completed: false
    });
  });

  test('marks a task as completed', () => {
    const result = updateChecklistTask(
      sampleTasks,
      'task-2',
      {
        completed: true
      }
    );

    expect(result.success).toBe(true);
    expect(result.tasks[1].completed).toBe(true);
  });

  test('reopens a completed task', () => {
    const result = updateChecklistTask(
      sampleTasks,
      'task-1',
      {
        completed: false
      }
    );

    expect(result.success).toBe(true);
    expect(result.tasks[0].completed).toBe(false);
  });

  test('updates a title and completion status together', () => {
    const result = updateChecklistTask(
      sampleTasks,
      'task-2',
      {
        title: 'Menu confirmed',
        completed: true
      }
    );

    expect(result.tasks[1]).toEqual({
      id: 'task-2',
      title: 'Menu confirmed',
      completed: true
    });
  });

  test('rejects an unknown task identifier', () => {
    expect(
      updateChecklistTask(
        sampleTasks,
        'missing-task',
        { completed: true }
      ).success
    ).toBe(false);
  });

  test('rejects an invalid replacement title', () => {
    expect(
      updateChecklistTask(
        sampleTasks,
        'task-1',
        { title: '' }
      ).success
    ).toBe(false);
  });

  test('rejects an invalid completion status', () => {
    expect(
      updateChecklistTask(
        sampleTasks,
        'task-1',
        { completed: 'true' }
      ).success
    ).toBe(false);
  });

  test('does not modify the original task', () => {
    updateChecklistTask(
      sampleTasks,
      'task-2',
      { completed: true }
    );

    expect(sampleTasks[1].completed).toBe(false);
  });
});

describe('Checklist task removal', () => {
  test('removes only the requested task', () => {
    const result = removeChecklistTask(
      sampleTasks,
      'task-1'
    );

    expect(result.success).toBe(true);

    expect(result.tasks).toEqual([
      sampleTasks[1]
    ]);
  });

  test('rejects an unknown task identifier', () => {
    expect(
      removeChecklistTask(
        sampleTasks,
        'missing-task'
      ).success
    ).toBe(false);
  });

  test('preserves the original checklist', () => {
    removeChecklistTask(sampleTasks, 'task-1');

    expect(sampleTasks).toHaveLength(2);
  });
});

describe('Checklist progress calculations', () => {
  test('calculates progress for an empty checklist', () => {
    expect(
      getCustomChecklistSummary([])
    ).toEqual({
      totalCount: 0,
      completedCount: 0,
      pendingCount: 0,
      progress: 0,
      isComplete: false
    });
  });

  test('calculates partially completed progress', () => {
    expect(
      getCustomChecklistSummary(sampleTasks)
    ).toEqual({
      totalCount: 2,
      completedCount: 1,
      pendingCount: 1,
      progress: 50,
      isComplete: false
    });
  });

  test('identifies a completed checklist', () => {
    const tasks = sampleTasks.map((task) => ({
      ...task,
      completed: true
    }));

    expect(
      getCustomChecklistSummary(tasks)
    ).toEqual({
      totalCount: 2,
      completedCount: 2,
      pendingCount: 0,
      progress: 100,
      isComplete: true
    });
  });

  test('handles invalid checklist information', () => {
    expect(
      getCustomChecklistSummary(null).progress
    ).toBe(0);
  });
});

describe('Event checklist persistence', () => {
  test('loads an empty checklist for a new event', () => {
    expect(
      loadEventChecklist('event-1')
    ).toEqual({
      success: true,
      tasks: []
    });
  });

  test('saves and restores checklist tasks', () => {
    expect(
      saveEventChecklist('event-1', sampleTasks).success
    ).toBe(true);

    expect(
      loadEventChecklist('event-1')
    ).toEqual({
      success: true,
      tasks: sampleTasks
    });
  });

  test('preserves separate checklists for different events', () => {
    saveEventChecklist('event-1', sampleTasks);

    const otherTasks = [
      {
        id: 'task-1',
        title: 'Book entertainment',
        completed: false
      }
    ];

    saveEventChecklist('event-2', otherTasks);

    expect(
      loadEventChecklist('event-1').tasks
    ).toEqual(sampleTasks);

    expect(
      loadEventChecklist('event-2').tasks
    ).toEqual(otherTasks);
  });

  test('saves updated completion information', () => {
    saveEventChecklist('event-1', sampleTasks);

    const updated = updateChecklistTask(
      loadEventChecklist('event-1').tasks,
      'task-2',
      { completed: true }
    );

    saveEventChecklist('event-1', updated.tasks);

    expect(
      loadEventChecklist('event-1').tasks[1].completed
    ).toBe(true);
  });

  test('rejects an invalid event identifier', () => {
    expect(
      loadEventChecklist('').success
    ).toBe(false);

    expect(
      saveEventChecklist('', sampleTasks).success
    ).toBe(false);
  });

  test('rejects duplicate task identifiers', () => {
    const tasks = [
      sampleTasks[0],
      sampleTasks[0]
    ];

    expect(
      saveEventChecklist('event-1', tasks).success
    ).toBe(false);
  });

  test('handles corrupted stored JSON', () => {
    localStorage.setItem(
      'gather.event-dashboard.checklist.v1.event-1',
      'invalid-json'
    );

    expect(
      loadEventChecklist('event-1').success
    ).toBe(false);
  });

  test('rejects an unsupported storage version', () => {
    localStorage.setItem(
      'gather.event-dashboard.checklist.v1.event-1',
      JSON.stringify({
        version: 999,
        tasks: sampleTasks
      })
    );

    expect(
      loadEventChecklist('event-1').success
    ).toBe(false);
  });

  test('handles unavailable storage when saving', () => {
    jest
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementationOnce(() => {
        throw new Error('Storage unavailable');
      });

    expect(
      saveEventChecklist('event-1', sampleTasks).success
    ).toBe(false);
  });

  test('handles unavailable storage when loading', () => {
    jest
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementationOnce(() => {
        throw new Error('Storage unavailable');
      });

    expect(
      loadEventChecklist('event-1').success
    ).toBe(false);
  });
});