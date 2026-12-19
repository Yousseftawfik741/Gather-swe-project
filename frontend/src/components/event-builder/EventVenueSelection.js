
import { Link, useLocation } from 'react-router-dom';
import { venues } from '../../data/venues';
import {
  getVenuePlanningEventId,
  buildVenuePlanningDestination
} from '../../utils/eventVenueSelection';

function EventVenueSelection({ venue, onChange }) {
  const location = useLocation();

  const eventId = getVenuePlanningEventId(
    location.search
  );

  const selectedMarketplaceVenue = venues.find(
    (item) => item.id === venue.venueId
  );

  const hasSelectedVenue = Boolean(
    selectedMarketplaceVenue
  );

  const hasExternalVenue = Boolean(
    venue.externalVenueName ||
    venue.externalVenueAddress ||
    venue.externalVenueCity
  );

  const updateExternalVenue = (field, value) => {
    onChange({
      ...venue,
      venueId: '',
      [field]: value
    });
  };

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
        <div className="event-builder-selected-venue">
          <p>
            <strong>Gather marketplace venue</strong>
          </p>

          <p>
            ✓ {selectedMarketplaceVenue.name}
          </p>

          <p>
            {selectedMarketplaceVenue.address}
          </p>

          <p>
            {selectedMarketplaceVenue.city}
          </p>

          <p>
            <small>
              Venue ID: {selectedMarketplaceVenue.id}
            </small>
          </p>
        </div>
      )}

      {venue.venueId && !selectedMarketplaceVenue && (
        <p role="alert">
          The previously selected marketplace venue is
          unavailable in the current venue collection.
          Please select another venue.
        </p>
      )}

      {hasExternalVenue && (
        <p>
          <strong>External venue information</strong>
        </p>
      )}

      <div className="event-builder-fields">
        <div className="event-builder-field">
          <label htmlFor="external-venue-name">
            External venue name
          </label>

          <input
            id="external-venue-name"
            type="text"
            value={venue.externalVenueName || ''}
            onChange={(e) =>
              updateExternalVenue(
                'externalVenueName',
                e.target.value
              )
            }
            placeholder="Enter external venue name"
          />
        </div>

        <div className="event-builder-field">
          <label htmlFor="external-venue-address">
            External venue address
          </label>

          <input
            id="external-venue-address"
            type="text"
            value={venue.externalVenueAddress || ''}
            onChange={(e) =>
              updateExternalVenue(
                'externalVenueAddress',
                e.target.value
              )
            }
            placeholder="Enter external venue address"
          />
        </div>

        <div className="event-builder-field">
          <label htmlFor="external-venue-city">
            External venue city
          </label>

          <input
            id="external-venue-city"
            type="text"
            value={venue.externalVenueCity || ''}
            onChange={(e) =>
              updateExternalVenue(
                'externalVenueCity',
                e.target.value
              )
            }
            placeholder="Enter external venue city"
          />
        </div>
      </div>
    </section>
  );
}

export default EventVenueSelection;
