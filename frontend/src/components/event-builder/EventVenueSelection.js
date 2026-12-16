import { Link, useLocation } from 'react-router-dom';
import {
  getVenuePlanningEventId,
  buildVenuePlanningDestination
} from '../../utils/eventVenueSelection';

function EventVenueSelection({ venue, onChange }) {
  const location = useLocation();

  const eventId = getVenuePlanningEventId(
    location.search
  );

  const updateVenue = (field, value) => {
    onChange({
      ...venue,
      [field]: value
    });
  };

  const hasSelectedVenue = Boolean(
    venue.externalVenueName &&
    venue.externalVenueAddress &&
    venue.externalVenueCity
  );

  return (
    <section className="event-builder-placeholder">
      <span className="event-builder-eyebrow">
        YOUR PERFECT SETTING
      </span>

      <h2>Find your venue.</h2>

      <p>
        Choose a venue from Gather or enter an external venue.
      </p>

      {eventId ? (
        <Link
          to={buildVenuePlanningDestination(
            '/venues',
            eventId
          )}
          className="event-builder-action"
          onClick={() => window.scrollTo(0, 0)}
        >
          {hasSelectedVenue
            ? 'Change venue'
            : 'Explore Gather venues'}
        </Link>
      ) : (
        <p>
          Save your event draft before exploring venues.
        </p>
      )}

      {hasSelectedVenue && (
        <p>
          <strong>
            ✓ {venue.externalVenueName}
          </strong>
          {' — Added to your event plan.'}
        </p>
      )}

      <div className="event-builder-fields">
        <div className="event-builder-field">
          <label htmlFor="external-venue-name">
            Venue name
          </label>

          <input
            id="external-venue-name"
            type="text"
            value={venue.externalVenueName || ''}
            onChange={(e) =>
              updateVenue(
                'externalVenueName',
                e.target.value
              )
            }
            placeholder="Enter venue name"
          />
        </div>

        <div className="event-builder-field">
          <label htmlFor="external-venue-address">
            Venue address
          </label>

          <input
            id="external-venue-address"
            type="text"
            value={venue.externalVenueAddress || ''}
            onChange={(e) =>
              updateVenue(
                'externalVenueAddress',
                e.target.value
              )
            }
            placeholder="Enter venue address"
          />
        </div>

        <div className="event-builder-field">
          <label htmlFor="external-venue-city">
            Venue city
          </label>

          <input
            id="external-venue-city"
            type="text"
            value={venue.externalVenueCity || ''}
            onChange={(e) =>
              updateVenue(
                'externalVenueCity',
                e.target.value
              )
            }
            placeholder="Enter city"
          />
        </div>
      </div>
    </section>
  );
}

export default EventVenueSelection;