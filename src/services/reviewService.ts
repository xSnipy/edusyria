import type { ReviewStats } from '../types/review';
import {
  canSubmitRating,
  recordRatingSubmission,
  type RatingRejectionReason,
} from './reviewModeration';

// Firebase Web config injected at build time via .env (local) or GitHub Secrets (production)
const FIREBASE_PROJECT_ID =
  (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim() ?? '';
const FIREBASE_API_KEY =
  (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim() ?? '';

const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

// Persistent cache saves Firestore reads across page reloads & campus clicks
const RATINGS_CACHE_KEY = 'edusyria:ratings_cache_v1';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

interface FirestoreValue {
  stringValue?: string;
  integerValue?: string;
  timestampValue?: string;
  booleanValue?: boolean;
}

interface FirestoreDocument {
  name: string;
  fields?: {
    institutionId?: FirestoreValue;
    rating?: FirestoreValue;
    createdAt?: FirestoreValue;
    hidden?: FirestoreValue;
  };
}

interface RawStatEntry {
  sum: number;
  count: number;
}

interface CachedRatingsPayload {
  fetchedAt: number;
  stats: Record<string, RawStatEntry>;
}

export class RatingValidationError extends Error {
  reason: RatingRejectionReason;
  constructor(reason: RatingRejectionReason) {
    super(reason);
    this.reason = reason;
  }
}

let memoryCache: CachedRatingsPayload | null = null;
let inflightFetch: Promise<Record<string, RawStatEntry>> | null = null;

export function isDatabaseConfigured(): boolean {
  return FIREBASE_PROJECT_ID.length > 0 && FIREBASE_API_KEY.length > 0;
}

function readPersistentCache(): CachedRatingsPayload | null {
  if (memoryCache && Date.now() - memoryCache.fetchedAt < CACHE_TTL_MS) {
    return memoryCache;
  }
  try {
    const raw = localStorage.getItem(RATINGS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedRatingsPayload;
    if (
      parsed &&
      typeof parsed.fetchedAt === 'number' &&
      parsed.stats &&
      Date.now() - parsed.fetchedAt < CACHE_TTL_MS
    ) {
      memoryCache = parsed;
      return parsed;
    }
  } catch {
    // ignore corrupted cache
  }
  return null;
}

function writePersistentCache(stats: Record<string, RawStatEntry>): void {
  const payload: CachedRatingsPayload = {
    fetchedAt: Date.now(),
    stats,
  };
  memoryCache = payload;
  try {
    localStorage.setItem(RATINGS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

function toStatsMap(rawStats: Record<string, RawStatEntry>): Map<string, ReviewStats> {
  const map = new Map<string, ReviewStats>();
  for (const [id, { sum, count }] of Object.entries(rawStats)) {
    if (count <= 0) continue;
    map.set(id, {
      rating: Math.round((sum / count) * 10) / 10,
      reviewCount: count,
    });
  }
  return map;
}

async function fetchRawStats(forceRefresh = false): Promise<Record<string, RawStatEntry>> {
  if (!isDatabaseConfigured()) return {};

  if (!forceRefresh) {
    const cached = readPersistentCache();
    if (cached) return cached.stats;
  }

  if (inflightFetch && !forceRefresh) {
    return inflightFetch;
  }

  inflightFetch = (async () => {
    const stats: Record<string, RawStatEntry> = {};
    let pageToken = '';

    for (let page = 0; page < 10; page++) {
      const url = new URL(`${FIRESTORE_BASE}/reviews`);
      url.searchParams.set('pageSize', '300');
      url.searchParams.set('key', FIREBASE_API_KEY);
      if (pageToken) url.searchParams.set('pageToken', pageToken);

      const res = await fetch(url.toString());
      if (!res.ok) break;

      const data = (await res.json()) as {
        documents?: FirestoreDocument[];
        nextPageToken?: string;
      };

      for (const doc of data.documents ?? []) {
        const f = doc.fields;
        if (f?.hidden?.booleanValue === true) continue;
        const instId = f?.institutionId?.stringValue;
        const rating = Number(f?.rating?.integerValue ?? 0);
        if (!instId || !Number.isInteger(rating) || rating < 1 || rating > 5) continue;

        const prev = stats[instId] ?? { sum: 0, count: 0 };
        prev.sum += rating;
        prev.count += 1;
        stats[instId] = prev;
      }

      if (!data.nextPageToken) break;
      pageToken = data.nextPageToken;
    }

    writePersistentCache(stats);
    return stats;
  })();

  try {
    return await inflightFetch;
  } finally {
    inflightFetch = null;
  }
}

/**
 * Computes star-rating stats from the 15-minute persistent cache.
 */
export async function fetchAllReviewStats(
  forceRefresh = false
): Promise<Map<string, ReviewStats>> {
  if (!isDatabaseConfigured()) return new Map();
  try {
    const raw = await fetchRawStats(forceRefresh);
    return toStatsMap(raw);
  } catch {
    return new Map();
  }
}

/**
 * Submits a 1–5 star rating to Firestore and optimistically updates the persistent cache
 * (0 extra Firestore re-reads).
 */
export async function submitCampusRating(
  institutionId: string,
  rating: number
): Promise<void> {
  if (!isDatabaseConfigured()) {
    throw new Error('Database not configured');
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error('Invalid rating');
  }

  const check = canSubmitRating(institutionId);
  if (!check.ok) {
    throw new RatingValidationError(check.reason);
  }

  const res = await fetch(
    `${FIRESTORE_BASE}/reviews?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          institutionId: { stringValue: institutionId },
          rating: { integerValue: String(rating) },
          createdAt: { timestampValue: new Date().toISOString() },
        },
      }),
    }
  );

  if (!res.ok) {
    throw new Error('Failed to save rating');
  }

  recordRatingSubmission(institutionId, rating);

  // Optimistically update persistent cache so average & count update instantly with 0 reads
  const current = { ...(readPersistentCache()?.stats ?? {}) };
  const prev = current[institutionId] ?? { sum: 0, count: 0 };
  current[institutionId] = { sum: prev.sum + rating, count: prev.count + 1 };
  writePersistentCache(current);
}
