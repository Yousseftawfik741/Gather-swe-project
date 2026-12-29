import catalog from './servicePhotos.json';

const photos = {
  photography: '/images/birthday-services/photography-hero.jpg',
  catering: '/images/birthday-services/catering-hero.jpg',
  decoration: '/images/birthday-services/decoration-hero.jpg',
  planning: '/images/birthday-services/planning-hero.jpg',
  entertainment: '/images/birthday-services/entertainment-hero.jpg',
  'sound-lighting': '/images/wedding-marketplace/entertainment/garden-dj.png',
  other: '/images/celebrations/celebrations-hero.jpg'
};

const collections = {
  wedding: 'weddings', engagement: 'weddings', birthday: 'birthdays',
  business: 'corporate', conference: 'corporate', corporate: 'corporate',
  graduation: 'celebrations', anniversary: 'celebrations', 'private-party': 'celebrations',
  other: 'celebrations', live: 'live_entertainment'
};

const providerGroups = {
  weddings: ['EverBloom Events', 'Ivory Garden Events', 'Rosewood Weddings', 'Pearl Celebrations'],
  birthdays: ['JoyHouse Events', 'Birthday Boulevard', 'Happy Moments', 'Confetti House'],
  celebrations: ['Golden Moments', 'Velvet Celebrations', 'Grand Social', 'Celebration Corner'],
  corporate: ['Summit Events', 'Nexus Conferences', 'Horizon Business', 'Executive Gatherings'],
  live_entertainment: ['Encore Productions', 'Spotlight Entertainment', 'Rhythm House', 'Starlight Events']
};

function words(text) {
  return text.toLowerCase().replace(/videography/g, 'video').replace(/portraits/g, 'portrait')
    .replace(/audio|microphones?/g, 'sound').split(/[^a-z0-9]+/).filter(Boolean);
}

export function serviceCategoryImage(category, occasion, service = {}) {
  const name = service.name || '';
  const provider = service.providerName || '';
  const type = (occasion || service.supportedEventTypes?.[0] || '').toLowerCase();
  const home = Object.keys(providerGroups).find(group => providerGroups[group].includes(provider));
  const inferred = home || (/concert|festival|live performance|live production/i.test(name) ? 'live_entertainment' : null);
  const group = (!occasion || type === 'other' || type === 'private-party') && inferred
    ? inferred : collections[type];
  const photoCategory = category === 'other' && /photo booth/i.test(name) ? 'photography'
    : category === 'other' && /registration support/i.test(name) ? 'planning' : category;
  const key = group + '/' + photoCategory;
  const candidates = catalog[key];
  const root = process.env.PUBLIC_URL || '';
  if (!candidates) return Object.hasOwn(photos, category) ? root + photos[category] : null;

  const terms = new Set(words(name + ' ' + type));
  const video = terms.has('video');
  const booth = terms.has('booth');
  const choices = candidates.filter(file =>
    (!/Videography/.test(file) || video) &&
    (!/Photo_Booth/.test(file) || booth)
  );
  if (!choices.length) return Object.hasOwn(photos, category) ? root + photos[category] : null;
  const scores = choices.map(file => [...new Set(words(file))].reduce((score, term) => {
    if (!terms.has(term) || ['and', 'event', 'service', 'the'].includes(term)) return score;
    return score + (/^(booth|video|cake|dj|acoustic|portrait|jazz|graduation|buffet|lighting|sound|dessert|games)$/.test(term) ? 10 : 1);
  }, 0));
  const best = Math.max(...scores);
  const generalPhotography = photoCategory === 'photography' && !video && !booth &&
    !/portrait|headshot|graduation|anniversary|equipment|backstage|concert/i.test(name);
  const variation = !home || /cake|booth|videography|acoustic|dessert|sound system/i.test(name) ? 0 : 2;
  const matches = generalPhotography ? choices.filter(file => !/Equipment/.test(file))
    : choices.filter((_, index) => scores[index] >= best - variation);
  const position = Object.values(providerGroups).flat().indexOf(provider);
  const seed = Array.from(provider + name).reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) >>> 0, 0);
  return root + '/images/services/' + key + '/' + matches[(position < 0 ? seed : position) % matches.length] + '.jpg';
}
