/**
 * Runtime Firestore cost & traffic protection utilities.
 *
 * Guarantees:
 * 1. Reference-counted singleton listeners — calling subscribe*() from multiple
 *    screens or re-renders never opens duplicate Firestore onSnapshot streams.
 * 2. Route-aware scoping — separates patient routes from staff routes (/doctor,
 *    /psychologist, /admin) so patients never subscribe to full collections.
 * 3. Client-side read anomaly monitor — tracks rolling 60s document reads per
 *    browser tab and logs a warning if an abnormal spike occurs.
 */

interface ActiveListenerEntry {
  refCount: number;
  unsub: () => void;
  createdAt: number;
}

const activeListeners = new Map<string, ActiveListenerEntry>();

interface ReadEvent {
  ts: number;
  source: string;
  docs: number;
  bytes: number;
}

const recentReadEvents: ReadEvent[] = [];
const ROLLING_WINDOW_MS = 60_000;
const ANOMALY_DOCS_PER_MIN = 600;
let lastAnomalyWarnAt = 0;

/**
 * Returns true only when the user is currently on a staff/back-office route
 * that legitimately needs multi-patient collections.
 */
export function isStaffRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  return (
    path.startsWith('/doctor') ||
    path.startsWith('/medico') ||
    path.startsWith('/psychologist') ||
    path.startsWith('/psicologo') ||
    path.startsWith('/admin')
  );
}

/**
 * Acquires a reference-counted singleton listener for `key`.
 * If a listener with the same key is already active, increments its refCount
 * without opening a second Firestore stream. When all consumers unsubscribe,
 * the underlying Firestore unsubscribe is called once.
 */
export function acquireSingletonListener(
  key: string,
  createUnsub: () => () => void
): () => void {
  const existing = activeListeners.get(key);
  if (existing) {
    existing.refCount += 1;
  } else {
    const unsub = createUnsub();
    activeListeners.set(key, {
      refCount: 1,
      unsub,
      createdAt: Date.now(),
    });
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    const entry = activeListeners.get(key);
    if (!entry) return;
    entry.refCount -= 1;
    if (entry.refCount <= 0) {
      activeListeners.delete(key);
      try {
        entry.unsub();
      } catch (e) {
        console.warn(`[FirestoreGuard] Failed to unsubscribe "${key}":`, e);
      }
    }
  };
}

/**
 * Records document reads and estimated payload bytes for anomaly detection.
 */
export function trackClientReads(
  source: string,
  docCount: number,
  estimatedBytes = 0
): void {
  const now = Date.now();
  recentReadEvents.push({
    ts: now,
    source,
    docs: Math.max(0, docCount),
    bytes: Math.max(0, estimatedBytes),
  });

  // Prune events older than 60s
  const cutoff = now - ROLLING_WINDOW_MS;
  while (recentReadEvents.length > 0 && recentReadEvents[0].ts < cutoff) {
    recentReadEvents.shift();
  }

  let totalDocs = 0;
  let totalBytes = 0;
  for (const ev of recentReadEvents) {
    totalDocs += ev.docs;
    totalBytes += ev.bytes;
  }

  if (totalDocs >= ANOMALY_DOCS_PER_MIN && now - lastAnomalyWarnAt > 30_000) {
    lastAnomalyWarnAt = now;
    console.warn(
      `[FirestoreGuard] High read rate detected: ${totalDocs} docs (~${(
        totalBytes /
        (1024 * 1024)
      ).toFixed(2)} MB) in the last 60s. Latest source: ${source}`
    );
  }
}

/**
 * Diagnostic snapshot for debugging/admin inspection.
 */
export function getClientFirestoreStats() {
  const now = Date.now();
  const cutoff = now - ROLLING_WINDOW_MS;
  while (recentReadEvents.length > 0 && recentReadEvents[0].ts < cutoff) {
    recentReadEvents.shift();
  }
  const bySource: Record<string, { docs: number; bytes: number }> = {};
  let totalDocs = 0;
  let totalBytes = 0;
  for (const ev of recentReadEvents) {
    totalDocs += ev.docs;
    totalBytes += ev.bytes;
    if (!bySource[ev.source]) bySource[ev.source] = { docs: 0, bytes: 0 };
    bySource[ev.source].docs += ev.docs;
    bySource[ev.source].bytes += ev.bytes;
  }
  return {
    activeSingletonListeners: Array.from(activeListeners.entries()).map(
      ([key, v]) => ({ key, refCount: v.refCount, ageSec: Math.round((now - v.createdAt) / 1000) })
    ),
    last60sDocs: totalDocs,
    last60sBytes: totalBytes,
    bySource,
  };
}
