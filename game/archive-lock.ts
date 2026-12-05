/** Every tab uses the same lock for a deliberate archive/profile mutation.
 * A localStorage read/compare/write is not a cross-tab transaction. */
export async function withArchiveLock<T>(work: () => T | Promise<T>): Promise<T> {
  if (!navigator.locks?.request)
    throw new Error('Safe save changes need a browser with Web Locks on a secure page. Open the published game in a current browser. You can still export existing records here.');
  return navigator.locks.request('rising-tides-campaign-storage', { mode: 'exclusive' }, work);
}
