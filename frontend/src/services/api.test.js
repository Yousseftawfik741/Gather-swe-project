import apiRequest, { ApiError, apiDownload } from "./api";

const originalFetch = global.fetch;

const baseUrl = (
  process.env.REACT_APP_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

beforeEach(() => {
  global.fetch = jest.fn();
});

afterEach(() => {
  global.fetch = originalFetch;
});

function mockResponse(data, status = 200) {
  global.fetch.mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: jest.fn().mockResolvedValue(data),
  });
}

test("returns data from a successful API request", async () => {
  const data = { success: true, data: { venues: [] } };

  mockResponse(data);

  await expect(apiRequest("/venues")).resolves.toEqual(data);
});

test("constructs the correct API URL", async () => {
  mockResponse({ success: true });

  await apiRequest("venues");

  expect(global.fetch).toHaveBeenCalledWith(
    `${baseUrl}/venues`,
    expect.any(Object)
  );
});

test("includes authentication credentials and JSON accept header", async () => {
  mockResponse({ success: true });

  await apiRequest("/venues");

  expect(global.fetch).toHaveBeenCalledWith(
    `${baseUrl}/venues`,
    expect.objectContaining({
      credentials: "include",
      headers: expect.objectContaining({
        Accept: "application/json",
      }),
    })
  );
});

test("serializes object request bodies as JSON", async () => {
  const body = { name: "Test Venue", capacity: 200 };

  mockResponse({ success: true }, 201);

  await apiRequest("/venues", {
    method: "POST",
    body,
  });

  expect(global.fetch).toHaveBeenCalledWith(
    `${baseUrl}/venues`,
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify(body),
      headers: expect.objectContaining({
        "Content-Type": "application/json",
      }),
    })
  );
});

test("preserves FormData without forcing a JSON content type", async () => {
  const body = new FormData();

  body.append("name", "Test Venue");

  mockResponse({ success: true });

  await apiRequest("/venues", {
    method: "POST",
    body,
  });

  const options = global.fetch.mock.calls[0][1];

  expect(options.body).toBe(body);
  expect(options.headers["Content-Type"]).toBeUndefined();
});

test("returns the backend error message and status", async () => {
  const data = {
    success: false,
    message: "Venue not found",
  };

  mockResponse(data, 404);

  await expect(apiRequest("/venues/missing")).rejects.toMatchObject({
    name: "ApiError",
    message: "Venue not found",
    status: 404,
    data,
  });
});

test("uses a fallback message when an HTTP error has no message", async () => {
  mockResponse({}, 500);

  await expect(apiRequest("/venues")).rejects.toMatchObject({
    name: "ApiError",
    message: "Something went wrong. Please try again.",
    status: 500,
  });
});

test("converts network failures into an ApiError", async () => {
  const networkError = new Error("Network failure");

  global.fetch.mockRejectedValue(networkError);

  const request = apiRequest("/venues");

  await expect(request).rejects.toBeInstanceOf(ApiError);

  await expect(request).rejects.toMatchObject({
    message: "Unable to connect to Gather server.",
    status: 0,
    data: networkError,
  });
});

test("sends a file without changing it or adding a JSON content type", async () => {
  mockResponse({ success: true });

  const file = new Blob(["name,email,phone,group"], { type: "text/csv" });

  await apiRequest("/events/1/guests/import", {
    method: "POST",
    headers: { "Content-Type": "text/csv" },
    body: file,
  });

  const [, options] = global.fetch.mock.calls[0];

  expect(options.body).toBe(file);
  expect(options.headers["Content-Type"]).toBe("text/csv");
});

test("returns a downloaded file and reports a refused download", async () => {
  const blob = new Blob(["name"]);

  global.fetch.mockResolvedValueOnce({
    ok: true,
    status: 200,
    blob: jest.fn().mockResolvedValue(blob),
  });

  await expect(apiDownload("/events/1/guests/export")).resolves.toBe(blob);

  mockResponse({ message: "Event not found" }, 404);

  await expect(apiDownload("/events/1/guests/export")).rejects.toMatchObject({
    message: "Event not found",
    status: 404,
  });
});
