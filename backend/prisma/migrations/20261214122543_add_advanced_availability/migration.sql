

-- AlterTable
ALTER TABLE "Service" ADD COLUMN     "availabilityTimeZone" TEXT NOT NULL DEFAULT 'Africa/Cairo';

-- AlterTable
ALTER TABLE "Venue" ADD COLUMN     "availabilityTimeZone" TEXT NOT NULL DEFAULT 'Africa/Cairo';

-- CreateTable
CREATE TABLE "VenueAvailability" (
    "id" UUID NOT NULL,
    "venueId" UUID NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VenueAvailability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceAvailability" (
    "id" UUID NOT NULL,
    "serviceId" UUID NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceAvailability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VenueAvailabilityException" (
    "id" UUID NOT NULL,
    "venueId" UUID NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "isAvailable" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VenueAvailabilityException_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceAvailabilityException" (
    "id" UUID NOT NULL,
    "serviceId" UUID NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "isAvailable" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceAvailabilityException_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VenueAvailability_venueId_dayOfWeek_startMinute_endMinute_key" ON "VenueAvailability"("venueId", "dayOfWeek", "startMinute", "endMinute");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceAvailability_serviceId_dayOfWeek_startMinute_endMinu_key" ON "ServiceAvailability"("serviceId", "dayOfWeek", "startMinute", "endMinute");

-- CreateIndex
CREATE UNIQUE INDEX "VenueAvailabilityException_venueId_startAt_endAt_key" ON "VenueAvailabilityException"("venueId", "startAt", "endAt");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceAvailabilityException_serviceId_startAt_endAt_key" ON "ServiceAvailabilityException"("serviceId", "startAt", "endAt");



-- AddForeignKey
ALTER TABLE "VenueAvailability" ADD CONSTRAINT "VenueAvailability_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceAvailability" ADD CONSTRAINT "ServiceAvailability_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenueAvailabilityException" ADD CONSTRAINT "VenueAvailabilityException_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceAvailabilityException" ADD CONSTRAINT "ServiceAvailabilityException_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "VenueAvailability"
ADD CONSTRAINT "VenueAvailability_valid_day"
CHECK ("dayOfWeek" BETWEEN 0 AND 6);

ALTER TABLE "VenueAvailability"
ADD CONSTRAINT "VenueAvailability_valid_minutes"
CHECK (
    "startMinute" >= 0
    AND "endMinute" <= 1440
    AND "startMinute" < "endMinute"
);

ALTER TABLE "ServiceAvailability"
ADD CONSTRAINT "ServiceAvailability_valid_day"
CHECK ("dayOfWeek" BETWEEN 0 AND 6);

ALTER TABLE "ServiceAvailability"
ADD CONSTRAINT "ServiceAvailability_valid_minutes"
CHECK (
    "startMinute" >= 0
    AND "endMinute" <= 1440
    AND "startMinute" < "endMinute"
);

ALTER TABLE "VenueAvailabilityException"
ADD CONSTRAINT "VenueAvailabilityException_valid_period"
CHECK ("startAt" < "endAt");

ALTER TABLE "ServiceAvailabilityException"
ADD CONSTRAINT "ServiceAvailabilityException_valid_period"
CHECK ("startAt" < "endAt");
