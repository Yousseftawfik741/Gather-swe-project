CREATE TYPE "PaymentStatus" AS ENUM (
    'PENDING',
    'SUCCEEDED',
    'FAILED',
    'CANCELLED'
);

CREATE TYPE "PaymentType" AS ENUM (
    'FULL',
    'DEPOSIT'
);

CREATE TABLE "Payment" (
    "id" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "type" "PaymentType" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "provider" VARCHAR(30) NOT NULL DEFAULT 'PAYMOB',
    "providerIntentionId" TEXT,
    "providerTransactionId" TEXT,
    "idempotencyKey" TEXT,
    "failureReason" TEXT,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Payment_providerIntentionId_key"
ON "Payment"("providerIntentionId");

CREATE UNIQUE INDEX "Payment_providerTransactionId_key"
ON "Payment"("providerTransactionId");

CREATE UNIQUE INDEX "Payment_idempotencyKey_key"
ON "Payment"("idempotencyKey");

CREATE INDEX "Payment_bookingId_status_idx"
ON "Payment"("bookingId", "status");

CREATE INDEX "Payment_status_createdAt_idx"
ON "Payment"("status", "createdAt");

ALTER TABLE "Payment"
ADD CONSTRAINT "Payment_bookingId_fkey"
FOREIGN KEY ("bookingId")
REFERENCES "Booking"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
