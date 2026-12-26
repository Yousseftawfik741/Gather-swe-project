import { demoListingsEnabled } from '../utils/demoListings';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { venues as demoVenues } from '../data/venues';
import { getVenues } from '../services/venueService';
import { combineVenueSources } from '../services/venueAdapter';
import { useVenueFavorites } from '../context/VenueFavoritesContext';
import { VenueFavoriteButton, VenueFavoriteControls } from '../components/VenueFavoriteControls';
import { useVenueRatings } from '../utils/useVenueRatings';
import { venueDetailsDestination, clearVenueSearchFilters } from '../utils/venueNavigationContext';
import '../components/VenueCustomerReviews.css';
import './Venues.css';

const venueTypes = [
  'All Types',
  'Wedding Halls',
  'Hotels',
  'Gardens',
  'Beach Resorts',
  'Conference Halls',
  'Outdoor Venues',
  'Restaurants',
  'Other'
];

const PAGE_LIMIT = 50;

const venueTypeAliases = {
  HOTEL: 'Hotels',
  WEDDING_HALL: 'Wedding Halls',
  BALLROOM: 'Wedding Halls',
  GARDEN: 'Gardens',
  BEACH_RESORT: 'Beach Resorts',
  CONFERENCE_HALL: 'Conference Halls',
  OUTDOOR: 'Outdoor Venues',
  RESTAURANT: 'Restaurants',
  OTHER: 'Other'
};

function normalizeText(value) {
  return String(value ?? '').trim().toLowerCase();
}

function normalizeVenueType(value) {
  const normalized = String(value ?? '').trim();

  if (!normalized) {
    return '';
  }

  const alias = venueTypeAliases[
    normalized.toUpperCase().replace(/[\s-]+/g, '_')
  ];

  if (alias) {
    return alias;
  }

  return venueTypes.find(
    (type) => normalizeText(type) === normalizeText(normalized)
  ) || normalized;
}

function parsePositiveNumber(value) {
  if (value === null || value === undefined || String(value).trim() === '') {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) && number > 0 ? number : null;
}

function getInitialFilters(searchParams) {
  const requestedGuestCount = parsePositiveNumber(
    searchParams.get('guestCount')
  );

  const requestedMaxPrice = parsePositiveNumber(
    searchParams.get('maxPrice')
  );

  const requestedLocation = searchParams.get('location') || '';
  const requestedVenueType = normalizeVenueType(
    searchParams.get('venueType')
  );

  return {
    location: requestedLocation || 'All Locations',
    venueType: requestedVenueType || 'All Types',
    guestCount: requestedGuestCount,
    maxPrice: requestedMaxPrice
      ? String(requestedMaxPrice)
      : 'Any Price',
    date: searchParams.get('date') || ''
  };
}

async function fetchAllBackendVenues() {
  const firstPage = await getVenues({
    page: 1,
    limit: PAGE_LIMIT
  });

  if (!Array.isArray(firstPage?.venues)) {
    throw new Error('Invalid venue API response.');
  }

  const allRecords = [...firstPage.venues];

  const totalPages = Math.max(
    1,
    Number(firstPage.pagination?.totalPages) || 1
  );

  for (let page = 2; page <= totalPages; page += 1) {
    const response = await getVenues({
      page,
      limit: PAGE_LIMIT
    });

    if (!Array.isArray(response?.venues)) {
      throw new Error('Invalid venue API response.');
    }

    allRecords.push(...response.venues);
  }

  return allRecords;
}

