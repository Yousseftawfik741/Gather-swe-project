import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import './EventCategories.css';

const categories = [
  {
    id: 1,
    anchor: 'category-weddings',
    title: 'Weddings',
    description: 'Create the wedding celebration you have always imagined.',
    image: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=85',
    label: 'Love & Elegance',
    path: '/events/weddings',
    ariaLabel: 'Explore weddings'
  },
  {
    id: 2,
    anchor: 'category-birthdays',
    title: 'Birthdays',
    description: 'Make every birthday a moment worth remembering.',
    image: 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=900&q=85',
    label: 'Celebrate Life',
    path: '/events/birthdays',
    ariaLabel: 'Explore birthdays'
  },
  {
    id: 3,
    anchor: 'category-celebrations',
    title: 'Parties & Celebrations',
    description: 'Bring people together for unforgettable moments.',
    image: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=85',
    label: 'Make It Special',
    path: '/events/celebrations',
    ariaLabel: 'Explore parties and celebrations'
  },
  {
    id: 4,
    anchor: 'category-corporate',
    title: 'Corporate Events',
    description: 'Create professional events that leave a lasting impression.',
    image: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=85',
    label: 'Business & Beyond'
  },
  {
    id: 5,
    anchor: 'category-entertainment',
    title: 'Live Entertainment',
    description: 'Discover concerts, singers, comedy and live performances.',
    image: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=900&q=85',
    label: 'Feel The Moment'
  }
];

const scrollTargets = new Set([
  'events',
  ...categories.map((category) => category.anchor)
]);

function scrollToHomepageDestination(hash) {
  if (hash === '#home') {
    window.scrollTo(0, 0);
    return;
  }

  const targetId = hash.slice(1);

  if (!scrollTargets.has(targetId)) {
    return;
  }

  const target = document.getElementById(targetId);

  target?.scrollIntoView?.({
    behavior: 'auto',
    block: targetId === 'events' ? 'start' : 'center'
  });
}

function CategoryContent({ category }) {
  return (
    <>
      <div className="category-image">
        <img
          src={category.image}
          alt={category.title}
          loading="lazy"
          decoding="async"
        />

        <div className="category-image-overlay"></div>

        <span className="category-label">
          {category.label}
        </span>
      </div>

      <div className="category-info">
        <div className="category-text">
          <h3>{category.title}</h3>
          <p>{category.description}</p>
        </div>

        <span
          className="category-arrow"
          aria-hidden="true"
        >
          ↗
        </span>
      </div>
    </>
  );
}

function EventCategories() {
  const location = useLocation();

  useEffect(() => {
    scrollToHomepageDestination(location.hash);
  }, [location]);

  return (
    <section className="event-categories" id="events">
      <div className="categories-heading">
        <span className="categories-eyebrow">
          EXPLORE GATHER
        </span>

        <h2>
          Find the perfect event
          <br />
          for <span>every occasion.</span>
        </h2>

        <p>
          Whatever you're celebrating, find inspiration
          and everything you need to make it special.
        </p>
      </div>

      <div className="categories-grid">
        {categories.map((category) => (
          category.path ? (
            <Link
              key={category.id}
              id={category.anchor}
              to={category.path}
              className="category-card"
              aria-label={category.ariaLabel}
              style={{
                textDecoration: 'none',
                color: 'inherit'
              }}
              onClick={() => window.scrollTo(0, 0)}
            >
              <CategoryContent category={category} />
            </Link>
          ) : (
            <article
              id={category.anchor}
              className="category-card"
              key={category.id}
            >
              <CategoryContent category={category} />
            </article>
          )
        ))}
      </div>
    </section>
  );
}

export default EventCategories;