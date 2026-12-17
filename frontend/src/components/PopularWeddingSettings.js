import { useNavigate } from 'react-router-dom';
import WeddingSearchIcon from './WeddingSearchIcon';
import { buildWeddingSearchDestination } from '../utils/weddingSearch';
import './PopularWeddingSettings.css';

const weddingSettings = [
  {
    id: 'gardens',
    title: 'Garden weddings',
    description: 'Celebrate your love surrounded by beautiful gardens and natural elegance.',
    venueType: 'Gardens',
    icon: 'gardens',
    image: '61146aaa40fdfdece482bfc69251fc84.jpg'
  },
  {
    id: 'ballrooms',
    title: 'Grand ballrooms',
    description: 'Discover sophisticated spaces for timeless and unforgettable celebrations.',
    venueType: 'Ballrooms',
    icon: 'ballrooms',
    image: 'd3942f8b92370b767e5723b7ea35705f.jpg'
  },
  {
    id: 'outdoor',
    title: 'Outdoor terraces',
    description: 'Enjoy romantic open-air celebrations in extraordinary settings.',
    venueType: 'Outdoor',
    icon: 'outdoor',
    image: 'f5d8c313e864903914ed3867654e1f2e (2).jpg'
  }
];

function PopularWeddingSettings() {
  const navigate = useNavigate();

  const handleExplore = (setting) => {
    const result = buildWeddingSearchDestination({
      category: 'venues',
      venueType: setting.venueType
    });

    if (result.destination) {
      navigate(result.destination);
      window.scrollTo(0, 0);
    }
  };

  return (
    <section
      className="popular-wedding-settings"
      aria-labelledby="popular-wedding-heading"
    >
      <div className="popular-wedding-heading">
        <span className="popular-wedding-eyebrow">
          FIND YOUR PERFECT SETTING
        </span>

        <h2 id="popular-wedding-heading">
          Popular wedding <span>settings.</span>
        </h2>

        <p>
          From romantic gardens to magnificent ballrooms,
          discover a setting that feels uniquely yours.
        </p>
      </div>

      <div className="popular-wedding-grid">
        {weddingSettings.map((setting) => (
          <article
            className="popular-wedding-card"
            key={setting.id}
          >
            <div className="popular-wedding-card-image">
              <img
                src={`/images/wedding-venues/${setting.image}`}
                alt={setting.title}
                loading="lazy"
                decoding="async"
              />
            </div>

            <div className="popular-wedding-card-content">
              <div className="popular-wedding-icon">
                <WeddingSearchIcon
                  name={setting.icon}
                  size={28}
                />
              </div>

              <h3>{setting.title}</h3>

              <p>{setting.description}</p>

              <button
                type="button"
                className="popular-wedding-explore"
                aria-label={`Explore ${setting.title.toLowerCase()}`}
                onClick={() => handleExplore(setting)}
              >
                <span>Explore collection</span>

                <WeddingSearchIcon
                  name="arrow"
                  size={18}
                />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default PopularWeddingSettings;