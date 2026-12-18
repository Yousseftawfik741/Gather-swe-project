const occasionDefinitions = Object.freeze({
  wedding: {
    type: 'WEDDING',
    key: 'WEDDING'
  },
  birthday: {
    type: 'BIRTHDAY',
    key: 'BIRTHDAY'
  },
  engagement: {
    type: 'ENGAGEMENT',
    key: 'ENGAGEMENT'
  },
  graduation: {
    type: 'GRADUATION',
    key: 'GRADUATION'
  },
  anniversary: {
    type: 'OTHER',
    key: 'ANNIVERSARY'
  },
  'private-party': {
    type: 'OTHER',
    key: 'PRIVATE_PARTY'
  },
  corporate: {
    type: 'BUSINESS',
    key: 'BUSINESS'
  },
  conference: {
    type: 'CONFERENCE',
    key: 'CONFERENCE'
  },
  other: {
    type: 'OTHER',
    key: 'OTHER'
  }
});

const eventLabels = Object.freeze({
  WEDDING: 'Wedding',
  BIRTHDAY: 'Birthday',
  ENGAGEMENT: 'Engagement',
  GRADUATION: 'Graduation',
  ANNIVERSARY: 'Anniversary',
  PRIVATE_PARTY: 'Private Party',
  BUSINESS: 'Corporate Event',
  CONFERENCE: 'Conference',
  OTHER: 'Special Occasion'
});

const supportedTypes = new Set([
  'WEDDING',
  'BIRTHDAY',
  'ENGAGEMENT',
  'GRADUATION',
  'BUSINESS',
  'CONFERENCE',
  'OTHER'
]);

export function getEventOccasionKey(event) {
  if (!event || typeof event.type !== 'string') {
    return '';
  }

  const rawType = event.type.trim().toUpperCase();

  const type =
    rawType === 'CORPORATE' ? 'BUSINESS' : rawType;

  if (!supportedTypes.has(type)) {
    return '';
  }

  const occasion =
    typeof event.occasion === 'string'
      ? event.occasion.trim().toLowerCase()
      : '';

  if (Object.hasOwn(occasionDefinitions, occasion)) {
    const definition = occasionDefinitions[occasion];

    if (definition.type === type) {
      return definition.key;
    }
  }

  return type;
}

export function getEventOccasionLabel(
  event,
  {
    fallback = 'Special Occasion',
    otherLabel = 'Special Occasion',
    corporateLabel = 'Corporate Event'
  } = {}
) {
  const key = getEventOccasionKey(event);

  if (key === 'OTHER') {
    return otherLabel;
  }

  if (key === 'BUSINESS') {
    return corporateLabel;
  }

  return Object.hasOwn(eventLabels, key)
    ? eventLabels[key]
    : fallback;
}