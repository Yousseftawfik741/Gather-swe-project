import { getSafeReturnPath } from './returnPath';

export function getAccountType(location) {
  const path = location.pathname.toLowerCase();
  if (path.startsWith('/partner/')) return 'provider';
  if (path.startsWith('/admin/')) return 'admin';
  return 'customer';
}

export function getAuthEntryPath(path, location) {
  const type = getAccountType(location);
  return type === 'provider' ? `/partner${path}` : type === 'admin' ? '/admin/login' : path;
}

export function getAuthReturnPath(location, user) {
  if (user?.role === 'ADMIN') return '/admin';
  if (user?.role === 'PROVIDER') return '/provider/dashboard';
  const destination = getSafeReturnPath(location.state?.from);
  return /^\/(admin|partner|provider)(\/|$)/i.test(destination) ? '/' : destination;
}
