import { demoListingsEnabled } from './demoListings';
import { venues } from '../data/venues';

import {
  getMarketplaceCategory
} from '../data/serviceMarketplace';

import {
  createDemoProviders
} from '../data/serviceMarketplaceProviders';

function uniqueValues(values) {
  return [...new Set(values.filter(Boolean))].sort(
    (a, b) => a.localeCompare(b)
  );
}

function createPriceOptions(prices) {
  return [...new Set(
    prices
      .map(Number)
      .filter((price) =>
        Number.isFinite(price) && price >= 0
      )
  )]
    .sort((a, b) => a - b)
    .map((price) => ({
      value: String(price),
      label: `Up to EGP ${price.toLocaleString('en-US')}`
    }));
}

function createGuestOptions(capacities) {
  const validCapacities = capacities
    .map(Number)
    .filter((capacity) =>
      Number.isFinite(capacity) && capacity > 0
    );

  if (!validCapacities.length) {
    return [];
  }

  const maximum = Math.max(...validCapacities);

  const standardCounts = [
    10, 20, 30, 50, 75, 100,
    150, 200, 250, 300, 500
  ];

  return [...new Set([
    ...standardCounts.filter(
      (count) => count <= maximum
    ),
    ...validCapacities
  ])]
    .sort((a, b) => a - b)
    .map((count) => ({
      value: String(count),
      label: `${count} guests`
    }));
}

export function getBirthdaySearchOptions(categoryId) {
  if (!demoListingsEnabled) {
    return {
      locations: [], types: [], budgets: [], guestCounts: [],
      supportsGuestCount: categoryId === 'venues',
      supportsDateAvailability: false,
      supportsMarketplaceSearch: categoryId === 'venues' || Boolean(getMarketplaceCategory(categoryId))
    };
  }

  if (categoryId === 'venues') {
    return {
      locations: uniqueValues(
        venues.map((venue) => venue.city)
      ),

      types: uniqueValues(
        venues.map((venue) => venue.type)
      ).map((type) => ({
        value: type,
        label: type
      })),

      budgets: createPriceOptions(
        venues.map((venue) => venue.price)
      ),

      guestCounts: createGuestOptions(
        venues.map((venue) => venue.capacity)
      ),

      supportsGuestCount: true,
      supportsDateAvailability: false,
      supportsMarketplaceSearch: true
    };
  }

  const category = getMarketplaceCategory(
    categoryId,
    'birthday'
  );

  if (!category) {
    return {
      locations: [],
      types: [],
      budgets: [],
      guestCounts: [],
      supportsGuestCount: false,
      supportsDateAvailability: false,
      supportsMarketplaceSearch: false
    };
  }

  const providers = createDemoProviders(category);

  return {
    locations: uniqueValues(
      providers.map((provider) => provider.location)
    ),

    types: category.collections.map((collection) => ({
      value: collection.id,
      label: collection.title
    })),

    budgets: createPriceOptions(
      providers.map(
        (provider) => provider.startingPrice
      )
    ),

    guestCounts: [],

    supportsGuestCount: false,
    supportsDateAvailability: false,
    supportsMarketplaceSearch: true
  };
}