
import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import WeddingSearch from '../components/WeddingSearch';
import PopularWeddingSettings from '../components/PopularWeddingSettings';
import WeddingVenues from './WeddingVenues';
import './Wedding.css';
import './WeddingHero.css';

const SLIDE_INTERVAL = 8000;
const TRANSITION_DURATION = 1500;
const IMAGE_LOAD_TIMEOUT = 10000;

const imageDirectory =
  `${process.env.PUBLIC_URL}/images/wedding-hero`;

const weddingImages = [
  'overview-tables-dance-floor-wedding-villa-lake-como.jpg',
  '72576b02-4d78-4972-b04e-a01a5cf68a80.jpg',
  '0c4c5e370fd1db9e144a0685a1206d3a.jpg',
  '38ff2ebe-bd46-4566-9613-353fb9d75ea5.jpg',
  'location-chateau-mariage.webp',
  '7d4ab83c-5378-4b2f-ba9c-3afeaac3b020.jpg',
  '69e725adfb123f64cfb408dec38b4847.jpg',
  'cb0457425f767aaf0beb3eb4880adf964a8d7e7b-1536x1024.png',
  'b3f15c9f7950e4b4007b2fd5342d309a.jpg',
  '56707d8a-6de8-4d64-ae90-b38117ca8d5e.jpg'
].map((filename) => `${imageDirectory}/${filename}`);

function getReducedMotionPreference() {
  return typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function WeddingHero() {
  const [currentIndex, setCurrentIndex] = useState(null);
  const [previousIndex, setPreviousIndex] = useState(null);
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [readyIndex, setReadyIndex] = useState(null);
  const [failedIndices, setFailedIndices] = useState([]);
  const [isPaused, setIsPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(
    getReducedMotionPreference
  );

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      return undefined;
    }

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
    if (
      candidateIndex === null ||
      candidateIndex === currentIndex
    ) {
      return undefined;
    }

    let cancelled = false;
    let settled = false;

    const image = new Image();

    const handleFailure = () => {
      if (cancelled || settled) return;

      settled = true;
      clearTimeout(timeout);

      setFailedIndices((previous) =>
        previous.includes(candidateIndex)
          ? previous
          : [...previous, candidateIndex]
      );

      setReadyIndex(null);
    };

    const handleSuccess = () => {
      if (cancelled || settled) return;

      settled = true;
      clearTimeout(timeout);
      setReadyIndex(candidateIndex);
    };

    const timeout = setTimeout(
      handleFailure,
      IMAGE_LOAD_TIMEOUT
    );

    image.onload = () => {
      if (typeof image.decode === 'function') {
        image.decode().then(
          handleSuccess,
          handleFailure
        );
      } else {
        handleSuccess();
      }
    };

    image.onerror = handleFailure;
    image.src = weddingImages[candidateIndex];

    return () => {
      cancelled = true;
      clearTimeout(timeout);
      image.onload = null;
      image.onerror = null;
    };
  }, [candidateIndex, currentIndex]);

  useEffect(() => {
    if (
      candidateIndex === null ||
      !failedIndices.includes(candidateIndex)
    ) {
      return;
    }

    let nextIndex = null;

    for (
      let offset = 1;
      offset <= weddingImages.length;
      offset += 1
    ) {
      const index =
        (candidateIndex + offset) % weddingImages.length;

      if (
        index !== currentIndex &&
        !failedIndices.includes(index)
      ) {
        nextIndex = index;
        break;
      }
    }

    setCandidateIndex(nextIndex);
  }, [candidateIndex, currentIndex, failedIndices]);

  useEffect(() => {
    if (currentIndex !== null || readyIndex === null) {
      return;
    }

    setCurrentIndex(readyIndex);
    setReadyIndex(null);
  }, [currentIndex, readyIndex]);

  useEffect(() => {
    if (currentIndex === null) return;

    let nextIndex = null;

    for (
      let offset = 1;
      offset < weddingImages.length;
      offset += 1
    ) {
      const index =
        (currentIndex + offset) % weddingImages.length;

      if (!failedIndices.includes(index)) {
        nextIndex = index;
        break;
      }
    }

    setCandidateIndex(nextIndex);
  }, [currentIndex, failedIndices]);

  useEffect(() => {
    if (
      currentIndex === null ||
      readyIndex === null ||
      readyIndex === currentIndex ||
      isPaused ||
      reducedMotion
    ) {
      return undefined;
    }

    const timeout = setTimeout(() => {
      setPreviousIndex(currentIndex);
      setCurrentIndex(readyIndex);
      setReadyIndex(null);
    }, SLIDE_INTERVAL);

    return () => clearTimeout(timeout);
  }, [
    currentIndex,
    readyIndex,
    isPaused,
    reducedMotion
  ]);

  useEffect(() => {
    if (previousIndex === null) {
      return undefined;
    }

    const timeout = setTimeout(() => {
      setPreviousIndex(null);
    }, TRANSITION_DURATION);

    return () => clearTimeout(timeout);
  }, [previousIndex]);

  const visibleIndices = [
    previousIndex,
    currentIndex
  ].filter((index) => index !== null);

  const canRotate =
    !reducedMotion &&
    weddingImages.length - failedIndices.length > 1;

  return (
    <section className="wedding-hero wedding-hero-enhanced">
      <div
        className="wedding-hero-slides"
        aria-hidden="true"
      >
        {visibleIndices.map((index) => (
          <div
            className={
              `wedding-hero-slide ${
                index === currentIndex
                  ? 'active'
                  : 'previous'
              }`
            }
            key={index}
          >
            <img
              src={weddingImages[index]}
              alt=""
              loading="eager"
              decoding="async"
            />
          </div>
        ))}
      </div>

      <div className="wedding-hero-overlay"></div>

      <div className="wedding-hero-content">
        <span className="wedding-eyebrow">
          THE WEDDING COLLECTION
        </span>

        <h1>
          Your dream
          <br />
          wedding,
          <br />
          <span>beautifully</span>
          <br />
          <span>imagined.</span>
        </h1>

        <p>
          Discover beautiful wedding inspiration, explore stunning
          venues and find everything you need to create your
          perfect celebration.
        </p>
      </div>

      {canRotate && (
        <button
          type="button"
          className="wedding-hero-playback"
          aria-label={
            isPaused
              ? 'Resume wedding slideshow'
              : 'Pause wedding slideshow'
          }
          onClick={() => setIsPaused((previous) => !previous)}
        >
          {isPaused ? (
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M7 5h4v14H7zm6 0h4v14h-4z" />
            </svg>
          )}
        </button>
      )}
    </section>
  );
}

function Wedding() {
  return (
    <div className="wedding-page">
      <Navbar />

      <main>
        <WeddingHero />

        <WeddingSearch />

        <PopularWeddingSettings />

        <WeddingVenues />

        <section
          className="wedding-marketplace"
          id="wedding-marketplace"
        >
          <span className="wedding-eyebrow">
            FIND EVERYTHING YOU NEED
          </span>

          <h2>
            Explore the wedding
            <br />
            <span>marketplace.</span>
          </h2>

          <p>
            From extraordinary venues to the finest wedding
            professionals, discover everything for your special day.
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default Wedding;
