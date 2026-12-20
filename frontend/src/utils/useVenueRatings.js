import { useEffect, useState } from 'react';
import { getVenueRating } from '../services/venueReviewService';

const emptyLookup = { key: '', status: 'idle', ratings: {}, failed: 0 };
const REQUEST_BATCH_SIZE = 5;

export function useVenueRatings(venues, enabled) {
  const [lookup, setLookup] = useState(emptyLookup);
  const [revision, setRevision] = useState(0);
  const key = venues.map((venue) => venue.id).join('|');

  useEffect(() => {
    if (!enabled) return undefined;

    let active = true;
    const ids = key ? key.split('|') : [];
    setLookup({ key, status: 'loading', ratings: {}, failed: 0 });

    async function load() {
      const ratings = {};
      let failed = 0;

      for (let index = 0; index < ids.length; index += REQUEST_BATCH_SIZE) {
        if (!active) return;

        const batch = ids.slice(index, index + REQUEST_BATCH_SIZE);
        const results = await Promise.allSettled(batch.map(getVenueRating));

        for (let offset = 0; offset < results.length; offset += 1) {
          const result = results[offset];

          if (result.status === 'fulfilled') {
            ratings[batch[offset]] = result.value;
          } else {
            failed += 1;
          }
        }
      }

      if (active) {
        setLookup({ key, status: 'ready', ratings, failed });
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [enabled, key, revision]);

  const current = !enabled
    ? emptyLookup
    : lookup.key === key && lookup.status !== 'idle'
      ? lookup
      : { ...emptyLookup, status: 'loading' };

  return {
    ...current,
    retry: () => setRevision((value) => value + 1)
  };
}