import {
  EVENT_STATUSES,
  getEventById,
  saveEventRecord
} from './eventCollectionStorage';

import { venues } from '../data/venues';

export function getVenuePlanningEventId(search) {
  const parameters = new URLSearchParams(search);

  if (parameters.getAll('eventId').length !== 1) {
    return null;
  }

  const eventId = parameters.get('eventId')?.trim();

  return eventId || null;
}

export function buildVenuePlanningDestination(path, eventId) {
  if (!eventId) {
    return path;
  }

  const parameters = new URLSearchParams({
    eventId
  });

  return `${path}?${parameters.toString()}`;
}

export function selectVenueForEvent(eventId, venueId) {
  if (!eventId || !venueId) {
    return {
      success: false,
      error: 'The event or venue could not be identified.'
    };
  }

  const result = getEventById(eventId);

  if (!result.success || !result.found) {
    return {
      success: false,
      error: result.error || 'Your event could not be found.'
    };
  }

  if (result.event.status !== EVENT_STATUSES.DRAFT) {
    return {
      success: false,
      error: 'Only draft events can be edited.'
    };
  }

  const selectedVenue = venues.find(
    (venue) => venue.id === venueId
  );

  if (!selectedVenue) {
    return {
      success: false,
      error: 'The selected venue could not be found.'
    };
  }

  const venue = {
    ...result.event.venue,
    externalVenueName: selectedVenue.name,
    externalVenueAddress: selectedVenue.address,
    externalVenueCity: selectedVenue.city
  };

  return saveEventRecord({
    ...result.event,
    venue,
    currentStep: 1,
    highestStep: Math.max(
      result.event.highestStep,
      1
    )
  });
}