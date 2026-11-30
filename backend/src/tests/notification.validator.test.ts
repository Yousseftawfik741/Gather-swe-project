import assert from "node:assert/strict";
import { test } from "node:test";
import {
  notificationIdSchema,
  notificationQuerySchema
} from "../validators/notification.validator";

test("accepts a valid notification ID", () => {
  assert.equal(
    notificationIdSchema.safeParse(
      "550e8400-e29b-41d4-a716-446655440000"
    ).success,
    true
  );
});

test("rejects an invalid notification ID", () => {
  assert.equal(
    notificationIdSchema.safeParse("invalid-id").success,
    false
  );
});

test("applies default pagination", () => {
  assert.deepEqual(notificationQuerySchema.parse({}), {
    page: 1,
    limit: 20
  });
});

test("accepts valid pagination", () => {
  assert.deepEqual(
    notificationQuerySchema.parse({
      page: "2",
      limit: "10"
    }),
    { page: 2, limit: 10 }
  );
});

test("rejects an invalid page", () => {
  assert.equal(
    notificationQuerySchema.safeParse({ page: "0" }).success,
    false
  );
});

test("rejects a limit greater than 100", () => {
  assert.equal(
    notificationQuerySchema.safeParse({ limit: "101" }).success,
    false
  );
});

test("rejects a negative limit", () => {
  assert.equal(
    notificationQuerySchema.safeParse({ limit: "-1" }).success,
    false
  );
});

test("rejects fractional pagination", () => {
  assert.equal(
    notificationQuerySchema.safeParse({ page: "1.5" }).success,
    false
  );
});

test("accepts the read filter", () => {
  assert.equal(
    notificationQuerySchema.parse({ isRead: "true" }).isRead,
    true
  );
});

test("accepts the unread filter", () => {
  assert.equal(
    notificationQuerySchema.parse({ isRead: "false" }).isRead,
    false
  );
});

test("rejects an invalid read filter", () => {
  assert.equal(
    notificationQuerySchema.safeParse({ isRead: "yes" }).success,
    false
  );
});

test("rejects unexpected query parameters", () => {
  assert.equal(
    notificationQuerySchema.safeParse({
      userId: "another-user"
    }).success,
    false
  );
});