function Venues() {
  const [searchParams, setSearchParams] = useSearchParams();
  const favorites = useVenueFavorites();
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const favoriteFilterActive = favoriteOnly && favorites?.status === 'ready';
  const favoriteIds = favorites?.ids;

  const [backendVenues, setBackendVenues] = useState([]);
  const [minimumRating, setMinimumRating] = useState('any');
  const ratingRequested = minimumRating !== 'any';
  const ratingLookup = useVenueRatings(backendVenues, ratingRequested);
  const ratingFilterActive = ratingRequested && ratingLookup.status === 'ready';
  const customerRatings = ratingLookup.ratings;
  const [isLoadingBackend, setIsLoadingBackend] = useState(true);
  const [backendError, setBackendError] = useState(false);

  const initialFilters = getInitialFilters(searchParams);

  const [searchTerm, setSearchTerm] = useState('');
  const [location, setLocation] = useState(initialFilters.location);
  const [venueType, setVenueType] = useState(initialFilters.venueType);
  const [capacity, setCapacity] = useState('Any Capacity');
  const [maxPrice, setMaxPrice] = useState(initialFilters.maxPrice);
  const [guestCount, setGuestCount] = useState(initialFilters.guestCount);
  const [eventDate, setEventDate] = useState(initialFilters.date);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [viewMode, setViewMode] = useState('list');
  const [sortBy, setSortBy] = useState('recommended');

  const occasion = normalizeText(searchParams.get('occasion'));

  useEffect(() => {
    let isMounted = true;

    async function loadBackendVenues() {
      try {
        const records = await fetchAllBackendVenues();
        const combined = combineVenueSources([], records);

        if (isMounted) {
          setBackendVenues(
            combined.filter((venue) => venue.source === 'backend')
          );
          setBackendError(false);
        }
      } catch {
        if (isMounted) {
          setBackendVenues([]);
          setBackendError(true);
        }
      } finally {
        if (isMounted) {
          setIsLoadingBackend(false);
        }
      }
    }

    loadBackendVenues();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const filters = getInitialFilters(searchParams);

    setLocation(filters.location);
    setVenueType(filters.venueType);
    setGuestCount(filters.guestCount);
    setMaxPrice(filters.maxPrice);
    setEventDate(filters.date);
  }, [searchParams]);

  const allVenues = useMemo(
    () => [
      ...(demoListingsEnabled ? demoVenues : []).map((venue) => ({
        ...venue,
        source: 'demo'
      })),
      ...backendVenues
    ],
    [backendVenues]
  );

  const getVenueLocation = (venue) =>
    venue.location || [venue.address, venue.city].filter(Boolean).join(', ');

  const getVenueLocationFilter = (venue) =>
    venue.city || venue.location || '';

  const locations = useMemo(
    () => [
      'All Locations',
      ...new Set(allVenues.map(getVenueLocationFilter).filter(Boolean))
    ],
    [allVenues]
  );

  const availableLocations = useMemo(() => {
    if (
      location !== 'All Locations' &&
      !locations.some(
        (item) => normalizeText(item) === normalizeText(location)
      )
    ) {
      return [locations[0], location, ...locations.slice(1)];
    }

    return locations;
  }, [locations, location]);

  const availableVenueTypes = useMemo(() => {
    if (
      venueType !== 'All Types' &&
      !venueTypes.some(
        (item) => normalizeText(item) === normalizeText(venueType)
      )
    ) {
      return [...venueTypes, venueType];
    }

    return venueTypes;
  }, [venueType]);

  const availablePriceOptions = useMemo(() => {
    const options = [
      { value: 'Any Price', label: 'Any Price' },
      { value: '50000', label: 'Up to 50,000 EGP' },
      { value: '75000', label: 'Up to 75,000 EGP' },
      { value: '100000', label: 'Up to 100,000 EGP' }
    ];

    if (
      maxPrice !== 'Any Price' &&
      !options.some((option) => option.value === maxPrice)
    ) {
      options.push({
        value: maxPrice,
        label: `Up to ${Number(maxPrice).toLocaleString()} EGP`
      });
    }

    return options;
  }, [maxPrice]);

  const filteredVenues = useMemo(() => {
    const results = allVenues.filter((venue) => {
      const searchableText = [
        venue.name,
        venue.description,
        venue.address,
        venue.city,
        venue.type,
        venue.sourceType,
        venue.location
      ].join(' ').toLowerCase();

      const matchesSearch = searchableText.includes(
        searchTerm.trim().toLowerCase()
      );

      const venueLocation = normalizeText(getVenueLocationFilter(venue));

      const matchesLocation =
        location === 'All Locations' ||
        venueLocation === normalizeText(location);

      const venueOccasions = (venue.occasions || []).map(normalizeText);

      const matchesOccasion =
        !occasion ||
        venueOccasions.includes(occasion);

      const normalizedVenueType = normalizeVenueType(
        venue.type || venue.sourceType
      );

      const matchesType =
        venueType === 'All Types' ||
        normalizedVenueType === venueType ||
        (venueType === 'Outdoor Venues' &&
          ['Gardens', 'Beach Resorts', 'Outdoor'].includes(
            venue.sourceType || venue.type
          )) ||
        (venueType === 'Wedding Halls' &&
          ['Hotels', 'Ballrooms'].includes(
            venue.sourceType || venue.type
          ));

      const matchesCapacity =
        capacity === 'Any Capacity' ||
        (capacity === 'Up to 100' && venue.capacity <= 100) ||
        (capacity === '101-300' &&
          venue.capacity >= 101 && venue.capacity <= 300) ||
        (capacity === '301-500' &&
          venue.capacity >= 301 && venue.capacity <= 500) ||
        (capacity === '500+' && venue.capacity > 500);

      const matchesRequestedGuestCount =
        guestCount === null ||
        Number(venue.capacity) >= guestCount;

      const matchesPrice =
        maxPrice === 'Any Price' ||
        Number(venue.price) <= Number(maxPrice);

      return (
        matchesSearch &&
        matchesLocation &&
        matchesOccasion &&
        matchesType &&
        matchesCapacity &&
        matchesRequestedGuestCount &&
        matchesPrice &&
        (!favoriteFilterActive || favoriteIds.includes(venue.id.toLowerCase())) &&
        (!ratingFilterActive || (
          venue.source === 'backend' &&
          customerRatings[venue.id]?.reviewCount > 0 &&
          customerRatings[venue.id].averageRating >= Number(minimumRating)
        ))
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
  }, [
    allVenues,
    searchTerm,
    location,
    venueType,
    capacity,
    maxPrice,
    guestCount,
    sortBy,
    occasion,
    favoriteFilterActive,
    favoriteIds,
    ratingFilterActive,
    customerRatings,
    minimumRating
  ]);

  const resetFilters = () => {
    setSearchTerm('');
    setLocation('All Locations');
    setVenueType('All Types');
    setCapacity('Any Capacity');
    setMaxPrice('Any Price');
    setGuestCount(null);
    setEventDate('');
    setSortBy('recommended');
    setFavoriteOnly(false);
    setMinimumRating('any');
    setSearchParams(clearVenueSearchFilters(searchParams));
  };

  const updateFilterParameter = (key, value) => {
    const nextParams = new URLSearchParams(searchParams);

    if (value === null || value === undefined || value === '') {
      nextParams.delete(key);
    } else {
      nextParams.set(key, String(value));
    }

    setSearchParams(nextParams);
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
              <select
                value={location}
                onChange={(event) => {
                  setLocation(event.target.value);
                  updateFilterParameter(
                    'location',
                    event.target.value === 'All Locations'
                      ? null
                      : event.target.value
                  );
                }}
              >
                {availableLocations.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>

            <label className="venues-filter-field">
              <span>Venue type</span>
              <select
                value={venueType}
                onChange={(event) => {
                  setVenueType(event.target.value);
                  updateFilterParameter(
                    'venueType',
                    event.target.value === 'All Types'
                      ? null
                      : event.target.value
                  );
                }}
              >
                {availableVenueTypes.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>

            <label className="venues-filter-field">
              <span>Guest capacity</span>
              <select
                value={capacity}
                onChange={(event) => setCapacity(event.target.value)}
              >
                <option>Any Capacity</option>
                <option>Up to 100</option>
                <option>101-300</option>
                <option>301-500</option>
                <option>500+</option>
              </select>
            </label>

            <label className="venues-filter-field">
              <span>Maximum price</span>
              <select
                value={maxPrice}
                onChange={(event) => {
                  const value = event.target.value;
                  setMaxPrice(value);
                  updateFilterParameter(
                    'maxPrice',
                    value === 'Any Price' ? null : value
                  );
                }}
              >
                {availablePriceOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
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
              <VenueFavoriteControls
                favoriteOnly={favoriteOnly}
                onFavoriteOnlyChange={setFavoriteOnly}
              />

              {ratingRequested && ratingLookup.status === 'loading' && (
                <p role="status" className="venue-rating-filter-note">Checking customer ratings. The rating filter will apply when checking is complete.</p>
              )}
              {ratingRequested && ratingLookup.status === 'ready' && (
                <p className="venue-rating-filter-note">Only live venues with verified customer ratings are included. Demo and unrated venues are excluded.</p>
              )}
              {ratingRequested && ratingLookup.failed > 0 && (
                <div className="venue-rating-filter-note">
                  <p role="alert">Ratings for {ratingLookup.failed} venues could not be verified and are excluded.</p>
                  <button type="button" className="venue-review-action" onClick={ratingLookup.retry}>Retry ratings</button>
                </div>
              )}
              {eventDate && (
                <p role="status">
                  Requested event date: {eventDate}. Venue availability has not been confirmed.
                </p>
              )}

              {isLoadingBackend && (
                <p role="status">
                  Checking for available marketplace venues...
                </p>
              )}

              {backendError && (
                <p role="status">
                  Live marketplace data is currently unavailable.
                  {demoListingsEnabled ? "Showing explicitly enabled demo venues instead." : "Please refresh and try again."}
                </p>
              )}
            </div>

            <div className="venues-results-controls">
              <label className="venues-sort">
                <span>Customer rating</span>
                <select value={minimumRating} onChange={(event) => setMinimumRating(event.target.value)}>
                  <option value="any">Any rating</option>
                  <option value="4">4 or higher</option>
                  <option value="4.5">4.5 or higher</option>
                  <option value="5">5 stars</option>
                </select>
              </label>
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
                <div className="venue-favorite-card" key={venue.id}>
                  <Link
                    to={venueDetailsDestination(venue.id, searchParams)}
                    className="venue-card-link"
                    style={{ display: 'block', color: 'inherit', textDecoration: 'none' }}
                  >
                    <article className="venue-card">
                      <div className="venue-image-placeholder">
                        {venue.images?.[0] ? (
                          <img
                            src={venue.images[0]}
                            alt={`${venue.name} venue`}
                            loading="lazy"
                          />
                        ) : (
                          <div
                            role="img"
                            aria-label={`${venue.name} image unavailable`}
                          >
                            Image unavailable
                          </div>
                        )}
                      </div>
                      <div className="venue-card-info">
                        <span className="venue-card-type">{venue.type}</span>
                        <h3>{venue.name}</h3>
                        <p className="venue-card-location">
                          {getVenueLocation(venue)}
                        </p>
                        <p className="venue-card-description">{venue.description}</p>
                        {venue.provider?.businessName && (
                          <p className="venue-favorite-provider">Provider: {venue.provider.businessName}</p>
                        )}
                        {ratingRequested && customerRatings[venue.id]?.reviewCount > 0 && (
                          <p className="venue-customer-rating">
                            {customerRatings[venue.id].averageRating.toFixed(2)}/5 ({customerRatings[venue.id].reviewCount} reviews)
                          </p>
                        )}
                        <div className="venue-card-details">
                          <span>{venue.capacity.toLocaleString()} guests</span>
                          <strong>{venue.price.toLocaleString()} {venue.currency}</strong>
                        </div>
                      </div>
                    </article>
                  </Link>
                  <VenueFavoriteButton venue={venue} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default Venues;
