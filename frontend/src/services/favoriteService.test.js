import apiRequest from './api';
import { getFavoriteVenueIds, saveFavoriteVenue, removeFavoriteVenue } from './favoriteService';

jest.mock('./api', () => jest.fn());

const firstId = '11111111-1111-4111-8111-111111111111';
const secondId = '22222222-2222-4222-8222-222222222222';

function pageResponse(page, totalPages, ids) {
  return {
    success: true,
    data: {
      favorites: ids.map((venueId) => ({ venueId })),
      pagination: { page, totalPages }
    }
  };
}

beforeEach(() => jest.resetAllMocks());

test('loads all favorite venue pages and deduplicates identifiers', async () => {
  apiRequest.mockResolvedValueOnce(pageResponse(1, 2, [firstId]))
    .mockResolvedValueOnce(pageResponse(2, 2, [firstId, secondId]));
  await expect(getFavoriteVenueIds()).resolves.toEqual([firstId, secondId]);
  expect(apiRequest).toHaveBeenNthCalledWith(1, '/favorites?type=venue&page=1&limit=50');
  expect(apiRequest).toHaveBeenNthCalledWith(2, '/favorites?type=venue&page=2&limit=50');
});

test('supports an empty favorites collection', async () => {
  apiRequest.mockResolvedValue(pageResponse(1, 0, []));
  await expect(getFavoriteVenueIds()).resolves.toEqual([]);
  expect(apiRequest).toHaveBeenCalledTimes(1);
});

test('rejects malformed favorite pages rather than assuming an empty collection', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { favorites: [] } });
  await expect(getFavoriteVenueIds()).rejects.toThrow('Invalid favorites page');
});

test('rejects a malformed venue identifier in a favorite record', async () => {
  apiRequest.mockResolvedValue(pageResponse(1, 1, ['venue-001']));
  await expect(getFavoriteVenueIds()).rejects.toThrow('Invalid saved venue identifier');
});

test('saves a real venue with the verified POST route', async () => {
  const favorite = { id: 'saved-record', venueId: firstId };
  apiRequest.mockResolvedValue({ success: true, data: { favorite } });
  await expect(saveFavoriteVenue(firstId)).resolves.toEqual(favorite);
  expect(apiRequest).toHaveBeenCalledWith(`/favorites/venues/${firstId}`, { method: 'POST' });
});

test('rejects a success response referring to a different venue', async () => {
  apiRequest.mockResolvedValue({ success: true, data: { favorite: { venueId: secondId } } });
  await expect(saveFavoriteVenue(firstId)).rejects.toThrow('Unexpected saved venue response');
});

test('removes a venue with the verified DELETE route', async () => {
  apiRequest.mockResolvedValue({ success: true, message: 'Venue removed from favorites' });
  await expect(removeFavoriteVenue(firstId)).resolves.toBeUndefined();
  expect(apiRequest).toHaveBeenCalledWith(`/favorites/venues/${firstId}`, { method: 'DELETE' });
});

test('does not send demo IDs to the backend', async () => {
  await expect(saveFavoriteVenue('venue-001')).rejects.toThrow('Only live marketplace venues');
  await expect(removeFavoriteVenue('venue-001')).rejects.toThrow('Only live marketplace venues');
  expect(apiRequest).not.toHaveBeenCalled();
});
