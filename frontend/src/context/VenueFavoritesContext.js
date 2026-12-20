import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import {
  getFavoriteVenueIds,
  saveFavoriteVenue,
  removeFavoriteVenue
} from '../services/favoriteService';
import { isBackendVenueId } from '../services/venueAdapter';

const VenueFavoritesContext = createContext(null);

const emptyRecord = {
  owner: null,
  status: 'idle',
  ids: [],
  pendingId: null,
  error: ''
};

const emptyIds = [];

export function VenueFavoritesProvider({ children }) {
  const { user, status, isAuthenticated, runProtectedRequest } = useAuth();
  const customerId = isAuthenticated && user?.role === 'CUSTOMER' ? user.id : null;
  const [record, setRecord] = useState(emptyRecord);
  const [reload, setReload] = useState(0);
  const version = useRef(0);
  const busy = useRef(false);
  const current = record.owner === customerId ? record : emptyRecord;

  useEffect(() => {
    const token = ++version.current;
    busy.current = false;

    if (!customerId) {
      setRecord(emptyRecord);
      return undefined;
    }

    setRecord({ ...emptyRecord, owner: customerId, status: 'loading' });

    runProtectedRequest(getFavoriteVenueIds)
      .then((ids) => {
        if (version.current === token) {
          setRecord({ ...emptyRecord, owner: customerId, status: 'ready', ids });
        }
      })
      .catch((error) => {
        if (version.current === token) {
          setRecord({
            ...emptyRecord,
            owner: customerId,
            status: 'error',
            error: error?.message || 'Unable to load your saved venues.'
          });
        }
      });

    return () => {
      version.current += 1;
      busy.current = false;
    };
  }, [customerId, reload, runProtectedRequest]);

  async function toggle(venueId) {
    if (!customerId || current.status !== 'ready' || busy.current ||
        !isBackendVenueId(venueId)) return;

    const id = venueId.toLowerCase();
    const token = version.current;
    const saved = current.ids.includes(id);
    busy.current = true;

    setRecord((previous) => ({ ...previous, pendingId: id, error: '' }));

    try {
      await runProtectedRequest(() => saved
        ? removeFavoriteVenue(venueId)
        : saveFavoriteVenue(venueId));

      if (token === version.current) {
        setRecord((previous) => ({
          ...previous,
          ids: saved
            ? previous.ids.filter((item) => item !== id)
            : [...new Set([...previous.ids, id])],
          pendingId: null
        }));
      }
    } catch (error) {
      if (token === version.current) {
        setRecord((previous) => ({
          ...previous,
          pendingId: null,
          status: 'error',
          error: error?.message || 'Unable to update your saved venues.'
        }));
      }
    } finally {
      if (token === version.current) busy.current = false;
    }
  }

  return (
    <VenueFavoritesContext.Provider value={{
      authStatus: status,
      isCustomer: Boolean(customerId),
      isAuthenticated,
      status: customerId && current.status === 'idle' ? 'loading' : current.status,
      ids: customerId ? current.ids : emptyIds,
      pendingId: current.pendingId,
      error: current.error,
      toggle,
      refresh: () => {
        if (!busy.current && customerId) setReload((count) => count + 1);
      }
    }}>
      {children}
    </VenueFavoritesContext.Provider>
  );
}

export function useVenueFavorites() {
  return useContext(VenueFavoritesContext);
}
