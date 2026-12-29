import type {
  ReviewStats,
  StudentReview,
  SubmitReviewInput,
} from '../types/review';
import { getFreshIdToken, type AuthUser } from './authService';
import {
  FIREBASE_API_KEY,
  FIRESTORE_BASE,
  isDatabaseConfigured,
} from './firebaseConfig';
import {
  clearCampusRatingHistory,
  isCleanReviewText,
  pruneDeletedCampusRatings,
  recordRatingSubmission,
  validateRatingSubmission,
  type RatingRejectionReason,
} from './reviewModeration';

export { isDatabaseConfigured };

// In-tab 15-minute memory cache avoids extra Firestore reads when switching campuses;
// full page reloads (F5) fetch fresh from Firestore, with localStorage kept as offline fallback.
const REVIEWS_CACHE_KEY = 'edusyria:reviews_cache_v2';
const CACHE_TTL_MS = 15 * 60 * 1000;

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
    authorUid?: FirestoreValue;
    authorName?: FirestoreValue;
    rating?: FirestoreValue;
    comment?: FirestoreValue;
    createdAt?: FirestoreValue;
    hidden?: FirestoreValue;
  };
}

interface CachedReviewsPayload {
  fetchedAt: number;
  reviews: StudentReview[];
}

export class RatingValidationError extends Error {
  reason: RatingRejectionReason;
  constructor(reason: RatingRejectionReason) {
    super(reason);
    this.reason = reason;
  }
}

let memoryCache: CachedReviewsPayload | null = null;
let inflightFetch: Promise<StudentReview[]> | null = null;

function readSessionCache(): CachedReviewsPayload | null {
  if (memoryCache && Date.now() - memoryCache.fetchedAt < CACHE_TTL_MS) {
    return memoryCache;
  }
  return null;
}

