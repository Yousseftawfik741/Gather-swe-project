import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getServiceFavorites, setServiceFavorite } from '../services/serviceCustomerApi';

export default function useServiceFavorites() {
  const { user, status } = useAuth();
  const owner = status === 'authenticated' && user?.role === 'CUSTOMER' ? user.id : null;
  const [state, setState] = useState({ owner: null, status: 'idle', ids: [], pending: [], error: '' });
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);
  const pending = useRef(new Set());

  useEffect(() => {
    const version = ++generation.current;
    pending.current = new Set();
    setState({ owner, status: owner ? 'loading' : 'idle', ids: [], pending: [], error: '' });
    if (owner) {
      getServiceFavorites().then((ids) => {
        if (generation.current === version) {
          setState({ owner, status: 'ready', ids, pending: [], error: '' });
        }
      }).catch(() => {
        if (generation.current === version) {
          setState({ owner, status: 'error', ids: [], pending: [], error: 'Favorites could not be loaded.' });
        }
      });
    }
    return () => { generation.current += 1; };
  }, [owner, attempt]);

  async function toggle(serviceId) {
    if (!owner || state.owner !== owner || state.status !== 'ready' || pending.current.has(serviceId)) return;
    const version = generation.current;
    const desired = !state.ids.includes(serviceId);
    pending.current.add(serviceId);
    setState((current) => ({ ...current, pending: [...pending.current], error: '' }));
    try {
      await setServiceFavorite(serviceId, desired);
      if (generation.current === version) {
        setState((current) => ({
          ...current,
          ids: desired ? [...new Set([...current.ids, serviceId])] : current.ids.filter((id) => id !== serviceId)
        }));
      }
    } catch {
      if (generation.current === version) {
        setState((current) => ({ ...current, error: 'Unable to update this favorite.' }));
      }
    } finally {
      if (generation.current === version) {
        pending.current.delete(serviceId);
        setState((current) => ({ ...current, pending: [...pending.current] }));
      }
    }
  }

  const current = state.owner === owner ? state : { status: 'loading', ids: [], pending: [], error: '' };

  return {
    ...current,
    allowed: Boolean(owner),
    toggle,
    retry: () => setAttempt((value) => value + 1)
  };
}
