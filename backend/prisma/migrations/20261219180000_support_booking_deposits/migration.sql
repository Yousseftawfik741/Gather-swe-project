BEGIN;

CREATE UNIQUE INDEX "Payment_one_pending_per_booking_key"
ON "Payment" ("bookingId")
WHERE "status" = 'PENDING';

CREATE UNIQUE INDEX "Payment_one_succeeded_type_per_booking_key"
ON "Payment" ("bookingId", "type")
WHERE "status" = 'SUCCEEDED';

DROP INDEX "Payment_one_active_per_booking_key";

COMMIT;
