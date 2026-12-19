export function venueDetailsDestination(venueId, search) {
  const params = new URLSearchParams(search).toString();
  return `/venues/${encodeURIComponent(venueId)}${params ? `?${params}` : ''}`;
}

export function venueBrowseDestination(search) {
  const params = new URLSearchParams(search).toString();
  return `/venues${params ? `?${params}` : ''}`;
}

export function clearVenueSearchFilters(search) {
  const previous = new URLSearchParams(search);
  const next = new URLSearchParams();

  for (const name of ['occasion', 'eventId']) {
    for (const value of previous.getAll(name)) next.append(name, value);
  }

  return next;
}
