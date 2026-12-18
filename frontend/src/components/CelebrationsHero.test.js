import {
  act,
  render,
  screen
} from '@testing-library/react';

import { MemoryRouter } from 'react-router-dom';

import CelebrationsHero from './CelebrationsHero';

const originalMatchMedia = Object.getOwnPropertyDescriptor(
  window,
  'matchMedia'
);

function mockMatchMedia(matches = false) {
  const mediaQuery = {
    matches,
    media: '(prefers-reduced-motion: reduce)',
    addEventListener: jest.fn(),
    removeEventListener: jest.fn()
  };

  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: jest.fn(() => mediaQuery)
  });

  return mediaQuery;
}

function renderHero() {
  return render(
    <MemoryRouter>
      <CelebrationsHero />
    </MemoryRouter>
  );
}

function getSlides(container) {
  return Array.from(
    container.querySelectorAll(
      '.celebrations-hero-slide'
    )
  );
}

function getActiveSlide(container) {
  return container.querySelector(
    '.celebrations-hero-slide.is-active'
  );
}

describe('Celebrations Hero', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockMatchMedia();
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();

    if (originalMatchMedia) {
      Object.defineProperty(
        window,
        'matchMedia',
        originalMatchMedia
      );
    } else {
      delete window.matchMedia;
    }
  });

  test('displays the main hero heading', () => {
    renderHero();

    expect(
      screen.getByRole('heading', {
        name: 'Make Every Occasion Unforgettable'
      })
    ).toBeInTheDocument();
  });

  test('displays the Celebrations page label', () => {
    renderHero();

    expect(
      screen.getByText('Parties & Celebrations')
    ).toBeInTheDocument();
  });

  test('provides accessible hero identification', () => {
    renderHero();

    expect(
      screen.getByRole('region', {
        name: 'Parties and celebrations'
      })
    ).toBeInTheDocument();
  });

  test('provides the Plan an Event navigation link', () => {
    renderHero();

    expect(
      screen.getByRole('link', {
        name: 'Plan an Event'
      })
    ).toHaveAttribute('href', '/event-builder');
  });

  test('provides the Explore Venues navigation link', () => {
    renderHero();

    expect(
      screen.getByRole('link', {
        name: 'Explore Venues'
      })
    ).toHaveAttribute('href', '/venues');
  });

  test('renders all six hero images', () => {
    const { container } = renderHero();

    expect(getSlides(container)).toHaveLength(6);
  });

  test('uses the correct first hero image', () => {
    const { container } = renderHero();

    const slides = getSlides(container);

    expect(slides[0].style.backgroundImage).toContain(
      '/images/celebrations/celebrations-hero.jpg'
    );
  });

  test('selects the first image by default', () => {
    const { container } = renderHero();

    const slides = getSlides(container);

    expect(getActiveSlide(container)).toBe(slides[0]);
  });

  test('maintains only one active hero image', () => {
    const { container } = renderHero();

    expect(
      container.querySelectorAll(
        '.celebrations-hero-slide.is-active'
      )
    ).toHaveLength(1);
  });

  test('changes to the next image after eight seconds', () => {
    const { container } = renderHero();

    const slides = getSlides(container);

    act(() => {
      jest.advanceTimersByTime(8000);
    });

    expect(getActiveSlide(container)).toBe(slides[1]);
  });

  test('cycles through all hero images', () => {
    const { container } = renderHero();

    const slides = getSlides(container);

    for (let index = 1; index < slides.length; index += 1) {
      act(() => {
        jest.advanceTimersByTime(8000);
      });

      expect(getActiveSlide(container)).toBe(
        slides[index]
      );
    }
  });

  test('returns to the first image after completing a cycle', () => {
    const { container } = renderHero();

    const slides = getSlides(container);

    act(() => {
      jest.advanceTimersByTime(48000);
    });

    expect(getActiveSlide(container)).toBe(slides[0]);
  });

  test('preserves the first image when reduced motion is enabled', () => {
    mockMatchMedia(true);

    const { container } = renderHero();

    const slides = getSlides(container);

    act(() => {
      jest.advanceTimersByTime(24000);
    });

    expect(getActiveSlide(container)).toBe(slides[0]);
  });

  test('reacts to changes in reduced motion preferences', () => {
    const mediaQuery = mockMatchMedia();

    const { container } = renderHero();

    const slides = getSlides(container);

    act(() => {
      jest.advanceTimersByTime(8000);
    });

    expect(getActiveSlide(container)).toBe(slides[1]);

    const handleChange =
      mediaQuery.addEventListener.mock.calls[0][1];

    act(() => {
      handleChange({ matches: true });
    });

    act(() => {
      jest.advanceTimersByTime(16000);
    });

    expect(getActiveSlide(container)).toBe(slides[1]);
  });

  test('cleans up the media query listener when unmounted', () => {
    const mediaQuery = mockMatchMedia();

    const { unmount } = renderHero();

    const handleChange =
      mediaQuery.addEventListener.mock.calls[0][1];

    unmount();

    expect(
      mediaQuery.removeEventListener
    ).toHaveBeenCalledWith(
      'change',
      handleChange
    );
  });
});