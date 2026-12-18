
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import './BirthdayHero.css';

const birthdayImages = [
  {
    id: 'cake',
    image: '/images/birthday-discovery/birthday-cake.jpg',
    alt: 'Elegant birthday cake with glowing candles',
    eyebrow: 'GATHER — BIRTHDAY COLLECTION',
    title: 'Beautiful Birthday Moments'
  },
  {
    id: 'balloons',
    image: '/images/birthday-discovery/birthday-balloons.jpg',
    alt: 'Beautiful birthday party decorations and balloons',
    eyebrow: 'GATHER — BIRTHDAY COLLECTION',
    title: 'Beautiful Party Themes'
  },
  {
    id: 'venue',
    image: '/images/birthday-discovery/birthday-venue.jpg',
    alt: 'Elegant outdoor birthday celebration venue',
    eyebrow: 'GATHER — BIRTHDAY COLLECTION',
    title: 'Extraordinary Birthday Venues'
  }
];

function BirthdayHero() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [previousIndex, setPreviousIndex] = useState(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setPreviousIndex(currentIndex);
      setCurrentIndex(
        (currentIndex + 1) % birthdayImages.length
      );
    }, 11000);

    return () => clearInterval(interval);
  }, [currentIndex]);

  useEffect(() => {
    if (previousIndex === null) return undefined;

    const timeout = setTimeout(() => {
      setPreviousIndex(null);
    }, 2600);

    return () => clearTimeout(timeout);
  }, [previousIndex]);

  const showSlide = (index) => {
    if (index === currentIndex) return;

    setPreviousIndex(currentIndex);
    setCurrentIndex(index);
  };

  return (
    <section
      className="birthday-hero"
      aria-labelledby="birthday-hero-title"
    >
      <div className="birthday-hero-slides">
        {birthdayImages.map((item, index) => (
          <div
            key={item.id}
            className={[
              'birthday-hero-slide',
              index === currentIndex ? 'active' : '',
              index === previousIndex ? 'previous' : ''
            ].filter(Boolean).join(' ')}
            aria-hidden="true"
          >
            <img
              src={item.image}
              alt=""
              loading={index === 0 ? 'eager' : 'lazy'}
              decoding="async"
            />
          </div>
        ))}
      </div>

      <div
        className="birthday-hero-overlay"
        aria-hidden="true"
      />

      <div className="birthday-hero-content">
        <span className="birthday-eyebrow">
          THE BIRTHDAY COLLECTION
        </span>

        <h1
          id="birthday-hero-title"
          className="birthday-heading birthday-hero-title"
        >
          Another year
          <br />
          deserves a bigger
          <br />
          <em>celebration.</em>
        </h1>

        <p className="birthday-description birthday-hero-description">
          Discover beautiful birthday inspiration, explore
          extraordinary celebrations and find everything you
          need to make your special day unforgettable.
        </p>

        <div className="birthday-hero-actions">
          <Link
            to="/event-builder?mode=new"
            className="gather-button gather-button-primary"
            onClick={() => window.scrollTo(0, 0)}
          >
            <span>Plan a Birthday</span>
            <span aria-hidden="true">→</span>
          </Link>

          <Link
            to="/venues"
            className="gather-button gather-button-outline"
            onClick={() => window.scrollTo(0, 0)}
          >
            Explore Venues
          </Link>

          <a
            href="#birthday-services"
            className="gather-button gather-button-outline"
          >
            Browse Services
          </a>
        </div>

        <div className="birthday-hero-note">
          <span aria-hidden="true">✧</span>
          <p>
            Every birthday deserves its own kind of magic.
          </p>
        </div>
      </div>

      <div className="birthday-hero-indicators">
        {birthdayImages.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className={
              index === currentIndex ? 'active' : ''
            }
            onClick={() => showSlide(index)}
            aria-label={`Show ${item.title}`}
            aria-pressed={index === currentIndex}
          />
        ))}
      </div>
    </section>
  );
}

export default BirthdayHero;
