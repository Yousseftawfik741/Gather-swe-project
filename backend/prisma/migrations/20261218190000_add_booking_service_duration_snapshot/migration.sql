
ALTER TABLE "Booking"
ADD COLUMN "serviceDurationMinutes" INTEGER;

UPDATE "Booking" AS booking
SET "serviceDurationMinutes" = COALESCE(package."durationMinutes", 120)
FROM "ServicePackage" AS package
WHERE booking."servicePackageId" = package."id";

UPDATE "Booking"
SET "serviceDurationMinutes" = 120
WHERE "servicePackageId" IS NOT NULL
AND "serviceDurationMinutes" IS NULL;

ALTER TABLE "Booking"
ADD CONSTRAINT "Booking_valid_service_duration"
CHECK (
    (
        "servicePackageId" IS NULL
        AND "serviceDurationMinutes" IS NULL
    )
    OR
    (
        "servicePackageId" IS NOT NULL
        AND "serviceDurationMinutes" > 0
    )
);

