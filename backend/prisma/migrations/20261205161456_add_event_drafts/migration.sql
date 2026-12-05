CREATE TABLE "EventDraft" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "type" "EventType",
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "timeZone" TEXT,
    "city" TEXT,
    "address" TEXT,
    "guestCount" INTEGER,
    "plannedBudget" DECIMAL(12,2),
    "estimatedCost" DECIMAL(12,2),
    "currency" VARCHAR(3) NOT NULL DEFAULT 'EGP',
    "externalVenueName" TEXT,
    "externalVenueAddress" TEXT,
    "externalVenueCity" TEXT,
    "completedEventId" UUID,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventDraft_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EventDraft_completedEventId_key"
ON "EventDraft"("completedEventId");

CREATE INDEX "EventDraft_ownerId_updatedAt_idx"
ON "EventDraft"("ownerId", "updatedAt");

ALTER TABLE "EventDraft"
ADD CONSTRAINT "EventDraft_ownerId_fkey"
FOREIGN KEY ("ownerId") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EventDraft"
ADD CONSTRAINT "EventDraft_completedEventId_fkey"
FOREIGN KEY ("completedEventId") REFERENCES "Event"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;