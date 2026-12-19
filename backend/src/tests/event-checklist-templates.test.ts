import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CHECKLIST_EVENT_TYPES,
  getChecklistDefaults,
  getChecklistProgress,
  getMissingChecklistDefaults
} from "../utils/event-checklist-templates";

test("supports every backend event type with stable unique keys and bounded fields", () => {
  assert.deepEqual(CHECKLIST_EVENT_TYPES, [
    "WEDDING", "BIRTHDAY", "ENGAGEMENT", "BUSINESS", "CONFERENCE", "GRADUATION", "OTHER"
  ]);

  for (const type of CHECKLIST_EVENT_TYPES) {
    const tasks = getChecklistDefaults(type);
    assert.ok(tasks.length >= 7);
    assert.equal(new Set(tasks.map(task => task.templateKey)).size, tasks.length);
    tasks.forEach((task, index) => {
      assert.ok(task.templateKey.length <= 100);
      assert.ok(task.title.length > 0 && task.title.length <= 200);
      assert.equal(task.position, index * 10);
      assert.equal(task.dueAt, null);
    });
    assert.deepEqual(tasks, getChecklistDefaults(type));
  }
});

test("provides occasion-specific tasks and common tasks for an untyped draft", () => {
  assert.ok(getChecklistDefaults("WEDDING").some(task => task.templateKey === "wedding.ceremony"));
  assert.ok(getChecklistDefaults("CONFERENCE").some(task => task.templateKey === "conference.speakers"));
  assert.deepEqual(getChecklistDefaults(null), getChecklistDefaults("OTHER"));
  assert.deepEqual(getChecklistDefaults(undefined), getChecklistDefaults(null));
});

test("returns independent task copies on every call", () => {
  const result = getChecklistDefaults("WEDDING");
  result[0].title = "Changed";
  assert.notEqual(getChecklistDefaults("WEDDING")[0].title, "Changed");
});

test("rejects invalid event type instead of selecting a wrong template", () => {
  assert.throws(() => getChecklistDefaults("INVALID" as never), /Unsupported event type/);
});

test("existing and archived default keys prevent duplicate initialization", () => {
  const tasks = getChecklistDefaults("BIRTHDAY");
  const allKeys = tasks.map(task => task.templateKey);
  assert.deepEqual(getMissingChecklistDefaults("BIRTHDAY", allKeys), []);
  const [first, ...rest] = allKeys;
  assert.deepEqual(getMissingChecklistDefaults("BIRTHDAY", [first, null, first]), tasks.filter(task => rest.includes(task.templateKey)));
});

test("explicit initialization after type selection only adds missing occasion tasks", () => {
  const existing = getChecklistDefaults(null).map(task => task.templateKey);
  const missing = getMissingChecklistDefaults("GRADUATION", existing);
  assert.ok(missing.length > 0);
  assert.ok(missing.every(task => task.templateKey.startsWith("graduation.")));
});

test("returns zero progress for an empty or entirely archived checklist", () => {
  const expected = { total: 0, completed: 0, remaining: 0, percentage: 0 };
  assert.deepEqual(getChecklistProgress([]), expected);
  assert.deepEqual(getChecklistProgress([{ completedAt: new Date(), archivedAt: new Date() }]), expected);
});

test("counts only active tasks and rounds progress to a whole percentage", () => {
  const now = new Date();
  assert.deepEqual(getChecklistProgress([
    { completedAt: now, archivedAt: null },
    { completedAt: null, archivedAt: null },
    { completedAt: null, archivedAt: null },
    { completedAt: now, archivedAt: now }
  ]), { total: 3, completed: 1, remaining: 2, percentage: 33 });
  assert.deepEqual(getChecklistProgress([{ completedAt: now, archivedAt: null }]), {
    total: 1, completed: 1, remaining: 0, percentage: 100
  });
});
