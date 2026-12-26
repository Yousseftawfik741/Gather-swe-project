import { demoListingsEnabled } from './demoListings';
import { venues } from '../data/venues';
import {
  getMarketplaceCategory
} from '../data/serviceMarketplace';
import {
  createDemoProviders
} from '../data/serviceMarketplaceProviders';

function uniqueValues(values) {
  return [...new Set(values.filter(Boolean))]
    .sort((first, second) => first.localeCompare(second));
}

function createPriceOptions(prices) {
  return [...new Set(
    prices.filter(
      (price) => Number.isFinite(price) && price >= 0
    )
  )]
    .sort((first, second) => first - second)
    .map((price) => ({
      value: String(price),
      label: `Up to EGP ${price.toLocaleString('en-US')}`
    }));
}

function createCapacityOptions(capacities) {
  return [...new Set(
    capacities.filter(
      (capacity) => Number.isFinite(capacity) && capacity > 0
    )
  )]
    .sort((first, second) => first - second)
    .map((capacity) => ({
      value: String(capacity),
      label: `${capacity.toLocaleString('en-US')} guests`
    }));
}

export function getWeddingSearchOptions(categoryId) {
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

      guestCounts: createCapacityOptions(
        venues.map((venue) => venue.capacity)
      ),

      supportsGuestCount: true,
      supportsDateAvailability: false
    };
  }

  const category = getMarketplaceCategory(categoryId);

  if (!category) {
    return {
      locations: [],
      types: [],
      budgets: [],
      guestCounts: [],
      supportsGuestCount: false,
      supportsDateAvailability: false
    };
  }

  const providers = createDemoProviders(category);

  return {
    locations: uniqueValues(
      providers.map((provider) => provider.location)
    ),

    types: category.collections
      .filter((collection) =>
        providers.some(
          (provider) =>
            provider.collectionId === collection.id
        )
      )
      .map((collection) => ({
        value: collection.id,
        label: collection.title
      })),

    budgets: createPriceOptions(
      providers.map((provider) => provider.startingPrice)
    ),

    guestCounts: [],

    supportsGuestCount: false,
    supportsDateAvailability: false
  };
}