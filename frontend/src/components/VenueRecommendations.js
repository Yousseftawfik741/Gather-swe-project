import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getRecommendedVenueServices } from '../services/venuePlanningService';
import './VenuePlanningActions.css';

const categories = [
  ['photography', 'Photography & videography'],
  ['catering', 'Catering'],
  ['planning', 'Event planning'],
  ['decoration', 'Decoration'],
  ['entertainment', 'Entertainment']
];

const occasions = {
  WEDDING: 'wedding',
  BIRTHDAY: 'birthday',
  ENGAGEMENT: 'engagement',
  BUSINESS: 'corporate',
  OTHER: 'other'
};

function VenueRecommendations({ venue, eventType }) {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const services = result?.type === eventType ? result.services : null;

  async function loadServices() {
    setLoading(true);
    setError('');
    setResult(null);
    try {
      setResult({ type: eventType, services: await getRecommendedVenueServices(eventType) });
    } catch (failure) {
      setError(failure?.message || 'Unable to load services.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="venue-planning-panel" aria-label="Recommended services">
      <h2>Recommended services</h2>
      <p>Explore independent services for your celebration. No service is required or included in the venue hire unless confirmed by the host.</p>
      <div className="venue-planning-categories">
        {categories.map(([id, label]) => (
          <Link key={id} to={`/services/${id}?occasion=${occasions[eventType] || 'other'}`}>{label}</Link>
        ))}
      </div>
      <button type="button" className="venue-planning-action" disabled={loading} onClick={loadServices}>
        {loading ? 'Loading services...' : 'Find matching live services'}
      </button>
      {error && <p role="alert">{error}</p>}
      {services && (
        services.length === 0 ? <p>No live services matched this event type.</p> :
        <ul className="venue-planning-services">
          {services.map((service) => (
            <li key={service.id}>
              <strong>{service.name}</strong>
              <p>{service.provider?.businessName || 'Marketplace provider'}</p>
              <p>{venue.provider?.id && service.provider?.id === venue.provider.id
                ? 'Same provider; separate listing, inclusion not confirmed.'
                : 'Separate marketplace listing; venue partnership not verified.'}</p>
              <p>{service.price != null ? `Starting price: ${Number(service.price).toLocaleString()} ${service.currency || 'EGP'}` : 'Price not provided'}</p>
            </li>
          ))}
        </ul>
      )}
      {services && <button type="button" className="venue-planning-action" onClick={() => setResult(null)}>Hide recommendations</button>}
    </section>
  );
}

export default VenueRecommendations;