function readOfflineFallback(): StudentReview[] {
  if (memoryCache) return memoryCache.reviews;
  try {
    const raw = localStorage.getItem(REVIEWS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CachedReviewsPayload;
    if (parsed && Array.isArray(parsed.reviews)) {
      return parsed.reviews;
    }
  } catch {
    // ignore corrupted cache
  }
  return [];
}

function writePersistentCache(reviews: StudentReview[]): void {
  const payload: CachedReviewsPayload = {
    fetchedAt: Date.now(),
    reviews,
  };
  memoryCache = payload;
  try {
    localStorage.setItem(REVIEWS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

function parseFirestoreDoc(doc: FirestoreDocument): StudentReview | null {
  const f = doc.fields;
  if (f?.hidden?.booleanValue === true) return null;

  const institutionId = f?.institutionId?.stringValue;
  const rating = Number(f?.rating?.integerValue ?? 0);
  if (!institutionId || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return null;
  }

  const authorUid = f?.authorUid?.stringValue?.trim() || undefined;
  const authorName = f?.authorName?.stringValue?.trim() || undefined;
  const comment = f?.comment?.stringValue?.trim() || undefined;
  if (!isCleanReviewText(authorName, comment)) {
    return null;
  }

  const id = doc.name.split('/').pop() ?? `${Date.now()}`;
  return {
    id,
    institutionId,
    authorUid,
    authorName,
    rating,
    comment,
    createdAt: f?.createdAt?.timestampValue ?? new Date().toISOString(),
  };
}

async function fetchAllReviewsCached(forceRefresh = false): Promise<StudentReview[]> {
  if (!isDatabaseConfigured()) return [];

  if (!forceRefresh) {
    const cached = readSessionCache();
    if (cached) return cached.reviews;
  }

  if (inflightFetch && !forceRefresh) {
    return inflightFetch;
  }

  inflightFetch = (async () => {
    const collected: StudentReview[] = [];
    let pageToken = '';

    for (let page = 0; page < 10; page++) {
      const url = new URL(`${FIRESTORE_BASE}/reviews`);
      url.searchParams.set('pageSize', '300');
      url.searchParams.set('key', FIREBASE_API_KEY);
      if (pageToken) url.searchParams.set('pageToken', pageToken);

      const res = await fetch(url.toString(), { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`Firestore read failed (${res.status})`);
      }

      const data = (await res.json()) as {
        documents?: FirestoreDocument[];
        nextPageToken?: string;
      };

      for (const doc of data.documents ?? []) {
        const parsed = parseFirestoreDoc(doc);
        if (parsed) collected.push(parsed);
      }

      if (!data.nextPageToken) break;
      pageToken = data.nextPageToken;
    }

    collected.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    pruneDeletedCampusRatings(
      new Set(collected.map((r) => r.institutionId)),
      new Set(collected.map((r) => r.id))
    );
    writePersistentCache(collected);
    return collected;
  })();

  try {
    return await inflightFetch;
  } finally {
    inflightFetch = null;
  }
}

function computeStatsMap(reviews: StudentReview[]): Map<string, ReviewStats> {
  const accum = new Map<string, { sum: number; count: number }>();
  for (const r of reviews) {
    const entry = accum.get(r.institutionId) ?? { sum: 0, count: 0 };
    entry.sum += r.rating;
    entry.count += 1;
    accum.set(r.institutionId, entry);
  }

  const statsMap = new Map<string, ReviewStats>();
  for (const [id, { sum, count }] of accum.entries()) {
    statsMap.set(id, {
      rating: Math.round((sum / count) * 10) / 10,
      reviewCount: count,
    });
  }
  return statsMap;
}

export async function fetchAllReviewStats(
  forceRefresh = false
): Promise<Map<string, ReviewStats>> {
  if (!isDatabaseConfigured()) return new Map();
  try {
    const all = await fetchAllReviewsCached(forceRefresh);
    return computeStatsMap(all);
  } catch {
    return computeStatsMap(readOfflineFallback());
  }
}

export async function fetchInstitutionReviews(
  institutionId: string,
  forceRefresh = false
): Promise<StudentReview[]> {
  if (!isDatabaseConfigured()) return [];
  try {
    const all = await fetchAllReviewsCached(forceRefresh);
    return all.filter((r) => r.institutionId === institutionId);
  } catch {
    return readOfflineFallback().filter(
      (r) => r.institutionId === institutionId
    );
  }
}

/**
 * Saves or updates a signed-in Gmail user's single review per campus
 * using deterministic doc ID `${institutionId}_${user.uid}` (enforced in Firestore Rules).
 */
export async function submitCampusReview(
  input: SubmitReviewInput,
  user: AuthUser
): Promise<StudentReview> {
  if (!isDatabaseConfigured()) {
    throw new Error('Database not configured');
  }
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    throw new Error('Invalid rating');
  }

  const cleanName = (input.authorName?.trim() || user.displayName).slice(0, 40);
  const cleanComment = input.comment?.trim() ?? '';

  const check = validateRatingSubmission(
    input.institutionId,
    cleanName,
    cleanComment,
    true
  );
  if (!check.ok) {
    throw new RatingValidationError(check.reason);
  }

  const idToken = await getFreshIdToken();
  const reviewDocId = `${input.institutionId}_${user.uid}`;
  const createdAt = new Date().toISOString();

  const fields: Record<string, FirestoreValue> = {
    institutionId: { stringValue: input.institutionId },
    authorUid: { stringValue: user.uid },
    authorName: { stringValue: cleanName },
    rating: { integerValue: String(input.rating) },
    createdAt: { timestampValue: createdAt },
  };
  if (cleanComment) fields.comment = { stringValue: cleanComment };

  const res = await fetch(
    `${FIRESTORE_BASE}/reviews/${encodeURIComponent(reviewDocId)}?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ fields }),
    }
  );

  if (!res.ok) {
    throw new Error(
      res.status === 403
        ? 'Permission denied — verify Firestore Rules & Google Sign-In.'
        : 'Failed to save rating'
    );
  }

  const doc = (await res.json()) as FirestoreDocument;
  const created: StudentReview = parseFirestoreDoc(doc) ?? {
    id: reviewDocId,
    institutionId: input.institutionId,
    authorUid: user.uid,
    authorName: cleanName,
    rating: input.rating,
    comment: cleanComment || undefined,
    createdAt,
  };

  recordRatingSubmission(input.institutionId, input.rating, created.id);

  // Optimistic session cache update (0 extra Firestore reads)
  const current = (readSessionCache()?.reviews ?? readOfflineFallback()).filter(
    (r) => r.id !== created.id
  );
  writePersistentCache([created, ...current]);

  return created;
}

export async function deleteMyCampusReview(
  institutionId: string,
  user: AuthUser
): Promise<void> {
  if (!isDatabaseConfigured()) return;
  const idToken = await getFreshIdToken();
  const reviewDocId = `${institutionId}_${user.uid}`;
  const res = await fetch(
    `${FIRESTORE_BASE}/reviews/${encodeURIComponent(reviewDocId)}?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${idToken}` },
    }
  );
  if (!res.ok && res.status !== 404) {
    throw new Error('Failed to delete review');
  }
  clearCampusRatingHistory(institutionId);
  const current = (readSessionCache()?.reviews ?? readOfflineFallback()).filter(
    (r) => r.id !== reviewDocId
  );
  writePersistentCache(current);
}
