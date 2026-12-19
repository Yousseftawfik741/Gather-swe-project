BEGIN;

LOCK TABLE "Event", "EventDraft", "Booking", "Payment" IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Booking" WHERE "currency" !~ '^[A-Z]{3}$')
     OR EXISTS (SELECT 1 FROM "EventDraft" WHERE "currency" !~ '^[A-Z]{3}$')
     OR EXISTS (SELECT 1 FROM "Payment" WHERE "currency" !~ '^[A-Z]{3}$') THEN
    RAISE EXCEPTION 'Malformed legacy currency: review before migration';
  END IF;
  IF EXISTS (
    SELECT 1 FROM "Booking" GROUP BY "eventId" HAVING COUNT(DISTINCT "currency") > 1
  ) THEN
    RAISE EXCEPTION 'Mixed legacy booking currencies per event: manual review required; no conversion';
  END IF;
  IF EXISTS (
    SELECT 1 FROM "Payment" p JOIN "Booking" b ON b."id" = p."bookingId"
    WHERE p."currency" <> b."currency"
  ) THEN
    RAISE EXCEPTION 'Legacy payment and booking currencies disagree: manual review required';
  END IF;
  IF EXISTS (
    SELECT 1 FROM "EventDraft" d JOIN "Booking" b ON b."eventId" = d."completedEventId"
    WHERE d."currency" <> b."currency"
  ) THEN
    RAISE EXCEPTION 'Completed draft and booking currencies disagree: manual review required';
  END IF;
END $$;

ALTER TABLE "Event" ADD COLUMN "plannedBudget" DECIMAL(12,2), ADD COLUMN "currency" VARCHAR(3) NOT NULL DEFAULT 'EGP';

UPDATE "Event" e
SET "currency" = COALESCE(
  (SELECT MIN(b."currency") FROM "Booking" b WHERE b."eventId" = e."id"),
  (SELECT d."currency" FROM "EventDraft" d WHERE d."completedEventId" = e."id"),
  'EGP'
);

ALTER TABLE "Booking" ADD COLUMN "venuePackageId" UUID;

CREATE UNIQUE INDEX "Event_id_currency_key" ON "Event"("id", "currency");

CREATE UNIQUE INDEX "EventDraft_id_currency_key" ON "EventDraft"("id", "currency");

CREATE TYPE "EventSelectionStatus" AS ENUM ('SELECTED', 'SUBMITTED', 'REMOVED');

CREATE TYPE "ExpenseStatus" AS ENUM ('ACTIVE', 'VOIDED');

CREATE TYPE "ExpenseRefundStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED');

CREATE TABLE "VenuePackage" (
  "id" UUID NOT NULL,
  "venueId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "price" DECIMAL(12,2) NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'EGP',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "VenuePackage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VenuePackageService" (
  "venuePackageId" UUID NOT NULL,
  "servicePackageId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VenuePackageService_pkey" PRIMARY KEY ("venuePackageId", "servicePackageId")
);

