import { getSafeReturnPath } from './returnPath';

function getRequestedAccountType(location) {
  return new URLSearchParams(location.search || '')
    .get('accountType');
}

function isProviderPath(path) {
  const pathname = path.split(/[?#]/, 1)[0];

  let end = pathname.length;

  while (end > 1 && pathname[end - 1] === '/') {
    end -= 1;
  }

  return pathname.slice(0, end).toLowerCase() === '/provider';
}

export function getAccountType(location) {
  const requested = getRequestedAccountType(location);

  if (requested === 'customer' || requested === 'provider') {
    return requested;
  }

  const destination = getSafeReturnPath(
    location.state?.from
  );

  return isProviderPath(destination)
    ? 'provider'
    : 'customer';
}

export function getAuthEntryPath(path, location) {
  const accountType = getAccountType(location);
  const requested = getRequestedAccountType(location);

  if (
    accountType === 'provider' ||
    requested === 'customer'
  ) {
    return `${path}?accountType=${accountType}`;
  }

  return path;
}

export function getAuthReturnPath(location, user) {
  if (user?.role === 'ADMIN') {
    return '/admin';
  }

  const destination = getSafeReturnPath(
    location.state?.from
  );

  const accountType = getAccountType(location);
  const requested = getRequestedAccountType(location);

  if (accountType === 'provider') {
    if (
      user?.role === 'CUSTOMER' ||
      user?.role === 'PROVIDER'
    ) {
      return isProviderPath(destination)
        ? destination
        : '/provider';
    }

    return isProviderPath(destination)
      ? '/'
      : destination;
  }

  if (
    requested === 'customer' &&
    isProviderPath(destination)
  ) {
    return '/';
  }

  return destination;
}
