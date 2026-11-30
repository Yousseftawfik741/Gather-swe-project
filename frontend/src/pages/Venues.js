import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { venues } from '../data/venues';
import './Venues.css';

const venueTypes = [
  'All Types',
  'Wedding Halls',
  'Hotels',
  'Gardens',
  'Beach Resorts',
  'Conference Halls',
  'Outdoor Venues'
];

function Venues() {
  const [searchTerm, setSearchTerm] = useState('');
  const [location, setLocation] = useState('All Locations');
  const [venueType, setVenueType] = useState('All Types');
  const [capacity, setCapacity] = useState('Any Capacity');
  const [maxPrice, setMaxPrice] = useState('Any Price');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [viewMode, setViewMode] = useState('list');
  const [sortBy, setSortBy] = useState('recommended');

  const locations = useMemo(
    () => [
      'All Locations',
      ...new Set(venues.map((venue) => venue.city))
    ],
    []
  );

  const filteredVenues = useMemo(() => {
    const results = venues.filter((venue) => {
      const searchableText = [
        venue.name,
        venue.description,
        venue.address,
        venue.city,
        venue.type
      ].join(' ').toLowerCase();

      const matchesSearch = searchableText.includes(
        searchTerm.trim().toLowerCase()
      );

      const matchesLocation =
        location === 'All Locations' || venue.city === location;

      const matchesType =
        venueType === 'All Types' ||
        venue.type === venueType ||
        (venueType === 'Outdoor Venues' &&
          ['Gardens', 'Beach Resorts'].includes(venue.type)) ||
        (venueType === 'Wedding Halls' &&
          venue.type === 'Hotels');

      const matchesCapacity =
        capacity === 'Any Capacity' ||
        (capacity === 'Up to 100' && venue.capacity <= 100) ||
        (capacity === '101-300' &&
          venue.capacity >= 101 && venue.capacity <= 300) ||
        (capacity === '301-500' &&
          venue.capacity >= 301 && venue.capacity <= 500) ||
        (capacity === '500+' && venue.capacity > 500);

      const matchesPrice =
        maxPrice === 'Any Price' ||
        venue.price <= Number(maxPrice);

      return (
        matchesSearch &&
        matchesLocation &&
        matchesType &&
        matchesCapacity &&
        matchesPrice
      );
    });

    if (sortBy === 'price-low') {
      results.sort((a, b) => a.price - b.price);
    }

    if (sortBy === 'price-high') {
      results.sort((a, b) => b.price - a.price);
    }

    if (sortBy === 'capacity') {
      results.sort((a, b) => b.capacity - a.capacity);
    }

    return results;
  }, [searchTerm, location, venueType, capacity, maxPrice, sortBy]);

  const resetFilters = () => {
    setSearchTerm('');
    setLocation('All Locations');
    setVenueType('All Types');
    setCapacity('Any Capacity');
    setMaxPrice('Any Price');
    setSortBy('recommended');
  };

  return (
    <main className="venues-page">
      <section className="venues-hero">
        <div className="venues-hero-content">
          <span className="venues-eyebrow">
            DISCOVER GATHER VENUES
          </span>
          <h1>
            Find your perfect
            <br />
            <span>place to celebrate.</span>
          </h1>
          <p>
            Discover beautiful spaces and find the perfect setting
            for your most memorable occasions.
          </p>
        </div>
      </section>

      <section className="venues-discovery">
        <div className="venues-filter-panel">
          <div className="venues-filter-heading">
            <div>
              <span className="venues-filter-eyebrow">
                YOUR NEXT CELEBRATION STARTS HERE
              </span>
              <h2>Find your venue</h2>
            </div>
            <button
              type="button"
              className="venues-reset"
              onClick={resetFilters}
            >
              Clear all filters
            </button>
          </div>

          <div className="venues-filter-grid">
            <label className="venues-filter-field">
              <span>Location</span>
              <select value={location} onChange={(event) => setLocation(event.target.value)}>
                {locations.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>

            <label className="venues-filter-field">
              <span>Venue type</span>
              <select value={venueType} onChange={(event) => setVenueType(event.target.value)}>
                {venueTypes.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>

            <label className="venues-filter-field">
              <span>Guest capacity</span>
              <select value={capacity} onChange={(event) => setCapacity(event.target.value)}>
                <option>Any Capacity</option>
                <option>Up to 100</option>
                <option>101-300</option>
                <option>301-500</option>
                <option>500+</option>
              </select>
            </label>

            <label className="venues-filter-field">
              <span>Maximum price</span>
              <select value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)}>
                <option value="Any Price">Any Price</option>
                <option value="50000">Up to 50,000 EGP</option>
                <option value="75000">Up to 75,000 EGP</option>
                <option value="100000">Up to 100,000 EGP</option>
              </select>
            </label>
          </div>

          <div className="venues-filter-actions">
            <button
              type="button"
              className="venues-advanced-toggle"
              onClick={() => setAdvancedOpen(!advancedOpen)}
              aria-expanded={advancedOpen}
            >
              {advancedOpen ? 'Hide advanced filters' : 'Advanced filters'}
              <span>{advancedOpen ? '-' : '+'}</span>
            </button>
            <button
              type="button"
              className="venues-search-button"
              onClick={() => {
                setAdvancedOpen(false);
                document.querySelector('.venues-results')?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start'
                });
              }}
            >
              Search venues
            </button>
          </div>

          {advancedOpen && (
            <div className="venues-advanced-panel">
              <label className="venues-filter-field">
                <span>Search by venue name or keyword</span>
                <input
                  type="search"
                  value={searchTerm}
                  placeholder="Try a venue name or location..."
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
              </label>
              <button
                type="button"
                className="venues-reset"
                onClick={resetFilters}
              >
                Reset all selections
              </button>
            </div>
          )}
        </div>

        <div className="venues-results">
          <div className="venues-results-heading">
            <div>
              <span className="venues-filter-eyebrow">
                EXPLORE OUR COLLECTION
              </span>
              <h2>Discover beautiful venues</h2>
              <p>{filteredVenues.length} venues found</p>
            </div>

            <div className="venues-results-controls">
              <label className="venues-sort">
                <span>Sort by</span>
                <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                  <option value="recommended">Recommended</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                  <option value="capacity">Largest Capacity</option>
                </select>
              </label>

              <div className="venues-view-toggle">
                <button
                  type="button"
                  className={viewMode === 'list' ? 'active' : ''}
                  onClick={() => setViewMode('list')}
                  aria-pressed={viewMode === 'list'}
                >
                  List
                </button>
                <button
                  type="button"
                  className={viewMode === 'map' ? 'active' : ''}
                  onClick={() => setViewMode('map')}
                  aria-pressed={viewMode === 'map'}
                >
                  Map
                </button>
              </div>
            </div>
          </div>

          {viewMode === 'map' ? (
            <div className="venues-map-placeholder">
              <h3>Venue map coming soon</h3>
              <p>Map discovery will be available when location integration is connected.</p>
              <button type="button" onClick={() => setViewMode('list')}>
                Return to list
              </button>
            </div>
          ) : filteredVenues.length === 0 ? (
            <div className="venues-empty">
              <h3>No venues found</h3>
              <p>Try adjusting your search or changing your filters.</p>
              <button type="button" onClick={resetFilters}>
                Clear filters
              </button>
            </div>
          ) : (
            <div className="venues-grid">
              {filteredVenues.map((venue) => (
                <Link
                  key={venue.id}
                  to={`/venues/${venue.id}`}
                  className="venue-card-link"
                  style={{ display: 'block', color: 'inherit', textDecoration: 'none' }}
                >
                  <article className="venue-card">
                    <div className="venue-image-placeholder">
                      <img src={venue.images[0]} alt={`${venue.name} venue`} loading="lazy" />
                    </div>
                    <div className="venue-card-info">
                      <span className="venue-card-type">{venue.type}</span>
                      <h3>{venue.name}</h3>
                      <p className="venue-card-location">
                        {venue.address}, {venue.city}
                      </p>
                      <p className="venue-card-description">{venue.description}</p>
                      <div className="venue-card-details">
                        <span>{venue.capacity.toLocaleString()} guests</span>
                        <strong>{venue.price.toLocaleString()} {venue.currency}</strong>
                      </div>
                    </div>
                  </article>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default Venues;
