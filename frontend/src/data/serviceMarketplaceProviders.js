
const DEMO_LOCATIONS = [
  'Cairo, Egypt',
  'Giza, Egypt',
  'New Cairo, Egypt',
  'Alexandria, Egypt'
];

const DEMO_RATINGS = [4.8, 4.9, 4.7, 4.6];

const DEMO_REVIEW_COUNTS = [24, 36, 18, 29];

const BASE_PRICES = {
  photography: 12000,
  decoration: 18000,
  catering: 25000,
  planning: 20000,
  entertainment: 15000
};

/**
 * Generates clearly identified demonstration providers
 * using the existing marketplace category and collection data.
 *
 * These are fictional sample listings, not registered providers.
 */
export function createDemoProviders(category) {
  if (!category || !Array.isArray(category.collections)) {
    return [];
  }

  const categoryBasePrice =
    BASE_PRICES[category.id] || 12000;

  return category.collections.map((collection, index) => {
    const locationIndex =
      index % DEMO_LOCATIONS.length;

    const ratingIndex =
      index % DEMO_RATINGS.length;

    return {
      id: `demo-${category.id}-${collection.id}`,

      categoryId: category.id,

      collectionId: collection.id,

      collectionTitle: collection.title,

      name: `Sample ${collection.title} Studio`,

      description:
        `A demonstration ${collection.title.toLowerCase()} ` +
        `provider showcasing inspiration for your wedding celebration.`,

      image: collection.image,

      location: DEMO_LOCATIONS[locationIndex],

      rating: DEMO_RATINGS[ratingIndex],

      reviewCount: DEMO_REVIEW_COUNTS[ratingIndex],

      startingPrice:
        categoryBasePrice + index * 2500,

      featured: index === 0
    };
  });
}

export default createDemoProviders;
