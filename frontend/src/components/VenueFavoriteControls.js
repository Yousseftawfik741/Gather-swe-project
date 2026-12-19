import { Link, useLocation } from 'react-router-dom';
import { useVenueFavorites } from '../context/VenueFavoritesContext';
import { isBackendVenueId } from '../services/venueAdapter';
import './VenueFavoriteControls.css';

export function VenueFavoriteButton({ venue }) {
  const favorites = useVenueFavorites();
  const location = useLocation();

  if (!favorites || !isBackendVenueId(venue?.id)) return null;

  if (favorites.authStatus === 'loading' || favorites.authStatus === 'error') {
    return null;
  }

  if (!favorites.isAuthenticated) {
    return (
      <Link
        className="venue-favorite-button"
        to="/login"
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash
          }
        }}
        aria-label={`Sign in to save ${venue.name}`}
      >
        Sign in to save
      </Link>
    );
  }

  if (!favorites.isCustomer) return null;

  const id = venue.id.toLowerCase();
  const saved = favorites.ids.includes(id);

  return (
    <button
      type="button"
      className={`venue-favorite-button${saved ? ' venue-favorite-button--saved' : ''}`}
      aria-label={`${saved ? 'Remove' : 'Save'} ${venue.name} ${saved ? 'from' : 'to'} favorites`}
      aria-pressed={saved}
      disabled={favorites.status !== 'ready' || Boolean(favorites.pendingId)}
      onClick={() => favorites.toggle(venue.id)}
    >
      {favorites.pendingId === id
        ? 'Saving changes...'
        : saved ? 'Saved' : 'Save venue'}
    </button>
  );
}

export function VenueFavoriteControls({ favoriteOnly, onFavoriteOnlyChange }) {
  const favorites = useVenueFavorites();

  if (!favorites?.isCustomer) return null;

  return (
    <div className="venue-favorite-controls">
      {favorites.status === 'loading' && <p role="status">Loading saved venues...</p>}
      {favorites.status === 'error' && (
        <div>
          <p role="alert">Your saved venues could not be verified. {favorites.error}</p>
          <button type="button" className="venue-favorite-button" onClick={favorites.refresh}>
            Reload saved venues
          </button>
        </div>
      )}
      {favorites.status === 'ready' && (
        <>
          {onFavoriteOnlyChange && (
            <label className="venue-favorite-filter">
              <input
                type="checkbox"
                checked={favoriteOnly}
                onChange={(event) => onFavoriteOnlyChange(event.target.checked)}
              />
              Saved venues only
            </label>
          )}
          <p>{favorites.ids.length} saved live marketplace {favorites.ids.length === 1 ? 'venue' : 'venues'}.</p>
        </>
      )}
    </div>
  );
}
