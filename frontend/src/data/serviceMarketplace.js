import { weddingServices } from './weddingServices';

const marketplaceContent = {
  photography: {
    eyebrow: 'THE PHOTOGRAPHY COLLECTION',
    heading: 'Moments become memories.',
    listingHeading: 'The art of capturing love.',
    listingDescription:
      'Discover photography and cinematic storytelling for your celebration.',
    closingHeading: 'Beautiful moments. Forever yours.'
  },

  decoration: {
    eyebrow: 'THE DECORATION COLLECTION',
    heading: 'Beauty in every detail.',
    listingHeading: 'Extraordinary spaces, thoughtfully designed.',
    listingDescription:
      'Discover floral artistry, refined styling and unforgettable atmospheres.',
    closingHeading: 'An atmosphere uniquely yours.'
  },

  catering: {
    eyebrow: 'THE CULINARY COLLECTION',
    heading: 'A celebration of taste.',
    listingHeading: 'Exceptional culinary experiences.',
    listingDescription:
      'Discover thoughtfully crafted menus and beautifully presented dining experiences.',
    closingHeading: 'Every taste tells a story.'
  },

  planning: {
    eyebrow: 'THE PLANNING COLLECTION',
    heading: 'Your vision, beautifully realized.',
    listingHeading: 'Extraordinary celebrations begin here.',
    listingDescription:
      'Discover creative planning, thoughtful coordination and exceptional event production.',
    closingHeading: 'Every detail. Every dream.'
  },

  entertainment: {
    eyebrow: 'THE ENTERTAINMENT COLLECTION',
    heading: 'Make every moment unforgettable.',
    listingHeading: 'The magic of celebration.',
    listingDescription:
      'Discover captivating performances, beautiful music and extraordinary experiences.',
    closingHeading: 'Let the unforgettable begin.'
  }
};

export const serviceMarketplaceCategories =
  weddingServices.map((service) => ({
    ...service,
    marketplace: {
      ...marketplaceContent[service.id]
    }
  }));

export const additionalLiveCategories = [
  { id: 'sound-lighting', navigationLabel: 'Sound and lighting', name: 'Sound and lighting', title: 'Sound and lighting', description: 'Live production services', collections: [], icon: 'entertainment', marketplace: { heading: 'Sound and lighting', listingHeading: 'Sound and lighting services', listingDescription: 'Browse registered sound and lighting providers.' } },
  { id: 'other', navigationLabel: 'Other services', name: 'Other services', title: 'Other services', description: 'Independent specialist services', collections: [], icon: 'entertainment', marketplace: { heading: 'Other services', listingHeading: 'Independent services', listingDescription: 'Browse registered independent providers.' } }
];

export function getMarketplaceCategory(categoryId) {
  return [...serviceMarketplaceCategories, ...additionalLiveCategories].find(
    (category) => category.id === categoryId
  );
}

export function getMarketplaceCollection(
  categoryId,
  collectionId
) {
  const category = getMarketplaceCategory(categoryId);

  return category?.collections.find(
    (collection) => collection.id === collectionId
  );
}

export default serviceMarketplaceCategories;