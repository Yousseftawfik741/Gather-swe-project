import {
  getWeddingServiceSectionId,
  scrollToWeddingService
} from './weddingNavigation';

describe('Wedding service navigation', () => {
  test.each([
    ['photography', 'wedding-service-photography'],
    ['decoration', 'wedding-service-decoration'],
    ['catering', 'wedding-service-catering'],
    ['planning', 'wedding-service-planning'],
    ['entertainment', 'wedding-service-entertainment']
  ])('maps %s to its correct section', (category, id) => {
    expect(getWeddingServiceSectionId(category)).toBe(id);
  });

  test.each([
    'venues',
    'unknown',
    '',
    null,
    undefined,
    '__proto__',
    'constructor'
  ])('rejects unsupported category %s', (category) => {
    expect(getWeddingServiceSectionId(category)).toBeNull();
  });

  test('does not scroll for venue searches', () => {
    expect(scrollToWeddingService('venues')).toBe(false);
  });

  test('handles a missing service section safely', () => {
    expect(scrollToWeddingService('photography')).toBe(false);
  });

  test('scrolls to the correct service section', () => {
    const scrollIntoView = jest.fn();

    const lookup = jest
      .spyOn(document, 'getElementById')
      .mockReturnValue({ scrollIntoView });

    try {
      expect(scrollToWeddingService('photography')).toBe(true);

      expect(lookup).toHaveBeenCalledWith(
        'wedding-service-photography'
      );

      expect(scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'start'
      });
    } finally {
      lookup.mockRestore();
    }
  });

  test('handles sections without scrolling support', () => {
    const lookup = jest
      .spyOn(document, 'getElementById')
      .mockReturnValue({});

    try {
      expect(scrollToWeddingService('planning')).toBe(false);
    } finally {
      lookup.mockRestore();
    }
  });
});