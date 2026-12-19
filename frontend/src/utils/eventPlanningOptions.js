export const DECORATION_THEMES = [
  {
    id: 'classic',
    label: 'Classic elegance',
    colors: ['#e8dfc9', '#aa8b60', '#f8f5ee']
  },
  {
    id: 'garden',
    label: 'Garden celebration',
    colors: ['#d7e4cb', '#74865c', '#f4ede0']
  },
  {
    id: 'modern',
    label: 'Modern minimal',
    colors: ['#e2e2e2', '#313c45', '#f6f6f6']
  },
  {
    id: 'romantic',
    label: 'Romantic florals',
    colors: ['#eacdd2', '#a46e78', '#fff4ec']
  },
  {
    id: 'festive',
    label: 'Colorful celebration',
    colors: ['#f6ce87', '#d77488', '#87a7bd']
  },
  {
    id: 'formal',
    label: 'Formal occasion',
    colors: ['#1e3546', '#c2a269', '#f5f1e5']
  }
];

export const VENUE_PACKAGES = [
  {
    id: 'space-only',
    label: 'Venue only'
  },
  {
    id: 'setup',
    label: 'Venue with furniture and setup'
  },
  {
    id: 'coordination',
    label: 'Venue with on-site coordination'
  }
];

export const SERVICE_CATEGORIES = [
  'Photography',
  'Videography',
  'Catering',
  'Decoration',
  'Entertainment',
  'Event Planning'
];

const BASE_PRICES = {
  Photography: 12000,
  Videography: 12000,
  Catering: 25000,
  Decoration: 18000,
  Entertainment: 15000,
  'Event Planning': 20000
};

const BIRTHDAY_PRICES = {
  Photography: 2500,
  Videography: 2500,
  Catering: 2000,
  Decoration: 1500,
  Entertainment: 2000,
  'Event Planning': 3000
};

const PACKAGE_TIERS = [
  {
    id: 'essential',
    label: 'Essential',
    multiplier: 1
  },
  {
    id: 'enhanced',
    label: 'Enhanced',
    multiplier: 1.5
  },
  {
    id: 'premium',
    label: 'Premium',
    multiplier: 2
  }
];

function isObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function toCents(value) {
  if (
    typeof value !== 'string' &&
    typeof value !== 'number'
  ) {
    return null;
  }

  const text = String(value).trim();

  if (!/^\d{1,10}(\.\d{1,2})?$/.test(text)) {
    return null;
  }

  const [whole, fraction = ''] = text.split('.');

  return (
    Number(whole) * 100 +
    Number(fraction.padEnd(2, '0'))
  );
}

function compareServiceNames(first, second) {
  if (first === second) {
    return 0;
  }

  return first < second ? -1 : 1;
}

