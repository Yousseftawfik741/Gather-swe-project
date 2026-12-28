const photos = {
  photography: '/images/birthday-services/photography-hero.jpg',
  catering: '/images/birthday-services/catering-hero.jpg',
  decoration: '/images/birthday-services/decoration-hero.jpg',
  planning: '/images/birthday-services/planning-hero.jpg',
  entertainment: '/images/birthday-services/entertainment-hero.jpg',
  'sound-lighting': '/images/wedding-marketplace/entertainment/garden-dj.png',
  other: '/images/celebrations/celebrations-hero.jpg'
};

export function serviceCategoryImage(category) {
  return Object.hasOwn(photos, category) ? (process.env.PUBLIC_URL || '') + photos[category] : null;
}
