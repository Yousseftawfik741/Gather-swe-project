import assert from "node:assert/strict";
import { test } from "node:test";
import {
  notificationMessages,
  getNotificationMessage
} from "../utils/notification.messages";

test("provides all six notification types", () => {
  assert.equal(Object.keys(notificationMessages).length, 6);
});

test("provides a booking request notification", () => {
  assert.equal(
    getNotificationMessage("BOOKING_REQUESTED").title,
    "New booking request"
  );
});

test("provides a booking confirmation notification", () => {
  assert.equal(
    getNotificationMessage("BOOKING_CONFIRMED").title,
    "Booking confirmed"
  );
});

test("provides a booking rejection notification", () => {
  assert.equal(
    getNotificationMessage("BOOKING_REJECTED").title,
    "Booking rejected"
  );
});

test("provides a cancellation request notification", () => {
  assert.equal(
    getNotificationMessage("CANCELLATION_REQUESTED").title,
    "New cancellation request"
  );
});

test("provides a cancellation approval notification", () => {
  assert.equal(
    getNotificationMessage("CANCELLATION_APPROVED").title,
    "Cancellation approved"
  );
});

test("provides a cancellation rejection notification", () => {
  assert.equal(
    getNotificationMessage("CANCELLATION_REJECTED").title,
    "Cancellation rejected"
  );
});

test("all notifications have non-empty titles and messages", () => {
  for (const notification of Object.values(notificationMessages)) {
    assert.ok(notification.title.trim().length > 0);
    assert.ok(notification.message.trim().length > 0);
  }
});