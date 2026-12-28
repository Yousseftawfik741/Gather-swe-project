import { useEffect, useState } from 'react';
import { demoListingsEnabled } from './demoListings';
import { getVenues } from '../services/venueService';
import { normalizeBackendVenue } from '../services/venueAdapter';
import { getMarketplaceServices } from '../services/serviceMarketplaceApi';
import { getPublicServiceProvider } from '../services/serviceCustomerApi';

export async function loadPublishedVenues(occasion) {
  const filters = { supportedEventType: occasion.toUpperCase(), limit: 50 };
  const first = await getVenues({ ...filters, page: 1 });
  if (!Array.isArray(first?.venues)) throw new Error('Invalid venue response.');
  const rows = [...first.venues];
  const pages = first.pagination?.totalPages ?? 1;
  for (let page = 2; page <= pages; page++) {
    const response = await getVenues({ ...filters, page });
    if (!Array.isArray(response?.venues)) throw new Error('Invalid venue response.');
    rows.push(...response.venues);
  }
  return rows.map(normalizeBackendVenue);
}

const unique = values => [...new Set(values.filter(Boolean))].sort((a,b) => a.localeCompare(b));
const numbers = values => [...new Set(values.map(Number).filter(n => Number.isFinite(n) && n > 0))].sort((a,b) => a-b);
const priceOptions = prices => numbers(prices).map(n => ({ value: String(n), label: 'Up to EGP ' + n.toLocaleString('en-US') }));
const empty = category => ({
  locations: [], types: [], budgets: [], guestCounts: [],
  supportsGuestCount: category === 'venues',
  supportsDateAvailability: false, supportsMarketplaceSearch: true
});

export function venueDiscoveryOptions(venues) {
  return {
    ...empty('venues'),
    locations: unique(venues.map(venue => venue.city)),
    types: unique(venues.map(venue => venue.type)).map(type => ({ value: type, label: type })),
    budgets: priceOptions(venues.map(venue => venue.price)),
    guestCounts: numbers(venues.map(venue => venue.capacity)).map(n => ({ value: String(n), label: n.toLocaleString('en-US') + ' guests' }))
  };
}

async function serviceDiscoveryOptions(rows, category) {
  const missingProviderIds = [...new Set(rows.filter(row => !row.location && row.providerId).map(row => row.providerId))];
  const addresses = new Map();
  for (let i = 0; i < missingProviderIds.length; i += 5) {
    await Promise.all(missingProviderIds.slice(i, i + 5).map(async providerId => {
      const provider = await getPublicServiceProvider(providerId).catch(() => null);
      const address = typeof provider?.address === 'string' ? provider.address.trim() : '';
      if (address) addresses.set(providerId, address);
    }));
  }
  return {
    ...empty(category),
    locations: unique(rows.map(row => row.location || addresses.get(row.providerId))),
    budgets: priceOptions(rows.filter(row => row.currency === 'EGP').map(row => row.startingPrice))
  };
}

export function useLiveDiscoveryOptions(occasion, category, getFixtureOptions) {
  const key = occasion + ':' + category;
  const [state, setState] = useState({ key: '', data: null });
  useEffect(() => {
    if (demoListingsEnabled) return undefined;
    let active = true;
    const request = category === 'venues'
      ? loadPublishedVenues(occasion).then(venueDiscoveryOptions)
      : getMarketplaceServices({ occasion, categoryId: category }).then(rows => serviceDiscoveryOptions(rows, category));
    request.then(data => { if (active) setState({ key, data }); })
      .catch(() => { if (active) setState({ key, data: empty(category) }); });
    return () => { active = false; };
  }, [occasion, category, key]);
  if (demoListingsEnabled) return getFixtureOptions(category);
  return state.key === key && state.data ? state.data : empty(category);
}
