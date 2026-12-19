import { useState } from 'react';
import { venues } from '../../data/venues';

import {
  DECORATION_THEMES,
  VENUE_PACKAGES,
  formatPlanningMoney,
  getPlanningEstimate,
  getServicePackages,
  hasBookingSelection
} from '../../utils/eventPlanningOptions';

import './EventPlanningOptions.css';

export function VenuePackageSelection({
  venue,
  options,
  onChange
}) {
  if (!venues.some((item) => item.id === venue.venueId)) {
    return null;
  }

  return (
    <div className="planning-options-panel">
      <h3>Venue package preference</h3>

      <label htmlFor="planning-venue-package">
        Preferred venue arrangement
      </label>

      <select
        id="planning-venue-package"
        value={options.venuePackage?.packageId || ''}
        onChange={(event) => onChange({
          ...options,
          venuePackage: event.target.value
            ? {
                venueId: venue.venueId,
                packageId: event.target.value
              }
            : null
        })}
      >
        <option value="">Decide later</option>

        {VENUE_PACKAGES.map((item) => (
          <option key={item.id} value={item.id}>
            {item.label}
          </option>
        ))}
      </select>

      <p>
        Package preferences are not confirmed offers.
        Additional arrangements require a quote.
      </p>
    </div>
  );
}

export function ThemeSelection({ options, onChange }) {
  return (
    <div className="planning-options-panel">
      <h3>Decoration theme</h3>

      <p>
        Choose a style for your celebration.
        Theme selection does not add a charge.
      </p>

      <fieldset
        className="planning-theme-grid"
        aria-label="Decoration theme"
        style={{
          border: 0,
          padding: 0,
          margin: 0,
          minWidth: 0
        }}
      >
        {DECORATION_THEMES.map((theme) => (
          <button
            key={theme.id}
            type="button"
            className="planning-theme"
            aria-pressed={options.themeId === theme.id}
            onClick={() => onChange({
              ...options,
              themeId:
                options.themeId === theme.id
                  ? ''
                  : theme.id
            })}
          >
            <span
              className="planning-swatches"
              aria-hidden="true"
            >
              {theme.colors.map((color) => (
                <span
                  key={color}
                  style={{ backgroundColor: color }}
                />
              ))}
            </span>

            <span>{theme.label}</span>
          </button>
        ))}
      </fieldset>
    </div>
  );
}

export function ServicePackageSelection({
  event,
  services,
  options,
  onChange
}) {
  const available = services.filter(
    (service) => getServicePackages(service, event).length
  );

  if (!available.length) {
    return null;
  }

  return (
    <div className="planning-options-panel">
      <h3>Service packages</h3>

      <p>
        Sample flat-rate planning allowances,
        not provider prices or per-guest quotes.
      </p>

      <div className="planning-package-grid">
        {available.map((service) => (
          <div key={service}>
            <label
              htmlFor={`planning-package-${service.replace(/\s/g, '-')}`}
            >
              {service} package
            </label>

            <select
              id={`planning-package-${service.replace(/\s/g, '-')}`}
              value={options.servicePackages[service] || ''}
              onChange={(change) => onChange({
                ...options,
                servicePackages: {
                  ...options.servicePackages,
                  [service]: change.target.value
                }
              })}
            >
              <option value="">
                Request a custom quote later
              </option>

              {getServicePackages(service, event).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label} — {formatPlanningMoney(item.cents)}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PlanningEstimate({
  record,
  showSelections = false
}) {
  const result = getPlanningEstimate(record, venues);

  const theme = DECORATION_THEMES.find(
    (item) => item.id === record.planningOptions?.themeId
  );

  const venuePackage = VENUE_PACKAGES.find(
    (item) =>
      item.id === record.planningOptions?.venuePackage?.packageId
  );

  const hasPrice = result.lines.some(
    (line) => line.cents !== null
  );

  return (
    <section
      className="planning-options-panel planning-estimate"
      aria-label="Planning estimate"
    >
      <h3>Estimated selection cost</h3>

      {showSelections && (
        <dl className="planning-estimate-list">
          <div>
            <dt>Decoration theme</dt>
            <dd>{theme?.label || 'Not selected'}</dd>
          </div>

          <div>
            <dt>Venue arrangement</dt>
            <dd>{venuePackage?.label || 'Not selected'}</dd>
          </div>
        </dl>
      )}

      {result.lines.length > 0 ? (
        <dl className="planning-estimate-list">
          {result.lines.map((line) => (
            <div key={line.id}>
              <dt>{line.label}</dt>

              <dd>
                {line.cents === null
                  ? 'Quote required'
                  : formatPlanningMoney(line.cents)}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>
          Select a venue or service to start your estimate.
        </p>
      )}

      <div className="planning-estimate-total">
        <span>
          {result.unpricedCount
            ? 'Known estimated subtotal'
            : 'Estimated total'}
        </span>

        <strong>
          {hasPrice
            ? formatPlanningMoney(result.totalCents)
            : 'Not available'}
        </strong>
      </div>

      {result.unpricedCount > 0 && (
        <p>
          {result.unpricedCount} item(s) require a quote
          and are not included.
        </p>
      )}

      {result.overBudget && (
        <p className="planning-estimate-warning">
          The known estimate exceeds your planned budget.
        </p>
      )}

      {!result.overBudget &&
        result.remainingCents !== null &&
        hasPrice && (
          <p>
            Budget less known estimate:
            {' '}
            {formatPlanningMoney(result.remainingCents)}.
          </p>
        )}

      <p>
        Illustrative estimates only.
        These amounts are separate from your recorded expenses.
      </p>
    </section>
  );
}

export function BookingRequestPanel({
  record,
  onSave,
  readOnly = false
}) {
  const [acknowledged, setAcknowledged] = useState(false);

  const hasSelection = hasBookingSelection(record);
  const saved = Boolean(record.bookingRequest);

  let content;

  if (saved) {
    content = (
      <p className="planning-request-saved">
        Booking request draft saved on this device.
        It has not been sent to any provider.
      </p>
    );
  } else if (readOnly) {
    content = (
      <p>No booking request draft saved.</p>
    );
  } else if (!hasSelection) {
    content = (
      <p>
        Select a Gather venue or a service before
        preparing a booking request.
      </p>
    );
  } else {
    content = (
      <>
        <p>
          Prepare your selected venue and services for
          a future booking request.
          Availability and pricing are not confirmed.
        </p>

        <label className="planning-request-consent">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(event) =>
              setAcknowledged(event.target.checked)
            }
          />

          <span>
            I understand this saves a local draft only
            and does not make a reservation or payment.
          </span>
        </label>

        <button
          type="button"
          className="event-builder-primary"
          disabled={!acknowledged}
          onClick={onSave}
        >
          Save booking request draft
        </button>
      </>
    );
  }

  return (
    <section
      className="planning-options-panel"
      aria-label="Booking request"
    >
      <h3>Booking request draft</h3>

      {content}
    </section>
  );
}