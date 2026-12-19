BEGIN;

CREATE TYPE "GuestRsvpStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

ALTER TABLE "Event" ADD COLUMN "guestCount" INTEGER;
ALTER TABLE "Event" ADD CONSTRAINT "Event_guestCount_nonnegative" CHECK ("guestCount" IS NULL OR "guestCount" >= 0);

UPDATE "Event" e
SET "guestCount" = d."guestCount"
FROM "EventDraft" d
WHERE d."completedEventId" = e."id" AND d."guestCount" IS NOT NULL;

CREATE TABLE "EventPlanningDetails" (
  "id" UUID NOT NULL,
  "eventId" UUID,
  "eventDraftId" UUID,
  "originDraftId" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EventPlanningDetails_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GuestGroup" (
  "id" UUID NOT NULL,
  "planningDetailsId" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "archivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GuestGroup_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EventGuest" (
  "id" UUID NOT NULL,
  "planningDetailsId" UUID NOT NULL,
  "groupId" UUID,
  "name" VARCHAR(200) NOT NULL,
  "email" VARCHAR(254),
  "phone" VARCHAR(40),
  "rsvpStatus" "GuestRsvpStatus" NOT NULL DEFAULT 'PENDING',
  "archivedAt" TIMESTAMP(3),
  "qrTokenHash" VARCHAR(64),
  "qrIssuedAt" TIMESTAMP(3),
  "qrExpiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EventGuest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GuestInvitation" (
  "id" UUID NOT NULL,
  "guestId" UUID NOT NULL,
  "issuedById" UUID NOT NULL,
  "tokenHash" VARCHAR(64) NOT NULL,
  "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "respondedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GuestInvitation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GuestCheckIn" (
  "id" UUID NOT NULL,
  "guestId" UUID NOT NULL,
  "recordedById" UUID NOT NULL,
  "checkedInAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GuestCheckIn_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EventChecklistTask" (
  "id" UUID NOT NULL,
  "planningDetailsId" UUID NOT NULL,
  "templateKey" VARCHAR(100),
  "title" VARCHAR(200) NOT NULL,
  "description" VARCHAR(1000),
  "dueAt" TIMESTAMP(3),
  "position" INTEGER NOT NULL DEFAULT 0,
  "completedAt" TIMESTAMP(3),
  "archivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EventChecklistTask_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EventPlanningDetails_eventId_key" ON "EventPlanningDetails"("eventId");
CREATE UNIQUE INDEX "EventPlanningDetails_eventDraftId_key" ON "EventPlanningDetails"("eventDraftId");
CREATE UNIQUE INDEX "EventPlanningDetails_originDraftId_key" ON "EventPlanningDetails"("originDraftId");
CREATE UNIQUE INDEX "GuestGroup_id_planningDetailsId_key" ON "GuestGroup"("id", "planningDetailsId");
CREATE INDEX "GuestGroup_planningDetailsId_archivedAt_idx" ON "GuestGroup"("planningDetailsId", "archivedAt");
CREATE UNIQUE INDEX "EventGuest_qrTokenHash_key" ON "EventGuest"("qrTokenHash");
CREATE INDEX "EventGuest_planningDetailsId_archivedAt_rsvpStatus_idx" ON "EventGuest"("planningDetailsId", "archivedAt", "rsvpStatus");
CREATE INDEX "EventGuest_groupId_planningDetailsId_idx" ON "EventGuest"("groupId", "planningDetailsId");
CREATE UNIQUE INDEX "GuestInvitation_tokenHash_key" ON "GuestInvitation"("tokenHash");
CREATE INDEX "GuestInvitation_guestId_createdAt_idx" ON "GuestInvitation"("guestId", "createdAt");
CREATE INDEX "GuestInvitation_status_expiresAt_idx" ON "GuestInvitation"("status", "expiresAt");
CREATE UNIQUE INDEX "GuestCheckIn_guestId_key" ON "GuestCheckIn"("guestId");
CREATE INDEX "GuestCheckIn_recordedById_checkedInAt_idx" ON "GuestCheckIn"("recordedById", "checkedInAt");
CREATE UNIQUE INDEX "EventChecklistTask_planningDetailsId_templateKey_key" ON "EventChecklistTask"("planningDetailsId", "templateKey");
CREATE INDEX "EventChecklistTask_planningDetailsId_archivedAt_position_idx" ON "EventChecklistTask"("planningDetailsId", "archivedAt", "position");

ALTER TABLE "EventPlanningDetails" ADD CONSTRAINT "EventPlanningDetails_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EventPlanningDetails" ADD CONSTRAINT "EventPlanningDetails_eventDraftId_fkey" FOREIGN KEY ("eventDraftId") REFERENCES "EventDraft"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EventPlanningDetails" ADD CONSTRAINT "EventPlanningDetails_originDraftId_fkey" FOREIGN KEY ("originDraftId") REFERENCES "EventDraft"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "GuestGroup" ADD CONSTRAINT "GuestGroup_planningDetailsId_fkey" FOREIGN KEY ("planningDetailsId") REFERENCES "EventPlanningDetails"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EventGuest" ADD CONSTRAINT "EventGuest_planningDetailsId_fkey" FOREIGN KEY ("planningDetailsId") REFERENCES "EventPlanningDetails"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EventGuest" ADD CONSTRAINT "EventGuest_groupId_planningDetailsId_fkey" FOREIGN KEY ("groupId", "planningDetailsId") REFERENCES "GuestGroup"("id", "planningDetailsId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "GuestInvitation" ADD CONSTRAINT "GuestInvitation_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "EventGuest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "GuestInvitation" ADD CONSTRAINT "GuestInvitation_issuedById_fkey" FOREIGN KEY ("issuedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "GuestCheckIn" ADD CONSTRAINT "GuestCheckIn_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "EventGuest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "GuestCheckIn" ADD CONSTRAINT "GuestCheckIn_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EventChecklistTask" ADD CONSTRAINT "EventChecklistTask_planningDetailsId_fkey" FOREIGN KEY ("planningDetailsId") REFERENCES "EventPlanningDetails"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EventPlanningDetails" ADD CONSTRAINT "EventPlanningDetails_one_parent" CHECK (num_nonnulls("eventId", "eventDraftId") = 1);
ALTER TABLE "EventPlanningDetails" ADD CONSTRAINT "EventPlanningDetails_draft_origin" CHECK ("eventDraftId" IS NULL OR "eventDraftId" IS NOT DISTINCT FROM "originDraftId");
ALTER TABLE "GuestGroup" ADD CONSTRAINT "GuestGroup_name_nonblank" CHECK (length(btrim("name")) > 0);
ALTER TABLE "EventGuest" ADD CONSTRAINT "EventGuest_name_nonblank" CHECK (length(btrim("name")) > 0);
ALTER TABLE "EventGuest" ADD CONSTRAINT "EventGuest_contact_nonblank" CHECK (("email" IS NULL OR length(btrim("email")) > 0) AND ("phone" IS NULL OR length(btrim("phone")) > 0));
ALTER TABLE "EventGuest" ADD CONSTRAINT "EventGuest_qr_state" CHECK (
  ("qrTokenHash" IS NULL AND "qrIssuedAt" IS NULL AND "qrExpiresAt" IS NULL)
  OR ("qrTokenHash" IS NOT NULL AND "qrIssuedAt" IS NOT NULL AND "qrExpiresAt" IS NOT NULL
      AND "qrTokenHash" ~ '^[0-9a-f]{64}$' AND "qrExpiresAt" > "qrIssuedAt"
      AND "archivedAt" IS NULL AND "rsvpStatus" = 'ACCEPTED')
);
ALTER TABLE "GuestInvitation" ADD CONSTRAINT "GuestInvitation_token_hash" CHECK ("tokenHash" ~ '^[0-9a-f]{64}$');
ALTER TABLE "GuestInvitation" ADD CONSTRAINT "GuestInvitation_expiry" CHECK ("expiresAt" > "createdAt");
ALTER TABLE "GuestInvitation" ADD CONSTRAINT "GuestInvitation_response_state" CHECK (
  ("status" IN ('ACCEPTED', 'DECLINED') AND "respondedAt" IS NOT NULL
    AND "respondedAt" >= "createdAt" AND "respondedAt" <= "expiresAt" AND "revokedAt" IS NULL)
  OR ("status" = 'REVOKED' AND "revokedAt" IS NOT NULL AND "revokedAt" >= "createdAt" AND "respondedAt" IS NULL)
  OR ("status" IN ('PENDING', 'EXPIRED') AND "respondedAt" IS NULL AND "revokedAt" IS NULL)
);
ALTER TABLE "EventChecklistTask" ADD CONSTRAINT "EventChecklistTask_title_nonblank" CHECK (length(btrim("title")) > 0);
ALTER TABLE "EventChecklistTask" ADD CONSTRAINT "EventChecklistTask_position_nonnegative" CHECK ("position" >= 0);
ALTER TABLE "EventChecklistTask" ADD CONSTRAINT "EventChecklistTask_completion_timestamp" CHECK ("completedAt" IS NULL OR "completedAt" >= "createdAt");

CREATE UNIQUE INDEX "GuestGroup_one_active_name_per_list"
  ON "GuestGroup" ("planningDetailsId", lower(btrim("name")))
  WHERE "archivedAt" IS NULL;
CREATE UNIQUE INDEX "GuestInvitation_one_pending_per_guest"
  ON "GuestInvitation" ("guestId")
  WHERE "status" = 'PENDING';

COMMIT;
