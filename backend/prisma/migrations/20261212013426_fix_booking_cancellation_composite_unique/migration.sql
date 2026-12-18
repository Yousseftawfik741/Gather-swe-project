CREATE UNIQUE INDEX "BookingCancellation_eventChangeRequestId_bookingId_key"
ON "BookingCancellation"("eventChangeRequestId", "bookingId");