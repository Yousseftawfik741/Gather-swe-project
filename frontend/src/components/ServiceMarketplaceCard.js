import WeddingSearchIcon from './WeddingSearchIcon';

function ServiceMarketplaceCard({
  category,
  collection,
  selected,
  onSelect
}) {
  return (
    <article
      className={[
        'sm-collection-card',
        selected
          ? 'sm-collection-card-selected'
          : ''
      ].filter(Boolean).join(' ')}
    >
      <div className="sm-card-image">
        <img
          src={collection.image}
          alt={collection.title}
          loading="lazy"
          decoding="async"
        />

        <span className="sm-card-image-label">
          THE WEDDING COLLECTION
        </span>

        {selected && (
          <span className="sm-card-selected-label">
            Selected
          </span>
        )}
      </div>

      <div className="sm-card-content">
        <span className="sm-card-category">
          {category.navigationLabel}
        </span>

        <h3>{collection.title}</h3>

        <p>{collection.description}</p>

        <div
          className="sm-card-divider"
          aria-hidden="true"
        />

        <button
          type="button"
          className="sm-card-action"
          aria-label={`Discover ${collection.title}`}
          aria-pressed={selected}
          onClick={() => onSelect(collection.id)}
        >
          <span>
            {selected
              ? 'Collection selected'
              : 'Discover collection'}
          </span>

          <WeddingSearchIcon name="arrow" />
        </button>
      </div>
    </article>
  );
}

export default ServiceMarketplaceCard;