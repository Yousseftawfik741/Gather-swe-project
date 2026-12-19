import { venueDetailsDestination, venueBrowseDestination, clearVenueSearchFilters } from './venueNavigationContext';

test('keeps plain browsing paths unchanged', () => {
  expect(venueDetailsDestination('venue-001', '')).toBe('/venues/venue-001');
  expect(venueBrowseDestination('')).toBe('/venues');
});

test('preserves the event ID and discovery filters on both navigation paths', () => {
  const search = '?eventId=draft-123&occasion=wedding&location=Cairo&guestCount=200&date=2027-01-20';
  const details = venueDetailsDestination('venue-001', search);
  expect(details).toBe('/venues/venue-001' + search);
  expect(venueBrowseDestination(details.slice(details.indexOf('?')))).toBe('/venues' + search);
});

test('reset clears search filters without dropping Event Builder context', () => {
  const result = clearVenueSearchFilters('?eventId=draft-123&occasion=birthday&location=Cairo&guestCount=100');
  expect(result.get('eventId')).toBe('draft-123');
  expect(result.get('occasion')).toBe('birthday');
  expect(result.has('location')).toBe(false);
  expect(result.has('guestCount')).toBe(false);
});

test('retains duplicate event identifiers for Event Builder validation', () => {
  const result = clearVenueSearchFilters('eventId=one&eventId=two&maxPrice=5000');
  expect(result.getAll('eventId')).toEqual(['one', 'two']);
});
