ALTER TABLE "Favorite"
ADD CONSTRAINT "Favorite_exactly_one_target_check"
CHECK (
    ("venueId" IS NOT NULL) <> ("serviceId" IS NOT NULL)
);