import {
  getMarketplaceCategory,
  getMarketplaceCollection
} from '../data/serviceMarketplace';

export const SUPPORTED_MARKETPLACE_OCCASIONS =
  Object.freeze(['wedding']);

export function buildServiceMarketplaceDestination({
  categoryId,
  collectionId = '',
  occasion = 'wedding'
} = {}) {
  const category = getMarketplaceCategory(categoryId);

  if (!category) {
    return null;
  }

  if (
    !SUPPORTED_MARKETPLACE_OCCASIONS.includes(occasion)
  ) {
    return null;
  }

  if (
    collectionId !== '' &&
    !getMarketplaceCollection(categoryId, collectionId)
  ) {
    return null;
  }

  const parameters = new URLSearchParams();

  parameters.set('occasion', occasion);

  if (collectionId) {
    parameters.set('collection', collectionId);
  }

  return `/services/${category.id}?${parameters.toString()}`;
}

export function readServiceMarketplaceSelection(
  categoryId,
  search = ''
) {
  const category = getMarketplaceCategory(categoryId);

  if (!category) {
    return {
      isValid: false,
      category: null,
      collection: null,
      occasion: null
    };
  }

  const parameters = new URLSearchParams(search);

  const occasion =
    parameters.get('occasion') || 'wedding';

  const collectionId =
    parameters.get('collection') || '';

  const collection = collectionId
    ? getMarketplaceCollection(categoryId, collectionId)
    : null;

  const isValid =
    SUPPORTED_MARKETPLACE_OCCASIONS.includes(occasion) &&
    (!collectionId || Boolean(collection)) &&
    parameters.getAll('occasion').length <= 1 &&
    parameters.getAll('collection').length <= 1;

  return {
    isValid,
    category,
    collection: collection || null,
    occasion
  };
}