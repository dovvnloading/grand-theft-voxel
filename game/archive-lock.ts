/** Every tab uses the same lock for a deliberate save change (load, new game, kept save).
 * A localStorage read/compare/write is not a cross-tab transaction; the lock narrows that
 * window. Every write still compares the exact selection and record it read, so a browser
 * without Web Locks (older Safari, a page served without HTTPS) keeps working instead of
 * locking the player out of Continue, New Game and saving. */
export async function withArchiveLock<T>(work: () => T | Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  if (!locks?.request) return await work();
  let started = false;
  try {
    return await locks.request('rising-tides-campaign-storage', { mode: 'exclusive' }, () => { started = true; return work(); });
  } catch (error) {
    // A lock the page may not use (an opaque origin, for example) is not a save failure.
    if (started) throw error;
    return await work();
  }
}
