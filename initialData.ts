/**
 * Shared "initial data" channel for SSR + hydration.
 *
 * The Express server fetches the matched page's Firestore document up front,
 * passes it to entry-server's render(), and also serialises it to
 * window.__INITIAL_DATA__. The client reads the same object before hydrating.
 * Data-fetching route wrappers seed their initial state from it so the server
 * render and the client's first render are identical (no hydration mismatch)
 * and the client skips a redundant fetch.
 *
 * Shape: { slug: string, page: <dynamic_pages doc data> | null } | null
 */

export interface InitialData {
  slug: string;
  page: any | null;
}

let INITIAL_DATA: InitialData | null = null;

export const setInitialData = (data: InitialData | null) => {
  INITIAL_DATA = data || null;
};

export const getInitialData = (): InitialData | null => INITIAL_DATA;

/** Returns the injected page payload only when it matches the given slug. */
export const getInitialPageForSlug = (slug: string): any | null => {
  if (INITIAL_DATA && INITIAL_DATA.slug === slug) return INITIAL_DATA.page;
  return null;
};

/**
 * Clears the injected data after hydration so later client-side navigations
 * fetch fresh data instead of reusing the server snapshot.
 */
export const clearInitialData = () => {
  INITIAL_DATA = null;
  if (typeof window !== 'undefined') {
    try {
      delete (window as any).__INITIAL_DATA__;
    } catch {
      (window as any).__INITIAL_DATA__ = undefined;
    }
  }
};
