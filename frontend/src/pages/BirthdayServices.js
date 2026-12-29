
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { demoListingsEnabled } from '../utils/demoListings';
import { birthdayServices as originalBirthdayServices } from '../data/birthdayServices';
import { venues } from '../data/venues';
import './BirthdayServices.css';

const birthdayTheme = {
  venues: {
    accent: '#a65d49',
    background: '#f4e4d9'
  },
  photography: {
    accent: '#a65d49',
    background: '#f5e6dc'
  },
  decoration: {
    accent: '#bd795e',
    background: '#f7e6dc'
  },
  catering: {
    accent: '#a85d48',
    background: '#f4e2d8'
  },
  entertainment: {
    accent: '#a65d49',
    background: '#f6e7dc'
  },
  planning: {
    accent: '#987052',
    background: '#f3e8dc'
  }
};

const venueCategory = {
  id: 'venues',
  chapter: '01',
  eyebrow: 'FIND YOUR PERFECT SETTING',
  name: 'Birthday Venues',
  navigationLabel: 'Venues',
  title: 'A beautiful place for your celebration.',
  description:
    'Discover wonderful places for your birthday, from elegant gardens and luxurious hotels to beautiful beachfront settings. Find the perfect atmosphere for your special day.',
  theme: 'light',
  layout: 'image-left',
  icon: 'venues',
  image: '/images/birthday-discovery/birthday-venue.jpg',
  imageAlt: 'Beautiful birthday celebration venue',
  actionLabel: 'Explore birthday venues',
  accent: birthdayTheme.venues.accent,
  background: birthdayTheme.venues.background,
  collections: venues.map((venue) => ({
    id: venue.id,
    title: venue.name,
    providerName: venue.name,
    specialty: `${venue.type} · ${venue.city}`,
    description:
      `${venue.description} Capacity: ${venue.capacity} guests. Price: ${venue.price.toLocaleString()} ${venue.currency}.`,
    image:
      venue.images?.[0] ||
      '/images/birthday-discovery/birthday-venue.jpg',
    venueId: venue.id,
    address: venue.address,
    capacity: venue.capacity,
    price: venue.price,
    currency: venue.currency
  }))
};

const birthdayCategories = [
  venueCategory,
  ...originalBirthdayServices
    .filter((category) => category.id !== 'venues')
    .map((category, index) => ({
      ...category,
      chapter: String(index + 2).padStart(2, '0'),
      accent: birthdayTheme[category.id]?.accent || '#a65d49',
      background:
        birthdayTheme[category.id]?.background || '#f4e4d9',
      collections: category.collections.map((collection) => ({
        ...collection,
        providerName:
          collection.providerName || collection.title,
        specialty:
          collection.specialty || category.navigationLabel
      }))
    }))
    .sort((a, b) => {
      const order = [
        'photography',
        'decoration',
        'catering',
        'entertainment',
        'planning'
      ];

      return order.indexOf(a.id) - order.indexOf(b.id);
    })
];

function BirthdayProviderCard({
  collection,
  selected,
  onSelect
}) {
  return (
    <button
      type="button"
      className={`birthday-editorial-card${selected ? ' selected' : ''}`}
      aria-pressed={selected}
      onClick={() => onSelect(collection)}
    >
      <div className="birthday-editorial-card-image">
        <img
          src={collection.image}
          alt={collection.specialty}
          loading="lazy"
        />

        <span className="birthday-editorial-card-check">
          {selected ? '✓' : '+'}
        </span>

        {selected && (
          <span className="birthday-editorial-selected-label">
            Your selection
          </span>
        )}
      </div>

      <div className="birthday-editorial-card-content">
        <span className="birthday-editorial-specialty">
          {collection.specialty}
        </span>

        <h4>{collection.providerName}</h4>

        <p>{collection.description}</p>

        <span className="birthday-editorial-card-action">
          {selected ? 'Selected ✓' : 'Select this option ↗'}
        </span>
      </div>
    </button>
  );
}

