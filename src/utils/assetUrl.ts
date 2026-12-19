declare global {
  interface Window {
    __INLINE_ASSETS__?: Record<string, string>;
  }
}

/**
 * Resolve asset paths safely across root hosting (/), GitHub Pages subpaths
 * (e.g. /gia-pha-ho-vo/), single-file offline HTML bundles, and Node.js test runners.
 */
export function assetUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  if (typeof window !== 'undefined' && window.__INLINE_ASSETS__?.[clean]) {
    return window.__INLINE_ASSETS__[clean];
  }
  const env = (import.meta as { env?: { BASE_URL?: string } }).env;
  const base = env?.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${clean}`;
}
