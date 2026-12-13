/**
 * Prefixes internal paths with Astro's configured BASE_URL so routes work
 * both at root `/` and under a subpath like `/portfoliov1/`.
 */
export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
  if (!path || path === '/') {
    return `${base}/`;
  }
  if (path.startsWith('/#')) {
    return `${base}/${path.slice(1)}`;
  }
  if (path.startsWith('/')) {
    return `${base}${path}`;
  }
  return path;
}
