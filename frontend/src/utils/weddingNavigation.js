const WEDDING_SERVICE_SECTIONS = Object.freeze({
  photography: 'wedding-service-photography',
  decoration: 'wedding-service-decoration',
  catering: 'wedding-service-catering',
  planning: 'wedding-service-planning',
  entertainment: 'wedding-service-entertainment'
});

export function getWeddingServiceSectionId(category) {
  if (
    !Object.prototype.hasOwnProperty.call(
      WEDDING_SERVICE_SECTIONS,
      category
    )
  ) {
    return null;
  }

  return WEDDING_SERVICE_SECTIONS[category];
}

export function scrollToWeddingService(category) {
  const sectionId = getWeddingServiceSectionId(category);

  if (!sectionId || typeof document === 'undefined') {
    return false;
  }

  const section = document.getElementById(sectionId);

  if (
    !section ||
    typeof section.scrollIntoView !== 'function'
  ) {
    return false;
  }

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

  section.scrollIntoView({
    behavior: prefersReducedMotion ? 'instant' : 'smooth',
    block: 'start'
  });

  return true;
}