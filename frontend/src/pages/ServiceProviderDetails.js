import { demoListingsEnabled } from '../utils/demoListings';

import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';

import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

import {
  getMarketplaceCategory
} from '../data/serviceMarketplace';

import {
  createDemoProviders
} from '../data/serviceMarketplaceProviders';

import RegisteredServiceDetails from '../components/RegisteredServiceDetails';
import './ServiceProviderDetails.css';

function formatPrice(price) {
  return `EGP ${price.toLocaleString('en-US')}`;
}

function DemoServiceProviderDetails() {
  const { categoryId, providerId } = useParams();
  const location = useLocation();

  const [selectedPackage, setSelectedPackage] = useState('signature');

  const category = getMarketplaceCategory(categoryId);

  const provider = category
    ? createDemoProviders(category).find(
        (item) => item.id === providerId
      )
    : null;

  const marketplaceUrl =
    `/services/${categoryId}${location.search}`;

  if (!provider) {
    return (
      <div className="provider-details-page">
        <Navbar />

        <main className="provider-not-found">
          <span>PROVIDER NOT FOUND</span>

          <h1>This provider is unavailable.</h1>

          <p>
            The provider may no longer exist or the link
            may be incorrect.
          </p>

          <Link to={marketplaceUrl}>
            Return to marketplace
          </Link>
        </main>

        <Footer />
      </div>
    );
  }

  const packages = [
    {
      id: 'essential',
      name: 'Essential Collection',
      description: 'A beautiful starting point for your celebration.',
      price: provider.startingPrice,
      features: [
        'Core selected service',
        'Initial consultation',
        'Basic service coordination'
      ]
    },
    {
      id: 'signature',
      name: 'Signature Collection',
      description: 'A more complete experience for your special day.',
      price: Math.round(provider.startingPrice * 1.6),
      features: [
        'Everything in Essential',
        'Extended service coverage',
        'Personalized planning',
        'Additional service options'
      ],
      featured: true
    },
    {
      id: 'premium',
      name: 'Premium Collection',
      description: 'An enhanced demonstration package.',
      price: Math.round(provider.startingPrice * 2.2),
      features: [
        'Everything in Signature',
        'Expanded service options',
        'Priority coordination',
        'Additional customization'
      ]
    }
  ];

  const activePackage = packages.find(
    (item) => item.id === selectedPackage
  );

  return (
    <div className="provider-details-page">
      <Navbar />

      <main>
        <nav
          className="provider-breadcrumb"
          aria-label="Breadcrumb"
        >
          <Link to="/">Home</Link>
          <span>/</span>

          <Link to="/events/weddings">
            Weddings
          </Link>

          <span>/</span>

          <Link to={marketplaceUrl}>
            {category.name}
          </Link>

          <span>/</span>

          <span aria-current="page">
            {provider.name}
          </span>
        </nav>

        <section className="provider-profile">
          <div className="provider-profile-image">
            <img
              src={provider.image}
              alt={`${provider.name} portfolio`}
            />

            {provider.featured && (
              <span>Featured demonstration listing</span>
            )}
          </div>

          <div className="provider-profile-information">
            <span className="provider-eyebrow">
              {provider.collectionTitle}
            </span>

            <h1>{provider.name}</h1>

            <p className="provider-profile-description">
              {provider.description}
            </p>

            <div className="provider-profile-meta">
              <span>
                <span aria-hidden="true">⌖</span>
                {provider.location}
              </span>

              <span>
                <span aria-hidden="true">★</span>
                {provider.rating.toFixed(1)}
              </span>

              <span>
                {provider.reviewCount} sample reviews
              </span>
            </div>

            <div className="provider-profile-price">
              <span>Starting from</span>
              <strong>
                {formatPrice(provider.startingPrice)}
              </strong>
            </div>

            <span className="provider-demo-disclaimer">
              Demonstration provider. This is not a registered
              business or a live booking offer.
            </span>
          </div>
        </section>

        <section className="provider-about">
          <span className="provider-eyebrow">
            GET TO KNOW THE COLLECTION
          </span>

          <h2>About this provider</h2>

          <p>{provider.description}</p>

          <p>
            Explore the available demonstration packages below
            to compare different service levels and sample pricing.
          </p>
        </section>

        <section
          className="provider-packages"
          id="provider-packages"
        >
          <div className="provider-section-heading">
            <span className="provider-eyebrow">
              FIND YOUR PERFECT FIT
            </span>

            <h2>Explore our packages.</h2>

            <p>
              Choose the collection that best matches
              your celebration.
            </p>
          </div>

          <div className="provider-package-grid">
            {packages.map((item) => (
              <article
                key={item.id}
                className={[
                  'provider-package-card',
                  item.featured
                    ? 'provider-package-featured'
                    : '',
                  selectedPackage === item.id
                    ? 'provider-package-selected'
                    : ''
                ].filter(Boolean).join(' ')}
              >
                {item.featured && (
                  <span className="provider-package-badge">
                    Recommended demo
                  </span>
                )}

                <h3>{item.name}</h3>

                <p>{item.description}</p>

                <strong className="provider-package-price">
                  {formatPrice(item.price)}
                </strong>

                <span className="provider-package-label">
                  Sample package price
                </span>

                <ul>
                  {item.features.map((feature) => (
                    <li key={feature}>
                      <span aria-hidden="true">✓</span>
                      {feature}
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  className={
                    selectedPackage === item.id
                      ? 'provider-package-button selected'
                      : 'provider-package-button'
                  }
                  onClick={() => setSelectedPackage(item.id)}
                  aria-pressed={selectedPackage === item.id}
                >
                  {selectedPackage === item.id
                    ? 'Selected'
                    : 'Select package'}
                </button>
              </article>
            ))}
          </div>

          <p className="provider-package-disclaimer">
            All packages and prices are fictional demonstration
            content. Selecting a package does not create a booking
            or charge a customer.
          </p>

          {activePackage && (
            <output className="provider-selection-summary">
              <span>YOUR SELECTED DEMO PACKAGE</span>

              <strong>{activePackage.name}</strong>

              <strong>
                {formatPrice(activePackage.price)}
              </strong>
            </output>
          )}
        </section>

        <div className="provider-back-link">
          <Link to={marketplaceUrl}>
            ← Back to {category.name}
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}

function ServiceProviderDetails() {
  const { providerId } = useParams();
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

  return uuid.test(providerId || '')
    ? <RegisteredServiceDetails key={providerId} />
    : demoListingsEnabled ? <DemoServiceProviderDetails /> : <RegisteredServiceDetails key={providerId} />;
}

export default ServiceProviderDetails;