function BirthdayCategory({
  category,
  selectedProvider,
  onSelect
}) {
  const collections = category.collections.filter(
    (collection) => !collection.marketplaceOnly
  );

  return (
    <div
      className="birthday-editorial-category"
      style={{
        '--birthday-service-accent': category.accent,
        '--birthday-service-background': category.background
      }}
    >
      <div
        className={`birthday-editorial-intro ${category.layout}`}
      >
        <div className="birthday-editorial-copy">
          <span className="birthday-editorial-chapter">
            COLLECTION {category.chapter}
          </span>

          <span className="birthday-editorial-eyebrow">
            {category.eyebrow}
          </span>

          <h3>{category.title}</h3>

          <div
            className="birthday-editorial-ornament"
            aria-hidden="true"
          >
            <span />
            <i>✧</i>
            <span />
          </div>

          <p>{category.description}</p>

          <span className="birthday-editorial-intro-note">
            Discover your favorite collection below.
          </span>
        </div>

        <div className="birthday-editorial-hero-image">
          <img
            src={category.image}
            alt={category.imageAlt}
          />

          <span>{category.name}</span>
        </div>
      </div>

      <div className="birthday-editorial-collections">
        <div className="birthday-editorial-collection-heading">
          <span className="birthday-editorial-eyebrow">
            FIND YOUR PERFECT MATCH
          </span>

          <h3>Choose your favorite.</h3>

          <p>
            Select one of these options to add to your
            birthday collection.
          </p>
        </div>

        <div className="birthday-editorial-card-grid">
          {collections.map((collection) => (
            <BirthdayProviderCard
              key={collection.id}
              collection={collection}
              selected={selectedProvider?.id === collection.id}
              onSelect={onSelect}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function BirthdaySelectionReview({
  selections,
  onChange,
  onRemove,
  onBack
}) {
  const selectedCategories = birthdayCategories.filter(
    (category) => selections[category.id]
  );

  return (
    <div className="birthday-editorial-review">
      <div className="birthday-editorial-review-heading">
        <span className="birthday-editorial-eyebrow">
          YOUR CELEBRATION, YOUR WAY
        </span>

        <h3>Your birthday collection.</h3>

        <p>
          Every beautiful detail you have chosen,
          brought together in one place.
        </p>
      </div>

      {selectedCategories.length === 0 ? (
        <div className="birthday-editorial-empty">
          <span aria-hidden="true">✧</span>

          <h4>Your collection is waiting.</h4>

          <p>
            Explore the birthday services and select
            the ones that feel right for you.
          </p>
        </div>
      ) : (
        <div className="birthday-editorial-review-grid">
          {selectedCategories.map((category) => {
            const provider = selections[category.id];

            return (
              <article
                key={category.id}
                className="birthday-editorial-review-card"
                style={{
                  '--birthday-service-accent': category.accent,
                  '--birthday-service-background':
                    category.background
                }}
              >
                <img
                  src={provider.image}
                  alt={provider.specialty}
                  loading="lazy"
                />

                <div className="birthday-editorial-review-content">
                  <span className="birthday-editorial-eyebrow">
                    {category.name}
                  </span>

                  <h4>{provider.providerName}</h4>

                  <p>{provider.specialty}</p>

                  <div className="birthday-editorial-review-actions">
                    <button
                      type="button"
                      onClick={() => onChange(category.id)}
                      aria-label={`Change ${category.name}`}
                    >
                      Change
                    </button>

                    <button
                      type="button"
                      onClick={() => onRemove(category.id)}
                      aria-label={`Remove ${category.name}`}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <p className="birthday-editorial-review-note">
        Your selections are for inspiration only.
        No booking or payment has been created.
      </p>

      <button
        type="button"
        className="birthday-editorial-primary"
        onClick={onBack}
      >
        ← Back to collections
      </button>
    </div>
  );
}

function BirthdayServices() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [selections, setSelections] = useState({});
  const [showSummary, setShowSummary] = useState(false);
  const [returnToReview, setReturnToReview] = useState(false);

  const sectionRef = useRef(null);

  const activeCategory = birthdayCategories[activeIndex];
  const selectedProvider = selections[activeCategory.id];
  const selectedCount = Object.keys(selections).length;
  const totalCategories = birthdayCategories.length;

  const scrollToSection = () => {
    const reducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    sectionRef.current?.scrollIntoView?.({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start'
    });
  };

  const openCategory = (index) => {
    setActiveIndex(index);
    setShowSummary(false);
    setReturnToReview(false);
    scrollToSection();
  };

  const openReview = () => {
    setShowSummary(true);
    setReturnToReview(false);
    scrollToSection();
  };

  const selectProvider = (collection) => {
    setSelections((current) => ({
      ...current,
      [activeCategory.id]: collection
    }));
  };

  const removeSelection = (categoryId) => {
    setSelections((current) => {
      const updated = { ...current };
      delete updated[categoryId];
      return updated;
    });
  };

  const changeSelection = (categoryId) => {
    const index = birthdayCategories.findIndex(
      (category) => category.id === categoryId
    );

    if (index !== -1) {
      setActiveIndex(index);
      setShowSummary(false);
      setReturnToReview(true);
      scrollToSection();
    }
  };

  const advanceCategory = () => {
    if (
      returnToReview ||
      activeIndex === totalCategories - 1
    ) {
      openReview();
      return;
    }

    openCategory(activeIndex + 1);
  };

  const confirmSelection = () => {
    if (selectedProvider) {
      advanceCategory();
    }
  };

  const skipCategory = () => {
    removeSelection(activeCategory.id);
    advanceCategory();
  };

  const goBack = () => {
    if (returnToReview) {
      openReview();
      return;
    }

    if (activeIndex > 0) {
      openCategory(activeIndex - 1);
    }
  };

  const getConfirmLabel = () => {
    if (returnToReview) {
      return 'Confirm & return to review';
    }

    if (activeIndex === totalCategories - 1) {
      return 'Confirm & review';
    }

    return 'Confirm & continue';
  };

  return (
    <section
      ref={sectionRef}
      className="birthday-services birthday-editorial"
      id="birthday-services"
      aria-labelledby="birthday-services-title"
    >
      <div className="birthday-editorial-heading">
        <span className="birthday-editorial-eyebrow">
          THE BIRTHDAY COLLECTION
        </span>

        <h2 id="birthday-services-title">
          Make every detail{' '}
          <em>beautifully yours.</em>
        </h2>

        <p>
          Explore, choose and bring together the details
          that make your birthday worth remembering.
        </p>

        <span className="birthday-editorial-demo">
          Sample providers · Inspiration collection
        </span>
      </div>

      <nav
        className="birthday-editorial-navigation"
        aria-label="Birthday service categories"
      >
        {birthdayCategories.map((category, index) => (
          <button
            key={category.id}
            type="button"
            className={[
              'birthday-editorial-step',
              !showSummary && activeIndex === index
                ? 'active'
                : '',
              selections[category.id] ? 'completed' : ''
            ].filter(Boolean).join(' ')}
            aria-current={
              !showSummary && activeIndex === index
                ? 'step'
                : undefined
            }
            onClick={() => openCategory(index)}
          >
            <span className="birthday-editorial-step-number">
              {selections[category.id]
                ? '✓'
                : category.chapter}
            </span>

            <span>{category.navigationLabel}</span>
          </button>
        ))}

        <button
          type="button"
          className={[
            'birthday-editorial-step',
            showSummary ? 'active' : ''
          ].filter(Boolean).join(' ')}
          aria-current={showSummary ? 'step' : undefined}
          onClick={openReview}
        >
          <span className="birthday-editorial-step-number">
            07
          </span>

          <span>Review</span>
        </button>
      </nav>

      <div className="birthday-editorial-progress">
        <span>
          {showSummary
            ? 'Your birthday collection'
            : `Collection ${activeIndex + 1} of ${totalCategories}`}
        </span>

        <div className="birthday-editorial-progress-track">
          <div
            className="birthday-editorial-progress-fill"
            style={{
              width: `${
                showSummary
                  ? 100
                  : ((activeIndex + 1) / totalCategories) * 100
              }%`
            }}
          />
        </div>

        <output>
          {selectedCount} of {totalCategories} selected
        </output>
      </div>

      {showSummary ? (
        <BirthdaySelectionReview
          selections={selections}
          onChange={changeSelection}
          onRemove={removeSelection}
          onBack={() => openCategory(activeIndex)}
        />
      ) : (
        <>
          <BirthdayCategory
            key={activeCategory.id}
            category={activeCategory}
            selectedProvider={selectedProvider}
            onSelect={selectProvider}
          />

          <div className="birthday-editorial-controls">
            <button
              type="button"
              className="birthday-editorial-secondary"
              disabled={activeIndex === 0 && !returnToReview}
              onClick={goBack}
            >
              {returnToReview ? '← Back to review' : '← Previous'}
            </button>

            <div className="birthday-editorial-selection-status">
              <output>
                {selectedProvider
                  ? `${selectedProvider.providerName} selected`
                  : 'Choose your favorite collection'}
              </output>
            </div>

            <div className="birthday-editorial-next-actions">
              <button
                type="button"
                className="birthday-editorial-secondary"
                onClick={skipCategory}
              >
                Skip
              </button>

              <button
                type="button"
                className="birthday-editorial-primary"
                disabled={!selectedProvider}
                onClick={confirmSelection}
              >
                {getConfirmLabel()}{' '}
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </>
      )}

      <div className="birthday-editorial-bottom">
        <p>
          Every service is optional.
          Choose only what makes your celebration special.
        </p>

        {!showSummary && (
          <button
            type="button"
            onClick={openReview}
          >
            Review my selections ↗
          </button>
        )}
      </div>
    </section>
  );
}

export default function BirthdayServicesPage() {
  if (demoListingsEnabled) return <BirthdayServices />;
  return (
    <section className="birthday-plan" aria-label="Plan your birthday celebration">
      <div>
        <p><span aria-hidden="true">✦</span> Choose venues and services for your birthday celebration.</p>
        <Link to="/event-builder?mode=new&type=BIRTHDAY">Start Planning <span aria-hidden="true">→</span></Link>
      </div>
      <nav aria-label="Birthday marketplace">
        <Link to="/venues?occasion=birthday">Browse birthday venues</Link>
        {['photography', 'decoration', 'catering', 'entertainment', 'planning', 'sound-lighting', 'other'].map(category =>
          <Link key={category} to={'/services/' + category + '?occasion=birthday'}>
            {category === 'sound-lighting' ? 'Sound & lighting' : category[0].toUpperCase() + category.slice(1)}
          </Link>
        )}
      </nav>
    </section>
  );
}
