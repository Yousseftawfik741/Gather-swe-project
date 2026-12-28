
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import CelebrationsHero from '../components/CelebrationsHero';
import './Celebrations.css';

const occasions = [
  { id: 'birthday', title: 'Birthdays', icon: '🎂' },
  { id: 'graduation', title: 'Graduations', icon: '🎓' },
  { id: 'engagement', title: 'Engagements', icon: '💍' },
  { id: 'anniversary', title: 'Anniversaries', icon: '🥂' },
  { id: 'private-party', title: 'Private Parties', icon: '🎉' },
  { id: 'corporate', title: 'Corporate Events', icon: '✨' }
];

function Celebrations() {
  const navigate = useNavigate();
  const [selectedOccasion, setSelectedOccasion] = useState('birthday');

  const handleContinue = () => {
    void navigate('/event-builder?mode=new', {
      state: {
        occasion: selectedOccasion
      }
    });
  };

  return (
    <div className="celebrations-page">
      <Navbar />

      <main className="celebrations-main">
        <CelebrationsHero />

        <section
          className="celebrations-section celebrations-search-section"
          aria-labelledby="celebrations-search-title"
        >
          <div className="celebrations-container">
            <div className="celebrations-search-heading">
              <span className="celebrations-eyebrow">
                YOUR SPECIAL MOMENT STARTS HERE
              </span>

              <h2 id="celebrations-search-title">
                Find Your Perfect Celebration
              </h2>

              <p className="celebrations-section-description">
                Every occasion deserves something special.
                Tell us what you are celebrating, and let's make
                it unforgettable.
              </p>
            </div>

            <div className="celebrations-search-card">
              <div className="celebrations-search-card-heading">
                <div>
                  <span className="celebrations-search-step">
                    STEP 01
                  </span>

                  <h3>What are we celebrating?</h3>

                  <p>
                    Choose the occasion you are planning.
                  </p>
                </div>

                <span
                  className="celebrations-search-decoration"
                  aria-hidden="true"
                >
                  ✦
                </span>
              </div>

              <fieldset className="celebrations-occasion-options">
                <legend className="celebrations-visually-hidden">
                  Choose your celebration occasion
                </legend>

                {occasions.map((occasion) => (
                  <button
                    key={occasion.id}
                    type="button"
                    className={`celebrations-occasion-option ${
                      selectedOccasion === occasion.id
                        ? 'is-selected'
                        : ''
                    }`}
                    onClick={() => setSelectedOccasion(occasion.id)}
                    aria-pressed={selectedOccasion === occasion.id}
                  >
                    <span
                      className="celebrations-occasion-icon"
                      aria-hidden="true"
                    >
                      {occasion.icon}
                    </span>

                    <span className="celebrations-occasion-title">
                      {occasion.title}
                    </span>

                    <span
                      className="celebrations-occasion-check"
                      aria-hidden="true"
                    >
                      ✓
                    </span>
                  </button>
                ))}
              </fieldset>

              <div className="celebrations-search-footer">
                <p>
                  <span aria-hidden="true">✦</span>
                  <span>
                    Every detail matters. Let's plan yours.
                  </span>
                </p>

                <button
                  type="button"
                  className="celebrations-search-button"
                  onClick={handleContinue}
                >
                  <span>Start Planning</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
              <nav className="occasion-selection-actions" aria-label="Celebration marketplace">
                <Link className="occasion-text-link" to={`/venues?occasion=${selectedOccasion === 'corporate' ? 'business' : ['anniversary', 'private-party'].includes(selectedOccasion) ? 'other' : selectedOccasion}`}>Find suitable venues</Link>
                {['photography', 'decoration', 'catering', 'planning', 'entertainment'].map(category => <Link key={category} className="occasion-text-link" to={`/services/${category}?occasion=${selectedOccasion}`}>{category.charAt(0).toUpperCase() + category.slice(1)}</Link>)}
              </nav>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default Celebrations;