export function formatPlanningMoney(cents) {
  return `EGP ${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function getServicePackages(service, event = {}) {
  if (!SERVICE_CATEGORIES.includes(service)) {
    return [];
  }

  const isBirthday =
    event.occasion === 'birthday' ||
    event.type === 'BIRTHDAY';

  const base = (
    isBirthday
      ? BIRTHDAY_PRICES
      : BASE_PRICES
  )[service];

  return PACKAGE_TIERS.map(
    ({ id, label, multiplier }) => ({
      id,
      label,
      cents: Math.round(base * 100 * multiplier)
    })
  );
}

export function normalizePlanningOptions(
  value,
  venue = {},
  services = []
) {
  const source = isObject(value) ? value : {};

  const themeId = DECORATION_THEMES.some(
    (theme) => theme.id === source.themeId
  )
    ? source.themeId
    : '';

  const selected = Array.isArray(services)
    ? services
    : [];

  const servicePackages = {};

  SERVICE_CATEGORIES.forEach((service) => {
    const packageId = isObject(source.servicePackages)
      ? source.servicePackages[service]
      : '';

    if (
      selected.includes(service) &&
      PACKAGE_TIERS.some(
        (tier) => tier.id === packageId
      )
    ) {
      servicePackages[service] = packageId;
    }
  });

  const selectedVenueId =
    typeof venue?.venueId === 'string'
      ? venue.venueId
      : '';

  const venuePackage =
    selectedVenueId &&
    source.venuePackage?.venueId === selectedVenueId &&
    VENUE_PACKAGES.some(
      (item) =>
        item.id === source.venuePackage?.packageId
    )
      ? {
          venueId: selectedVenueId,
          packageId: source.venuePackage.packageId
        }
      : null;

  return {
    themeId,
    servicePackages,
    venuePackage
  };
}

export function getPlanningOptionsFields(record) {
  const planningOptions = normalizePlanningOptions(
    record.planningOptions,
    record.venue,
    record.selectedServices
  );

  const fields = {};

  if (
    planningOptions.themeId ||
    planningOptions.venuePackage ||
    Object.keys(planningOptions.servicePackages).length
  ) {
    fields.planningOptions = planningOptions;
  }

  const request = record.bookingRequest;

  if (
    isObject(request) &&
    typeof request.createdAt === 'string' &&
    Number.isFinite(Date.parse(request.createdAt)) &&
    request.signature === getBookingSignature(record) &&
    hasBookingSelection(record)
  ) {
    fields.bookingRequest = {
      createdAt: request.createdAt,
      signature: request.signature
    };
  }

  return fields;
}

export function getBookingSignature(record) {
  const event = record.event || {};
  const venue = record.venue || {};

  const services = Array.isArray(record.selectedServices)
    ? record.selectedServices
    : [];

  const options = normalizePlanningOptions(
    record.planningOptions,
    venue,
    services
  );

  const orderedServices = [
    ...new Set(
      services.filter(
        (service) => typeof service === 'string'
      )
    )
  ].sort(compareServiceNames);

  return JSON.stringify([
    event.title || '',
    event.description || '',
    event.type || '',
    event.occasion || '',
    event.startDate || '',
    event.endDate || '',
    event.timeZone || '',
    event.city || '',
    event.address || '',
    event.guestCount || '',
    event.plannedBudget || '',
    venue.venueId || '',
    venue.externalVenueName || '',
    venue.externalVenueAddress || '',
    venue.externalVenueCity || '',
    orderedServices,
    options
  ]);
}

export function hasBookingSelection(record) {
  return Boolean(
    record.venue?.venueId ||
    (
      Array.isArray(record.selectedServices) &&
      SERVICE_CATEGORIES.some(
        (service) =>
          record.selectedServices.includes(service)
      )
    )
  );
}

export function createBookingRequestDraft(
  record,
  now = new Date()
) {
  if (!hasBookingSelection(record)) {
    return null;
  }

  return {
    createdAt: now.toISOString(),
    signature: getBookingSignature(record)
  };
}

export function getPlanningEstimate(
  record,
  venueCatalog = []
) {
  const event = record.event || {};
  const venue = record.venue || {};

  const services = Array.isArray(record.selectedServices)
    ? [...new Set(record.selectedServices)]
    : [];

  const options = normalizePlanningOptions(
    record.planningOptions,
    venue,
    services
  );

  const lines = [];

  if (
    venue.venueId ||
    venue.externalVenueName?.trim()
  ) {
    const match = venueCatalog.find(
      (item) => item.id === venue.venueId
    );

    const price =
      match?.currency === 'EGP'
        ? toCents(match.price)
        : null;

    lines.push({
      id: 'venue',
      label:
        match?.name ||
        venue.externalVenueName ||
        'Selected venue',
      cents: price
    });

    if (
      options.venuePackage &&
      options.venuePackage.packageId !== 'space-only'
    ) {
      lines.push({
        id: 'venue-package',
        label: VENUE_PACKAGES.find(
          (item) =>
            item.id === options.venuePackage.packageId
        ).label,
        cents: null
      });
    }
  }

  services.forEach((service) => {
    const selected = getServicePackages(
      service,
      event
    ).find(
      (item) =>
        item.id === options.servicePackages[service]
    );

    lines.push({
      id: `service-${service}`,
      label: selected
        ? `${service} · ${selected.label}`
        : service,
      cents: selected?.cents ?? null
    });
  });

  const totalCents = lines.reduce(
    (total, line) =>
      total + (line.cents ?? 0),
    0
  );

  const unpricedCount = lines.filter(
    (line) => line.cents === null
  ).length;

  const budgetCents = toCents(event.plannedBudget);

  return {
    lines,
    totalCents,
    unpricedCount,
    overBudget:
      budgetCents !== null &&
      totalCents > budgetCents,
    remainingCents:
      budgetCents === null
        ? null
        : budgetCents - totalCents
  };
}