import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import { getMarketplaceService } from '../services/serviceMarketplaceApi';
import ServicePlanningActions from './ServicePlanningActions';
import RegisteredServiceReviews from './RegisteredServiceReviews';
import ServiceFavoriteButton from './ServiceFavoriteButton';
import useServiceFavorites from '../utils/useServiceFavorites';
import './RegisteredServiceMarketplace.css';

export default function RegisteredServiceDetails() {
  const { categoryId, providerId } = useParams();
  const { search } = useLocation();
  const [service, setService] = useState(null);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const favorites = useServiceFavorites();

  useEffect(() => {
    let active = true;
    setStatus('loading');
    setService(null);

    getMarketplaceService(providerId).then((record) => {
      if (!active) return;
      const match = record && record.categoryId === categoryId;
      setService(match ? record : null);
      setStatus(match ? 'ready' : 'missing');
    }).catch(() => {
      if (active) setStatus('error');
    });

    return () => { active = false; };
  }, [categoryId, providerId, attempt]);

  return (
    <div className="provider-details-page">
      <Navbar />
      <main className="registered-service-details">
        <nav className="provider-breadcrumb" aria-label="Breadcrumb">
          <Link to={`/services/${encodeURIComponent(categoryId)}${search}`}>Back to marketplace</Link>
        </nav>
        {status === 'loading' && <p role="status">Loading service details...</p>}
        {status === 'missing' && <h1>This service is unavailable.</h1>}
        {status === 'error' && (
          <div role="alert">
            <p>Service details could not be loaded.</p>
            <button type="button" className="provider-package-button" onClick={() => setAttempt((value) => value + 1)}>Retry</button>
          </div>
        )}
        {status === 'ready' && (
          <section className="provider-about">
            <h1>{service.name}</h1>
            <p>{service.providerName}</p>
            <p>{service.description}</p>
            <p>Starting from {service.currency} {service.startingPrice.toLocaleString('en-US')}</p>
            {favorites.error && <p role="alert">{favorites.error} {favorites.status === 'error' && <button type="button" onClick={favorites.retry}>Retry favorites</button>}</p>}
            <ServiceFavoriteButton favorites={favorites} serviceId={service.id} name={service.name} />
            <RegisteredServiceReviews key={`reviews:${service.id}`} serviceId={service.id} providerId={service.providerId} />
            <ServicePlanningActions key={`planning:${service.id}`} service={service} />
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
