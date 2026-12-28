import apiRequest from './api';

const categories = {
  PHOTOGRAPHY: 'photography',
  CATERING: 'catering',
  EVENT_PLANNING: 'planning',
  ENTERTAINMENT: 'entertainment',
  DECORATION: 'decoration',
  SOUND_LIGHTING: 'sound-lighting',
  OTHER: 'other'
};

const occasions = {
  wedding: 'WEDDING',
  birthday: 'BIRTHDAY',
  engagement: 'ENGAGEMENT',
  corporate: 'BUSINESS',
  conference: 'CONFERENCE',
  graduation: 'GRADUATION',
  anniversary: 'OTHER',
  'private-party': 'OTHER',
  other: 'OTHER'
};

function normalizePrice(value) {
  if (
    !['string', 'number'].includes(typeof value) ||
    String(value).trim() === '' ||
    !Number.isFinite(Number(value)) ||
    Number(value) < 0
  ) {
    throw new Error('Invalid marketplace price.');
  }

  return Number(value);
}

export function normalizeMarketplaceService(service) {
  if (
    !service?.id ||
    !service?.name ||
    !service?.provider?.id ||
    !Object.hasOwn(categories, service.category) ||
    !Array.isArray(service.packages) ||
    !Array.isArray(service.supportedEventTypes)
  ) {
    throw new Error('Invalid marketplace service.');
  }

  return {
    id: service.id,
    providerId: service.provider.id,
    providerName: service.provider.businessName,
    name: service.name,
    description: service.description,
    category: service.category,
    categoryId: categories[service.category],
    startingPrice: normalizePrice(service.price),
    currency: service.currency,
    supportedEventTypes: service.supportedEventTypes,
    packages: service.packages
      .filter((item) => item.isActive !== false)
      .map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description || '',
        price: normalizePrice(item.price),
        currency: item.currency,
        durationMinutes: item.durationMinutes ?? null
      })),
    source: 'backend',
    location: typeof service.provider.address === 'string' && service.provider.address.trim()
      ? service.provider.address.trim()
      : null,
    image: null,
    rating: null
  };
}

export async function getMarketplaceServices({
  occasion = '',
  categoryId = '',
  signal
} = {}) {
  const params = new URLSearchParams();

  if (occasion) {
    if (!Object.hasOwn(occasions, occasion)) {
      throw new Error('Unsupported occasion.');
    }

    params.set('eventType', occasions[occasion]);
  }

  const query = params.toString();

  const response = await apiRequest(
    `/services${query ? `?${query}` : ''}`,
    signal ? { signal } : {}
  );

  if (
    response?.success !== true ||
    !Array.isArray(response.data?.services)
  ) {
    throw new Error('Invalid marketplace response.');
  }

  const records = response.data.services.map(
    normalizeMarketplaceService
  );

  const unique = [
    ...new Map(
      records.map((record) => [record.id, record])
    ).values()
  ];

  return categoryId
    ? unique.filter(
        (record) => record.categoryId === categoryId
      )
    : unique;
}

export async function getMarketplaceService(serviceId) {
  const services = await getMarketplaceServices();

  return services.find(
    (service) => service.id === serviceId
  ) || null;
}