function isUnsafePath(path) {
  return (
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.includes('\\') ||
    Array.from(path).some((character) => {
      const code = character.charCodeAt(0);

      return code <= 31 || code === 127;
    })
  );
}

function removeTrailingSlashes(path) {
  let end = path.length;

  while (end > 0 && path[end - 1] === '/') {
    end -= 1;
  }

  return path.slice(0, end);
}

export function getSafeReturnPath(from) {
  if (!from || typeof from.pathname !== 'string') {
    return '/';
  }

  const {
    pathname,
    search = '',
    hash = ''
  } = from;

  if (
    isUnsafePath(pathname) ||
    pathname.includes('?') ||
    pathname.includes('#') ||
    typeof search !== 'string' ||
    typeof hash !== 'string' ||
    (search !== '' && !search.startsWith('?')) ||
    (hash !== '' && !hash.startsWith('#'))
  ) {
    return '/';
  }

  try {
    if (isUnsafePath(decodeURIComponent(pathname))) {
      return '/';
    }

    const base = 'https://gather.invalid';

    const destination = new URL(
      pathname + search + hash,
      base
    );

    const decodedPath = decodeURIComponent(
      destination.pathname
    );

    if (
      destination.origin !== base ||
      isUnsafePath(destination.pathname) ||
      isUnsafePath(decodedPath)
    ) {
      return '/';
    }

    const normalizedPath = removeTrailingSlashes(
      decodedPath
    ).toLowerCase();

    if (
      normalizedPath === '/login' ||
      normalizedPath === '/register'
    ) {
      return '/';
    }

    return (
      destination.pathname +
      destination.search +
      destination.hash
    );
  } catch {
    return '/';
  }
}