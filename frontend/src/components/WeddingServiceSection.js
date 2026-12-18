
import WeddingSearchIcon from './WeddingSearchIcon';

function WeddingCollectionCard({
  service,
  collection,
  onExplore
}) {
  return (
    <article className="wm-collection-card">
      <div className="wm-collection-image">
        <img
          src={collection.image}
          alt=""
          loading="lazy"
          decoding="async"
        />
      </div>

      <div className="wm-collection-content">
        <h4>{collection.title}</h4>

        <p>{collection.description}</p>

        <button
          type="button"
          className="wm-collection-link"
          aria-label={`Explore ${collection.title}`}
          onClick={() => onExplore(service.id, collection.id)}
        >
          <span>Explore collection</span>

          <WeddingSearchIcon name="arrow" />
        </button>
      </div>
    </article>
  );
}

function WeddingServiceSection({
  service,
  onExplore
}) {
  const sectionId = `wedding-service-${service.id}`;
  const headingId = `${sectionId}-heading`;
  const collectionsId = `${sectionId}-collections`;

  const sectionClassName = [
    'wm-service-section',
    `wm-theme-${service.theme}`,
    `wm-layout-${service.layout}`
  ].join(' ');

  return (
    <section
      id={sectionId}
      className={sectionClassName}
      aria-labelledby={headingId}
    >
      <div className="wm-service-container">
        <div className="wm-service-feature">
          <div className="wm-service-visual">
            <img
              src={service.image}
              alt={service.imageAlt}
              loading="lazy"
              decoding="async"
            />
          </div>

          <div className="wm-service-copy">
            <div className="wm-service-eyebrow">
              <span className="wm-chapter-number">
                {service.chapter}
              </span>

              <span className="wm-eyebrow-line" />

              <span>{service.eyebrow}</span>
            </div>

            <div className="wm-service-category">
              <WeddingSearchIcon name={service.icon} />

              <span>{service.name}</span>
            </div>

            <h3 id={headingId}>
              {service.title}
            </h3>

            <p className="wm-service-description">
              {service.description}
            </p>

            {service.layout !== 'panoramic' && (
              <a
                className="wm-service-action"
                href={`#${collectionsId}`}
              >
                <span>{service.actionLabel}</span>

                <WeddingSearchIcon name="arrow" />
              </a>
            )}
          </div>
        </div>

        <div
          id={collectionsId}
          className="wm-service-collections"
        >
          <div className="wm-collections-heading">
            <span>CURATED FOR YOUR CELEBRATION</span>

            <h4>Discover the collections.</h4>
          </div>

          <div className="wm-collections-grid">
            {service.collections.map((collection) => (
              <WeddingCollectionCard
                key={collection.id}
                service={service}
                collection={collection}
                onExplore={onExplore}
              />
            ))}
          </div>
        </div>

        {service.layout === 'panoramic' && (
          <div className="wm-panoramic-action">
            <button
              type="button"
              className="wm-service-action"
              onClick={() => onExplore(service.id)}
            >
              <span>{service.actionLabel}</span>

              <WeddingSearchIcon name="arrow" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default WeddingServiceSection;