CREATE TABLE "EventSelection" (
  "id" UUID NOT NULL,
  "eventId" UUID,
  "eventDraftId" UUID,
  "venueId" UUID,
  "venuePackageId" UUID,
  "servicePackageId" UUID,
  "estimatedPrice" DECIMAL(12,2) NOT NULL,
  "currency" VARCHAR(3) NOT NULL,
  "scheduledAt" TIMESTAMP(3),
  "originDraftId" UUID,
  "rebookedFromSelectionId" UUID,
  "supersededAt" TIMESTAMP(3),
  "bookingId" UUID,
  "status" "EventSelectionStatus" NOT NULL DEFAULT 'SELECTED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EventSelection_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingIncludedService" (
  "id" UUID NOT NULL,
  "bookingId" UUID NOT NULL,
  "servicePackageId" UUID NOT NULL,
  "serviceName" TEXT NOT NULL,
  "servicePackageName" TEXT NOT NULL,
  "startAt" TIMESTAMP(3) NOT NULL,
  "endAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BookingIncludedService_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Expense" (
  "id" UUID NOT NULL,
  "eventId" UUID NOT NULL,
  "createdById" UUID NOT NULL,
  "category" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "currency" VARCHAR(3) NOT NULL,
  "incurredAt" TIMESTAMP(3),
  "status" "ExpenseStatus" NOT NULL DEFAULT 'ACTIVE',
  "voidedAt" TIMESTAMP(3),
  "voidedById" UUID,
  "voidReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExpensePayment" (
  "id" UUID NOT NULL,
  "expenseId" UUID NOT NULL,
  "recordedById" UUID NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "paidAt" TIMESTAMP(3) NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ExpensePayment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExpenseRefund" (
  "id" UUID NOT NULL,
  "expensePaymentId" UUID NOT NULL,
  "recordedById" UUID NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "reason" TEXT NOT NULL,
  "status" "ExpenseRefundStatus" NOT NULL DEFAULT 'PENDING',
  "refundedAt" TIMESTAMP(3),
  "idempotencyKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ExpenseRefund_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExpensePaymentAdjustment" (
  "id" UUID NOT NULL,
  "expensePaymentId" UUID NOT NULL,
  "recordedById" UUID NOT NULL,
  "amountDelta" DECIMAL(12,2) NOT NULL,
  "reason" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ExpensePaymentAdjustment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "VenuePackage_id_venueId_key" ON "VenuePackage"("id", "venueId");

CREATE INDEX "VenuePackage_venueId_isActive_idx" ON "VenuePackage"("venueId", "isActive");

CREATE INDEX "VenuePackageService_servicePackageId_idx" ON "VenuePackageService"("servicePackageId");

CREATE UNIQUE INDEX "EventSelection_bookingId_key" ON "EventSelection"("bookingId");

CREATE INDEX "EventSelection_eventId_status_idx" ON "EventSelection"("eventId", "status");

CREATE INDEX "EventSelection_eventDraftId_status_idx" ON "EventSelection"("eventDraftId", "status");

CREATE INDEX "EventSelection_originDraftId_idx" ON "EventSelection"("originDraftId");

CREATE INDEX "EventSelection_rebookedFromSelectionId_idx" ON "EventSelection"("rebookedFromSelectionId");

CREATE UNIQUE INDEX "EventSelection_id_eventId_key" ON "EventSelection"("id", "eventId");

CREATE INDEX "EventSelection_venueId_idx" ON "EventSelection"("venueId");

CREATE INDEX "EventSelection_venuePackageId_idx" ON "EventSelection"("venuePackageId");

CREATE INDEX "EventSelection_servicePackageId_idx" ON "EventSelection"("servicePackageId");

CREATE UNIQUE INDEX "BookingIncludedService_bookingId_servicePackageId_key" ON "BookingIncludedService"("bookingId", "servicePackageId");

CREATE INDEX "BookingIncludedService_servicePackageId_startAt_endAt_idx" ON "BookingIncludedService"("servicePackageId", "startAt", "endAt");

CREATE INDEX "Expense_eventId_status_idx" ON "Expense"("eventId", "status");

CREATE INDEX "Expense_createdById_idx" ON "Expense"("createdById");

CREATE UNIQUE INDEX "ExpensePayment_expenseId_idempotencyKey_key" ON "ExpensePayment"("expenseId", "idempotencyKey");

CREATE INDEX "ExpensePayment_expenseId_paidAt_idx" ON "ExpensePayment"("expenseId", "paidAt");

CREATE UNIQUE INDEX "ExpenseRefund_expensePaymentId_idempotencyKey_key" ON "ExpenseRefund"("expensePaymentId", "idempotencyKey");

CREATE INDEX "ExpenseRefund_expensePaymentId_status_idx" ON "ExpenseRefund"("expensePaymentId", "status");

CREATE UNIQUE INDEX "ExpensePaymentAdjustment_expensePaymentId_idempotencyKey_key" ON "ExpensePaymentAdjustment"("expensePaymentId", "idempotencyKey");

CREATE INDEX "ExpensePaymentAdjustment_expensePaymentId_createdAt_idx" ON "ExpensePaymentAdjustment"("expensePaymentId", "createdAt");

ALTER TABLE "VenuePackage" ADD CONSTRAINT "VenuePackage_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "VenuePackageService" ADD CONSTRAINT "VenuePackageService_venuePackageId_fkey" FOREIGN KEY ("venuePackageId") REFERENCES "VenuePackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "VenuePackageService" ADD CONSTRAINT "VenuePackageService_servicePackageId_fkey" FOREIGN KEY ("servicePackageId") REFERENCES "ServicePackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_eventDraftId_fkey" FOREIGN KEY ("eventDraftId") REFERENCES "EventDraft"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_originDraftId_fkey" FOREIGN KEY ("originDraftId") REFERENCES "EventDraft"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_rebookedFromSelectionId_fkey" FOREIGN KEY ("rebookedFromSelectionId") REFERENCES "EventSelection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_venuePackageId_fkey" FOREIGN KEY ("venuePackageId") REFERENCES "VenuePackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_servicePackageId_fkey" FOREIGN KEY ("servicePackageId") REFERENCES "ServicePackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "BookingIncludedService" ADD CONSTRAINT "BookingIncludedService_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "BookingIncludedService" ADD CONSTRAINT "BookingIncludedService_servicePackageId_fkey" FOREIGN KEY ("servicePackageId") REFERENCES "ServicePackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Expense" ADD CONSTRAINT "Expense_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Expense" ADD CONSTRAINT "Expense_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Expense" ADD CONSTRAINT "Expense_voidedById_fkey" FOREIGN KEY ("voidedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExpensePayment" ADD CONSTRAINT "ExpensePayment_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExpensePayment" ADD CONSTRAINT "ExpensePayment_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExpenseRefund" ADD CONSTRAINT "ExpenseRefund_expensePaymentId_fkey" FOREIGN KEY ("expensePaymentId") REFERENCES "ExpensePayment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExpenseRefund" ADD CONSTRAINT "ExpenseRefund_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExpensePaymentAdjustment" ADD CONSTRAINT "ExpensePaymentAdjustment_expensePaymentId_fkey" FOREIGN KEY ("expensePaymentId") REFERENCES "ExpensePayment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExpensePaymentAdjustment" ADD CONSTRAINT "ExpensePaymentAdjustment_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Booking" ADD CONSTRAINT "Booking_venuePackageId_venueId_fkey" FOREIGN KEY ("venuePackageId", "venueId") REFERENCES "VenuePackage"("id", "venueId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Event" ADD CONSTRAINT "Event_plannedBudget_nonnegative" CHECK ("plannedBudget" IS NULL OR "plannedBudget" >= 0);

ALTER TABLE "Booking" ADD CONSTRAINT "Booking_package_requires_venue" CHECK ("venuePackageId" IS NULL OR ("venueId" IS NOT NULL AND "servicePackageId" IS NULL));

ALTER TABLE "VenuePackage" ADD CONSTRAINT "VenuePackage_price_nonnegative" CHECK ("price" >= 0);

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_one_parent" CHECK (num_nonnulls("eventId", "eventDraftId") = 1);

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_one_resource" CHECK (num_nonnulls("venueId", "venuePackageId", "servicePackageId") = 1);

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_submission_state" CHECK (
  ("status" = 'SUBMITTED' AND "eventId" IS NOT NULL AND "bookingId" IS NOT NULL AND "scheduledAt" IS NOT NULL)
  OR ("status" IN ('SELECTED', 'REMOVED') AND "bookingId" IS NULL)
);

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_draft_origin_required" CHECK ("eventDraftId" IS NULL OR ("originDraftId" IS NOT NULL AND "originDraftId" = "eventDraftId"));

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_superseded_state" CHECK ("supersededAt" IS NULL OR ("status" = 'SUBMITTED' AND "eventId" IS NOT NULL AND "bookingId" IS NOT NULL));

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_rebooking_state" CHECK ("rebookedFromSelectionId" IS NULL OR ("eventId" IS NOT NULL AND "rebookedFromSelectionId" <> "id"));

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_rebooking_same_event" FOREIGN KEY ("rebookedFromSelectionId", "eventId") REFERENCES "EventSelection"("id", "eventId") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_estimatedPrice_nonnegative" CHECK ("estimatedPrice" >= 0);

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_booking_same_event" FOREIGN KEY ("bookingId", "eventId") REFERENCES "Booking"("id", "eventId") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_event_currency" FOREIGN KEY ("eventId", "currency") REFERENCES "Event"("id", "currency") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "EventSelection" ADD CONSTRAINT "EventSelection_draft_currency" FOREIGN KEY ("eventDraftId", "currency") REFERENCES "EventDraft"("id", "currency") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "Expense" ADD CONSTRAINT "Expense_event_currency" FOREIGN KEY ("eventId", "currency") REFERENCES "Event"("id", "currency") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "Booking" ADD CONSTRAINT "Booking_event_currency" FOREIGN KEY ("eventId", "currency") REFERENCES "Event"("id", "currency") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "BookingIncludedService" ADD CONSTRAINT "BookingIncludedService_valid_interval" CHECK ("endAt" > "startAt");

ALTER TABLE "Expense" ADD CONSTRAINT "Expense_positive_amount" CHECK ("amount" > 0);

ALTER TABLE "Expense" ADD CONSTRAINT "Expense_void_state" CHECK (
  ("status" = 'ACTIVE' AND "voidedAt" IS NULL AND "voidedById" IS NULL AND "voidReason" IS NULL)
  OR ("status" = 'VOIDED' AND "voidedAt" IS NOT NULL AND "voidedById" IS NOT NULL AND "voidReason" IS NOT NULL AND length(btrim("voidReason")) > 0)
);

ALTER TABLE "ExpensePayment" ADD CONSTRAINT "ExpensePayment_positive_amount" CHECK ("amount" > 0);

ALTER TABLE "ExpenseRefund" ADD CONSTRAINT "ExpenseRefund_positive_amount" CHECK ("amount" > 0);

ALTER TABLE "ExpenseRefund" ADD CONSTRAINT "ExpenseRefund_date_state" CHECK (
  ("status" = 'SUCCEEDED' AND "refundedAt" IS NOT NULL)
  OR ("status" <> 'SUCCEEDED' AND "refundedAt" IS NULL)
);

ALTER TABLE "ExpensePaymentAdjustment" ADD CONSTRAINT "ExpensePaymentAdjustment_nonzero_delta" CHECK ("amountDelta" <> 0);

CREATE UNIQUE INDEX "EventSelection_active_event_venue_key" ON "EventSelection"("eventId", "venueId") WHERE "eventId" IS NOT NULL AND "venueId" IS NOT NULL AND "supersededAt" IS NULL AND "status" IN ('SELECTED', 'SUBMITTED');

CREATE UNIQUE INDEX "EventSelection_active_event_venue_package_key" ON "EventSelection"("eventId", "venuePackageId") WHERE "eventId" IS NOT NULL AND "venuePackageId" IS NOT NULL AND "supersededAt" IS NULL AND "status" IN ('SELECTED', 'SUBMITTED');

CREATE UNIQUE INDEX "EventSelection_active_event_service_package_key" ON "EventSelection"("eventId", "servicePackageId") WHERE "eventId" IS NOT NULL AND "servicePackageId" IS NOT NULL AND "supersededAt" IS NULL AND "status" IN ('SELECTED', 'SUBMITTED');

CREATE UNIQUE INDEX "EventSelection_active_draft_venue_key" ON "EventSelection"("eventDraftId", "venueId") WHERE "eventDraftId" IS NOT NULL AND "venueId" IS NOT NULL AND "supersededAt" IS NULL AND "status" IN ('SELECTED', 'SUBMITTED');

CREATE UNIQUE INDEX "EventSelection_active_draft_venue_package_key" ON "EventSelection"("eventDraftId", "venuePackageId") WHERE "eventDraftId" IS NOT NULL AND "venuePackageId" IS NOT NULL AND "supersededAt" IS NULL AND "status" IN ('SELECTED', 'SUBMITTED');

CREATE UNIQUE INDEX "EventSelection_active_draft_service_package_key" ON "EventSelection"("eventDraftId", "servicePackageId") WHERE "eventDraftId" IS NOT NULL AND "servicePackageId" IS NOT NULL AND "supersededAt" IS NULL AND "status" IN ('SELECTED', 'SUBMITTED');

CREATE UNIQUE INDEX "EventSelection_one_live_rebooking_key" ON "EventSelection"("rebookedFromSelectionId") WHERE "rebookedFromSelectionId" IS NOT NULL AND "status" IN ('SELECTED', 'SUBMITTED');

COMMIT;
