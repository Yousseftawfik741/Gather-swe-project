
function normalizeApiUrl(url) {
  let end = url.length;

  while (end > 0 && url[end - 1] === '/') {
    end -= 1;
  }

  return url.slice(0, end);
}

const API_BASE_URL = normalizeApiUrl(
  process.env.REACT_APP_API_URL || 'http://localhost:5000/api'
);

class AuthApiError extends Error {
  constructor(message, status, errors = {}) {
    super(message);
    this.name = 'AuthApiError';
    this.status = status;
    this.errors = errors;
  }
}

async function authRequest(endpoint, body, method = 'GET') {
  const options = {
    method,
    credentials: 'include',
    headers: {
      Accept: 'application/json'
    }
  };

  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;

  try {
    response = await fetch(
      `${API_BASE_URL}/auth/${endpoint}`,
      options
    );
  } catch {
    throw new AuthApiError(
      'Unable to connect to Gather. Please try again later.',
      0
    );
  }

  let result;

  try {
    result = await response.json();
  } catch {
    throw new AuthApiError(
      'An unexpected server response was received.',
      response.status
    );
  }

  if (!response.ok || result?.success !== true) {
    throw new AuthApiError(
      result?.message || 'Something went wrong. Please try again.',
      response.status,
      result?.errors || {}
    );
  }

  return result;
}

export function registerUser({
  firstName,
  lastName,
  email,
  password,
  accountType,
  businessName,
  phone,
  address
}) {
  return authRequest(accountType === 'provider' ? 'partner/register' : 'register', {
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    email: email.trim().toLowerCase(),
    password,
    ...(accountType === 'provider' ? { accountType, businessName, phone, address } : {})
  }, 'POST');
}

export function loginUser({ email, password, accountType }) {
  return authRequest(accountType === 'provider' ? 'partner/login' : accountType === 'admin' ? 'admin/login' : 'login', {
    email: email.trim().toLowerCase(),
    password
  }, 'POST');
}

export function getCurrentUser() {
  return authRequest('me');
}

export function logoutUser() {
  return authRequest('logout', undefined, 'POST');
}

export { AuthApiError };
