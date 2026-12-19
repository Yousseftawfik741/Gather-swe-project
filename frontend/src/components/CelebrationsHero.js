
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import './CelebrationsHero.css';

const heroImages = [
  'celebrations-hero.jpg',
  'celebrations-hero-2.jpg',
  'celebrations-hero-3.jpg',
  'celebrations-hero-4.jpg',
  'celebrations-hero-5.jpg',
  'celebrations-hero-6.jpg'
];

function CelebrationsHero() {
  const [activeImage, setActiveImage] = useState(0);

  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    );

    const handleChange = (event) => {
      setReducedMotion(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);

    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      return undefined;
    }

    const interval = setInterval(() => {
      setActiveImage((previousImage) =>
        (previousImage + 1) % heroImages.length
      );
    }, 8000);

    return () => clearInterval(interval);
  }, [reducedMotion]);

  return (
    <section
      className="celebrations-hero"
      aria-label="Parties and celebrations"
    >
      <div
        className="celebrations-hero-backgrounds"
        aria-hidden="true"
      >
        {heroImages.map((image, index) => (
          <div
            key={image}
            className={`celebrations-hero-slide ${
              activeImage === index ? 'is-active' : ''
            }`}
            style={{
              backgroundImage: `url("${process.env.PUBLIC_URL}/images/celebrations/${image}")`
            }}
          />
        ))}
      </div>

      <div
        className="celebrations-hero-overlay"
        aria-hidden="true"
      />

      <div className="celebrations-hero-content">
        <span className="celebrations-hero-label">
          <span aria-hidden="true">✦</span>
          <span>Parties & Celebrations</span>
        </span>

        <h1>Make Every Occasion Unforgettable</h1>

        <p>
          Discover exceptional venues, talented professionals and
          everything you need to celebrate life's special moments.
        </p>

        <div className="celebrations-hero-actions">
          <Link
            to="/event-builder"
            className="celebrations-primary-button"
          >
            <span>Plan an Event</span>
            <span aria-hidden="true">→</span>
          </Link>

          <Link
            to="/venues"
            className="celebrations-secondary-button"
          >
            Explore Venues
          </Link>
        </div>
      </div>
    </section>
  );
}

export default CelebrationsHero;
