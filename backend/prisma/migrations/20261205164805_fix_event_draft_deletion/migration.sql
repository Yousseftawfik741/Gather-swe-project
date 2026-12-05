ALTER TABLE "EventDraft"
DROP CONSTRAINT "EventDraft_completedEventId_fkey";

ALTER TABLE "EventDraft"
ADD CONSTRAINT "EventDraft_completedEventId_fkey"
FOREIGN KEY ("completedEventId") REFERENCES "Event"("id")
ON DELETE SET NULL ON UPDATE CASCADE;