import { useState } from 'react';

import WeddingSearchIcon from './WeddingSearchIcon';
import WeddingServiceSection from './WeddingServiceSection';

import {
  weddingMarketplaceIntroduction,
  weddingServices,
  weddingMarketplaceClosing,
  getWeddingServiceById,
  getWeddingCollectionById
} from '../data/weddingServices';

import './WeddingMarketplace.css';

function WeddingMarketplace() {
  const [selection, setSelection] = useState(null);

  const introduction = weddingMarketplaceIntroduction;
  const closing = weddingMarketplaceClosing;

  function handleExplore(serviceId, collectionId) {
    const service = getWeddingServiceById(serviceId);

    if (!service) {
      return;
    }

    const collection = collectionId
      ? getWeddingCollectionById(serviceId, collectionId)
      : null;

    if (collectionId && !collection) {
      return;
    }

    setSelection({
      serviceId: service.id,
      serviceName: service.name,
      collectionId: collection?.id ?? null,
      collectionName: collection?.title ?? null
    });
  }

  function handleStartPlanning() {
    setSelection({
      planning: true
    });
  }

  return (
    <section
      id="wedding-marketplace"
      className="wm-marketplace"
      aria-labelledby="wm-marketplace-heading"
    >
      <header className="wm-introduction">
        <div className="wm-introduction-copy">
          <span className="wm-introduction-eyebrow">
            {introduction.eyebrow}
          </span>

          <h2 id="wm-marketplace-heading">
            {introduction.title}
          </h2>

          <p>{introduction.description}</p>

          <div
            className="wm-introduction-ornament"
            aria-hidden="true"
          >
            <span />
            <span className="wm-ornament-diamond" />
            <span />
          </div>
        </div>

        <div
          className="wm-introduction-gallery"
          aria-hidden="true"
        >
          {introduction.images.map((image, index) => (
            <div
              key={image}
              className={`wm-intro-image wm-intro-image-${index + 1}`}
            >
              <img
                src={image}
                alt=""
                loading="lazy"
                decoding="async"
              />
            </div>
          ))}
        </div>

        <nav
          className="wm-category-navigation"
          aria-label="Wedding service categories"
        >
          {weddingServices.map((service) => (
            <a
              key={service.id}
              href={`#wedding-service-${service.id}`}
              className="wm-category-link"
            >
              <WeddingSearchIcon name={service.icon} />

              <span>{service.navigationLabel}</span>
            </a>
          ))}
        </nav>
      </header>

      <div className="wm-service-journey">
        {weddingServices.map((service) => (
          <WeddingServiceSection
            key={service.id}
            service={service}
            onExplore={handleExplore}
          />
        ))}
      </div>

      <footer className="wm-closing">
        <div className="wm-closing-content">
          <span className="wm-closing-eyebrow">
            {closing.eyebrow}
          </span>

          <h3>{closing.title}</h3>

          <p>{closing.description}</p>

          <button
            type="button"
            className="wm-closing-action"
            onClick={handleStartPlanning}
          >
            <span>{closing.actionLabel}</span>

            <WeddingSearchIcon name="arrow" />
          </button>
        </div>
      </footer>

      <div
        className="wm-selection-region"
        role="status"
        aria-live="polite"
      >
        {selection && (
          <div className="wm-selection-panel">
            <div className="wm-selection-copy">
              <strong>
                {selection.planning
                  ? 'Your wedding journey'
                  : selection.collectionName ||
                    selection.serviceName}
              </strong>

              <p>
                {selection.planning
                  ? 'The event planning experience will be connected when the event builder integration is ready.'
                  : 'Collection selected. Provider listings and booking will be connected when marketplace integration is ready.'}
              </p>
            </div>

            <button
              type="button"
              className="wm-selection-dismiss"
              aria-label="Dismiss marketplace selection"
              onClick={() => setSelection(null)}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default WeddingMarketplace;