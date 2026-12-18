import apiRequest from "./api";
import { getVenues, getVenueById } from "./venueService";

jest.mock("./api");

beforeEach(() => {
  jest.resetAllMocks();
});

test("retrieves venues and pagination data", async () => {
  const data = {
    venues: [
      {
        id: "test-venue-id",
        name: "The Grand Garden",
        capacity: 300,
        price: "45000.00",
      },
    ],
    pagination: {
      page: 1,
      limit: 12,
      total: 1,
      totalPages: 1,
    },
  };

  apiRequest.mockResolvedValue({
    success: true,
    data,
  });

  await expect(getVenues()).resolves.toEqual(data);

  expect(apiRequest).toHaveBeenCalledWith("/venues");
});

test("includes supported marketplace filters in the request", async () => {
  apiRequest.mockResolvedValue({
    success: true,
    data: { venues: [] },
  });

  await getVenues({
    city: "New Cairo",
    type: "GARDEN",
    supportedEventType: "WEDDING",
    minPrice: 0,
    maxPrice: 85000,
    minCapacity: 200,
    page: 1,
    limit: 12,
  });

  const path = apiRequest.mock.calls[0][0];
  const params = new URLSearchParams(path.split("?")[1]);

  expect(path.split("?")[0]).toBe("/venues");
  expect(params.get("city")).toBe("New Cairo");
  expect(params.get("type")).toBe("GARDEN");
  expect(params.get("supportedEventType")).toBe("WEDDING");
  expect(params.get("minPrice")).toBe("0");
  expect(params.get("maxPrice")).toBe("85000");
  expect(params.get("minCapacity")).toBe("200");
  expect(params.get("page")).toBe("1");
  expect(params.get("limit")).toBe("12");
});

test("excludes empty and undefined filter values", async () => {
  apiRequest.mockResolvedValue({
    success: true,
    data: { venues: [] },
  });

  await getVenues({
    search: "",
    city: null,
    type: undefined,
    minCapacity: 200,
  });

  expect(apiRequest).toHaveBeenCalledWith(
    "/venues?minCapacity=200"
  );
});

test("retrieves a venue by its UUID", async () => {
  const venueId = "550e8400-e29b-41d4-a716-446655440000";

  const venue = {
    id: venueId,
    name: "The Grand Garden",
    images: [
      {
        url: "https://example.com/garden.jpg",
        isPrimary: true,
        sortOrder: 0,
      },
    ],
  };

  apiRequest.mockResolvedValue({
    success: true,
    data: { venue },
  });

  await expect(getVenueById(venueId)).resolves.toEqual(venue);

  expect(apiRequest).toHaveBeenCalledWith(
    `/venues/${venueId}`
  );
});

test("encodes venue identifiers safely", async () => {
  apiRequest.mockResolvedValue({
    success: true,
    data: { venue: {} },
  });

  await getVenueById("venue/id?test");

  expect(apiRequest).toHaveBeenCalledWith(
    "/venues/venue%2Fid%3Ftest"
  );
});

test("rejects missing venue identifiers without making a request", async () => {
  await expect(getVenueById()).rejects.toThrow(
    "Venue ID is required."
  );

  await expect(getVenueById("")).rejects.toThrow(
    "Venue ID is required."
  );

  expect(apiRequest).not.toHaveBeenCalled();
});

test("propagates backend request errors", async () => {
  const error = new Error("Venue not found");

  apiRequest.mockRejectedValue(error);

  await expect(getVenueById("missing-id")).rejects.toBe(error);

  await expect(getVenues()).rejects.toBe(error);
});
