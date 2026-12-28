export const publishedVenue = {
  id: 'a72e5b03-e3d4-4ef1-a725-000000000031',
  name: 'Synthetic published venue',
  type: 'GARDEN',
  city: 'New Cairo',
  address: 'Synthetic test address',
  capacity: 300,
  price: '45000',
  currency: 'EGP',
  supportedEventTypes: ['WEDDING', 'BIRTHDAY'],
  images: []
};

export const publishedProvider = {
  location: 'Cairo',
  startingPrice: 5500,
  currency: 'EGP'
};

export function liveFixtureOptions(category) {
  return {
    locations: category === 'venues' ? [publishedVenue.city] : [publishedProvider.location],
    types: category === 'venues' ? [{ value: 'Gardens', label: 'Gardens' }] : [],
    budgets: category === 'venues' ? [{ value: '45000', label: 'Up to EGP 45,000' }] : [{ value: '5500', label: 'Up to EGP 5,500' }],
    guestCounts: category === 'venues' ? [{ value: '300', label: '300 guests' }] : [],
    supportsGuestCount: category === 'venues',
    supportsDateAvailability: false,
    supportsMarketplaceSearch: true
  };
}
