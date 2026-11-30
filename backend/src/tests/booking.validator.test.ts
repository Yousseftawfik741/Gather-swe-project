
import assert from "node:assert/strict";
import {
  bookingIdSchema,
  createBookingSchema,
  bookingStatusSchema,
  cancellationRequestSchema,
  cancellationResponseSchema
} from "../validators/booking.validator";

const validBooking = {
  eventId: "550e8400-e29b-41d4-a716-446655440000",
  venueId: "550e8400-e29b-41d4-a716-446655440001",
  scheduledAt: "2026-12-20T15:00:00+02:00"
};

assert.equal(createBookingSchema.safeParse(validBooking).success, true);
console.log("PASS: Valid venue booking");

assert.equal(
  createBookingSchema.safeParse({
    ...validBooking,
    venueId: undefined,
    servicePackageId: "550e8400-e29b-41d4-a716-446655440002"
  }).success,
  true
);
console.log("PASS: Valid service package booking");

assert.equal(
  createBookingSchema.safeParse({
    ...validBooking,
    venueId: undefined
  }).success,
  false
);
console.log("PASS: Reject booking without a resource");

assert.equal(
  createBookingSchema.safeParse({
    ...validBooking,
    servicePackageId: "550e8400-e29b-41d4-a716-446655440002"
  }).success,
  false
);
console.log("PASS: Reject booking with both resources");

assert.equal(
  createBookingSchema.safeParse({
    ...validBooking,
    eventId: "invalid"
  }).success,
  false
);
console.log("PASS: Reject invalid event ID");

assert.equal(
  createBookingSchema.safeParse({
    ...validBooking,
    scheduledAt: "invalid-date"
  }).success,
  false
);
console.log("PASS: Reject invalid scheduled date");

assert.equal(
  createBookingSchema.safeParse({
    ...validBooking,
    totalPrice: 5000
  }).success,
  false
);
console.log("PASS: Reject client-supplied price");

assert.equal(
  createBookingSchema.safeParse({
    ...validBooking,
    status: "CONFIRMED"
  }).success,
  false
);
console.log("PASS: Reject client-supplied status");

assert.equal(
  bookingIdSchema.safeParse(
    "550e8400-e29b-41d4-a716-446655440000"
  ).success,
  true
);
console.log("PASS: Accept valid booking UUID");

assert.equal(bookingIdSchema.safeParse("123").success, false);
console.log("PASS: Reject invalid booking UUID");

assert.equal(
  bookingStatusSchema.safeParse({ status: "CONFIRMED" }).success,
  true
);
console.log("PASS: Accept provider confirmation");

assert.equal(
  bookingStatusSchema.safeParse({ status: "REJECTED" }).success,
  true
);
console.log("PASS: Accept provider rejection");

assert.equal(
  bookingStatusSchema.safeParse({ status: "PENDING" }).success,
  false
);
console.log("PASS: Reject invalid booking decision");

assert.equal(
  cancellationRequestSchema.safeParse({
    reason: "Plans have changed"
  }).success,
  true
);
console.log("PASS: Accept cancellation request");

assert.equal(
  cancellationRequestSchema.safeParse({
    reason: ""
  }).success,
  false
);
console.log("PASS: Reject empty cancellation reason");

assert.equal(
  cancellationResponseSchema.safeParse({
    status: "PROVIDER_REJECTED",
    providerResponse: "Cancellation rejected"
  }).success,
  true
);
console.log("PASS: Accept provider cancellation rejection");

assert.equal(
  cancellationResponseSchema.safeParse({
    status: "COMPLETED"
  }).success,
  true
);
console.log("PASS: Accept completed cancellation");

assert.equal(
  cancellationResponseSchema.safeParse({
    status: "INVALID"
  }).success,
  false
);
console.log("PASS: Reject invalid cancellation status");

assert.equal(
  cancellationResponseSchema.safeParse({
    status: "COMPLETED",
    finalCancellationFee: 500
  }).success,
  false
);
console.log("PASS: Reject client-supplied cancellation fee");

console.log("All 19 booking validation tests passed!");
