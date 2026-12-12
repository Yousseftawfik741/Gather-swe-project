CREATE UNIQUE INDEX "Payment_one_active_per_booking_key"
ON "Payment" ("bookingId")
WHERE "status" IN ('PENDING', 'SUCCEEDED');