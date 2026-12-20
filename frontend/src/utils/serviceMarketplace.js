import {
  getMarketplaceCategory,
  getMarketplaceCollection
} from '../data/serviceMarketplace';

export const SUPPORTED_MARKETPLACE_OCCASIONS =
  Object.freeze(['wedding', 'birthday', 'engagement', 'graduation', 'anniversary', 'private-party', 'corporate', 'conference', 'other']);

const FILTER_PARAMETERS = [
  'occasion',
  'collection',
  'location',
  'maxPrice',
  'date'
];

function normalizeText(value) {
  return typeof value === 'string'
    ? value.trim()
    : '';
}

function isValidMaximumPrice(value) {
  if (!value) {
    return true;
  }

  return (
    /^\d+(\.\d{1,2})?$/.test(value) &&
    Number.isFinite(Number(value)) &&
    Number(value) >= 0
  );
}

function isValidDate(value) {
  if (!value) {
    return true;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsedDate = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === value
  );
}

function hasDuplicateParameters(parameters) {
  return FILTER_PARAMETERS.some(
    (parameter) =>
      parameters.getAll(parameter).length > 1
  );
}

function areValidFilters(filters) {
  return (
    filters.location.length <= 100 &&
    isValidMaximumPrice(filters.maxPrice) &&
    isValidDate(filters.date)
  );
}

export function buildServiceMarketplaceDestination({
  categoryId,
  collectionId = '',
  occasion = 'wedding',
  location = '',
  maxPrice = '',
  date = ''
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
    collectionId &&
    !getMarketplaceCollection(categoryId, collectionId)
  ) {
    return null;
  }

  const filters = {
    location: normalizeText(location),
    maxPrice: normalizeText(String(maxPrice ?? '')),
    date: normalizeText(date)
  };

  if (!areValidFilters(filters)) {
    return null;
  }

  const parameters = new URLSearchParams();

  parameters.set('occasion', occasion);

  if (collectionId) {
    parameters.set('collection', collectionId);
  }

  Object.entries(filters).forEach(([key, value]) => {
    if (value) {
      parameters.set(key, value);
    }
  });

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
      occasion: null,
      filters: {
        location: '',
        maxPrice: '',
        date: ''
      }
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

  const filters = {
    location: normalizeText(
      parameters.get('location')
    ),

    maxPrice: normalizeText(
      parameters.get('maxPrice')
    ),

    date: normalizeText(
      parameters.get('date')
    )
  };

  const isValid =
    SUPPORTED_MARKETPLACE_OCCASIONS.includes(occasion) &&
    (!collectionId || Boolean(collection)) &&
    !hasDuplicateParameters(parameters) &&
    areValidFilters(filters);

  return {
    isValid,
    category,
    collection: collection || null,
    occasion,
    filters
  };
}