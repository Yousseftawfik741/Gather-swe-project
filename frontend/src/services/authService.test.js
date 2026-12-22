import {
  registerUser,
  loginUser,
  getCurrentUser,
  logoutUser,
  AuthApiError
} from './authService';

const API_BASE_URL = (process.env.REACT_APP_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
const originalFetch = global.fetch;

beforeEach(() => {
  global.fetch = jest.fn();
});

afterEach(() => {
  global.fetch = originalFetch;
});

function mockResponse(status, body) {
  global.fetch.mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    json: jest.fn().mockResolvedValue(body)
  });
}

test('registers a user with normalized registration data', async () => {
  const response = {
    success: true,
    message: 'Registration successful',
    data: {
      user: {
        id: 'user-1',
        firstName: 'Test',
        lastName: 'User',
        email: 'test@example.com',
        role: 'CUSTOMER'
      }
    }
  };

  mockResponse(201, response);

  const result = await registerUser({
    firstName: '  Test  ',
    lastName: '  User  ',
    email: '  TEST@EXAMPLE.COM  ',
    password: 'Test1234 ',
    role: 'ADMIN'
  });

  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(global.fetch).toHaveBeenCalledWith(API_BASE_URL + '/auth/register', {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      firstName: 'Test',
      lastName: 'User',
      email: 'test@example.com',
      password: 'Test1234 '
    })
  });

  expect(result).toEqual(response);
});

test('logs in a user with normalized credentials', async () => {
  const response = {
    success: true,
    message: 'Login successful',
    data: {
      user: {
        id: 'user-1',
        firstName: 'Test',
        lastName: 'User',
        email: 'test@example.com',
        role: 'CUSTOMER'
      }
    }
  };

  mockResponse(200, response);

  const result = await loginUser({
    email: '  TEST@EXAMPLE.COM  ',
    password: 'Test1234 '
  });

  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(global.fetch).toHaveBeenCalledWith(API_BASE_URL + '/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      email: 'test@example.com',
      password: 'Test1234 '
    })
  });

  expect(result).toEqual(response);
});

test('retrieves the current authenticated user', async () => {
  const response = {
    success: true,
    data: {
      user: {
        id: 'user-1',
        firstName: 'Test',
        lastName: 'User',
        email: 'test@example.com',
        role: 'CUSTOMER'
      }
    }
  };

  mockResponse(200, response);

  const result = await getCurrentUser();

  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(global.fetch).toHaveBeenCalledWith(API_BASE_URL + '/auth/me', {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json'
    }
  });

  expect(result).toEqual(response);
});

test('logs out the authenticated user', async () => {
  const response = {
    success: true,
    message: 'Logout successful'
  };

  mockResponse(200, response);

  const result = await logoutUser();

  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(global.fetch).toHaveBeenCalledWith(API_BASE_URL + '/auth/logout', {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: 'application/json'
    }
  });

  expect(result).toEqual(response);
});

