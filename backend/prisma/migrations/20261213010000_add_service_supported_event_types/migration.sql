ALTER TABLE "Service"
ADD COLUMN "supportedEventTypes" "EventType"[] DEFAULT ARRAY[]::"EventType"[];