test('preserves backend registration validation errors', async () => {
  const errors = {
    firstName: ['First name is required'],
    email: ['Invalid email address']
  };

  mockResponse(400, {
    success: false,
    message: 'Invalid registration data',
    errors
  });

  const request = registerUser({
    firstName: '',
    lastName: 'User',
    email: 'invalid-email',
    password: 'Test1234'
  });

  await expect(request).rejects.toBeInstanceOf(AuthApiError);
  await expect(request).rejects.toMatchObject({
    name: 'AuthApiError',
    message: 'Invalid registration data',
    status: 400,
    errors
  });

  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('rejects invalid login credentials', async () => {
  mockResponse(401, {
    success: false,
    message: 'Invalid email or password'
  });

  const request = loginUser({
    email: 'test@example.com',
    password: 'WrongPassword123'
  });

  await expect(request).rejects.toBeInstanceOf(AuthApiError);
  await expect(request).rejects.toMatchObject({
    name: 'AuthApiError',
    message: 'Invalid email or password',
    status: 401,
    errors: {}
  });

  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('rejects unauthenticated current user requests', async () => {
  mockResponse(401, {
    success: false,
    message: 'Authentication required'
  });

  const request = getCurrentUser();

  await expect(request).rejects.toBeInstanceOf(AuthApiError);
  await expect(request).rejects.toMatchObject({
    name: 'AuthApiError',
    message: 'Authentication required',
    status: 401,
    errors: {}
  });

  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('rejects registration with an already registered email', async () => {
  mockResponse(409, {
    success: false,
    message: 'Email is already registered'
  });

  const request = registerUser({
    firstName: 'Test',
    lastName: 'User',
    email: 'test@example.com',
    password: 'Test1234'
  });

  await expect(request).rejects.toBeInstanceOf(AuthApiError);
  await expect(request).rejects.toMatchObject({
    name: 'AuthApiError',
    message: 'Email is already registered',
    status: 409,
    errors: {}
  });

  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('handles authentication rate limit errors', async () => {
  mockResponse(429, {
    success: false,
    message: 'Too many login attempts. Please try again later.'
  });

  const request = loginUser({
    email: 'test@example.com',
    password: 'Test1234'
  });

  await expect(request).rejects.toBeInstanceOf(AuthApiError);
  await expect(request).rejects.toMatchObject({
    name: 'AuthApiError',
    message: 'Too many login attempts. Please try again later.',
    status: 429,
    errors: {}
  });

  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('handles internal server errors', async () => {
  mockResponse(500, {
    success: false,
    message: 'Internal server error'
  });

  const request = loginUser({
    email: 'test@example.com',
    password: 'Test1234'
  });

  await expect(request).rejects.toBeInstanceOf(AuthApiError);
  await expect(request).rejects.toMatchObject({
    name: 'AuthApiError',
    message: 'Internal server error',
    status: 500,
    errors: {}
  });

  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('rejects unsuccessful response payloads', async () => {
  mockResponse(200, {
    success: false,
    message: 'Authentication failed'
  });

  const request = getCurrentUser();

  await expect(request).rejects.toBeInstanceOf(AuthApiError);
  await expect(request).rejects.toMatchObject({
    name: 'AuthApiError',
    message: 'Authentication failed',
    status: 200,
    errors: {}
  });

  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('rejects response payloads without success confirmation', async () => {
  mockResponse(200, {});

  const request = getCurrentUser();

  await expect(request).rejects.toBeInstanceOf(AuthApiError);
  await expect(request).rejects.toMatchObject({
    name: 'AuthApiError',
    message: 'Something went wrong. Please try again.',
    status: 200,
    errors: {}
  });

  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('handles authentication network failures', async () => {
  global.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

  const request = loginUser({
    email: 'test@example.com',
    password: 'Test1234'
  });

  await expect(request).rejects.toBeInstanceOf(AuthApiError);
  await expect(request).rejects.toMatchObject({
    name: 'AuthApiError',
    message: 'Unable to connect to Gather. Please try again later.',
    status: 0,
    errors: {}
  });

  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('handles invalid JSON responses', async () => {
  global.fetch.mockResolvedValueOnce({
    ok: false,
    status: 502,
    json: jest.fn().mockRejectedValue(new SyntaxError('Invalid JSON'))
  });

  const request = getCurrentUser();

  await expect(request).rejects.toBeInstanceOf(AuthApiError);
  await expect(request).rejects.toMatchObject({
    name: 'AuthApiError',
    message: 'An unexpected server response was received.',
    status: 502,
    errors: {}
  });

  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test.each([
  [undefined, 'http://localhost:5000/api/auth/me'],
  ['https://example.com/api', 'https://example.com/api/auth/me'],
  ['https://example.com/api/', 'https://example.com/api/auth/me'],
  ['https://example.com/api///', 'https://example.com/api/auth/me']
])('normalizes configured API URLs: %s', async (configuredUrl, expectedUrl) => {
  const originalUrl = process.env.REACT_APP_API_URL;
  let isolatedGetCurrentUser;

  try {
    if (configuredUrl === undefined) {
      delete process.env.REACT_APP_API_URL;
    } else {
      process.env.REACT_APP_API_URL = configuredUrl;
    }

    jest.isolateModules(() => {
      isolatedGetCurrentUser = require('./authService').getCurrentUser;
    });

    const response = { success: true };
    mockResponse(200, response);

    await expect(isolatedGetCurrentUser()).resolves.toEqual(response);

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith(expectedUrl, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json'
      }
    });
  } finally {
    if (originalUrl === undefined) {
      delete process.env.REACT_APP_API_URL;
    } else {
      process.env.REACT_APP_API_URL = originalUrl;
    }
  }
});
