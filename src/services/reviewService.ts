import type {
  ReviewStats,
  StudentReview,
  SubmitReviewInput,
} from '../types/review';
import {
  isCleanReviewText,
  recordReviewSubmission,
  validateReviewSubmission,
  type ModerationRejectionReason,
} from './reviewModeration';

// Firebase Web config injected at build time via .env (local) or GitHub Secrets (production)
const FIREBASE_PROJECT_ID =
  (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim() ?? '';
const FIREBASE_API_KEY =
  (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim() ?? '';

const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

// Persistent cache prevents unnecessary Firestore document reads across reloads & campus clicks
const REVIEWS_CACHE_KEY = 'edusyria:reviews_cache_v1';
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
    authorName?: FirestoreValue;
    majorName?: FirestoreValue;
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

export class ReviewValidationError extends Error {
  reason: ModerationRejectionReason;
  constructor(reason: ModerationRejectionReason) {
    super(reason);
    this.reason = reason;
  }
}

let memoryCache: CachedReviewsPayload | null = null;
let inflightFetch: Promise<StudentReview[]> | null = null;

export function isDatabaseConfigured(): boolean {
  return FIREBASE_PROJECT_ID.length > 0 && FIREBASE_API_KEY.length > 0;
}

function readPersistentCache(): CachedReviewsPayload | null {
  if (memoryCache && Date.now() - memoryCache.fetchedAt < CACHE_TTL_MS) {
    return memoryCache;
  }
  try {
    const raw = localStorage.getItem(REVIEWS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedReviewsPayload;
    if (
      parsed &&
      typeof parsed.fetchedAt === 'number' &&
      Array.isArray(parsed.reviews) &&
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

function writePersistentCache(reviews: StudentReview[]): void {
  const payload: CachedReviewsPayload = {
    fetchedAt: Date.now(),
    reviews,
  };
  memoryCache = payload;
  try {
    localStorage.setItem(REVIEWS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

function parseFirestoreDoc(doc: FirestoreDocument): StudentReview | null {
  const f = doc.fields;
  if (f?.hidden?.booleanValue === true) return null;
  if (
    !f?.institutionId?.stringValue ||
    !f.authorName?.stringValue ||
    !f.comment?.stringValue
  ) {
    return null;
  }
  const rating = Number(f.rating?.integerValue ?? 0);
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) return null;
  if (!isCleanReviewText(f.authorName.stringValue, f.comment.stringValue)) {
    return null;
  }

  const id = doc.name.split('/').pop() ?? `${Date.now()}`;
  return {
    id,
    institutionId: f.institutionId.stringValue,
    authorName: f.authorName.stringValue,
    majorName: f.majorName?.stringValue || undefined,
    rating,
    comment: f.comment.stringValue,
    createdAt: f.createdAt?.timestampValue ?? new Date().toISOString(),
  };
}

async function fetchAllReviewsCached(forceRefresh = false): Promise<StudentReview[]> {
  if (!isDatabaseConfigured()) return [];

  if (!forceRefresh) {
    const cached = readPersistentCache();
    if (cached) return cached.reviews;
  }

  if (inflightFetch && !forceRefresh) {
    return inflightFetch;
  }

  inflightFetch = (async () => {
    const collected: StudentReview[] = [];
    let pageToken = '';

    for (let page = 0; page < 5; page++) {
      const url = new URL(`${FIRESTORE_BASE}/reviews`);
      url.searchParams.set('pageSize', '200');
      url.searchParams.set('key', FIREBASE_API_KEY);
      if (pageToken) url.searchParams.set('pageToken', pageToken);

      const res = await fetch(url.toString());
      if (!res.ok) break;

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

/**
 * Computes stats from the persistent cache (only fetches Firestore once every 15 min).
 */
export async function fetchAllReviewStats(
  forceRefresh = false
): Promise<Map<string, ReviewStats>> {
  if (!isDatabaseConfigured()) return new Map();
  try {
    const all = await fetchAllReviewsCached(forceRefresh);
    return computeStatsMap(all);
  } catch {
    return new Map();
  }
}

/**
 * Returns cached reviews for a campus with 0 extra Firestore reads when cache is warm.
 */
export async function fetchInstitutionReviews(
  institutionId: string,
  forceRefresh = false
): Promise<StudentReview[]> {
  if (!isDatabaseConfigured()) return [];
  const all = await fetchAllReviewsCached(forceRefresh);
  return all.filter((r) => r.institutionId === institutionId);
}

/**
 * Validates against troll/spam filters & rate limits, posts to Firestore,
 * and updates persistent cache optimistically (0 extra Firestore re-reads).
 */
export async function submitInstitutionReview(
  input: SubmitReviewInput
): Promise<StudentReview> {
  if (!isDatabaseConfigured()) {
    throw new Error('Database not configured');
  }

  const authorName = input.authorName.trim();
  const comment = input.comment.trim();
  const majorName = input.majorName?.trim() ?? '';

  const check = validateReviewSubmission(
    input.institutionId,
    authorName,
    majorName,
    comment
  );
  if (!check.ok && check.reason) {
    throw new ReviewValidationError(check.reason);
  }

  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    throw new Error('Invalid rating');
  }

  const createdAt = new Date().toISOString();
  const fields: Record<string, FirestoreValue> = {
    institutionId: { stringValue: input.institutionId },
    authorName: { stringValue: authorName },
    rating: { integerValue: String(input.rating) },
    comment: { stringValue: comment },
    createdAt: { timestampValue: createdAt },
  };
  if (majorName) {
    fields.majorName = { stringValue: majorName };
  }

  const res = await fetch(
    `${FIRESTORE_BASE}/reviews?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields }),
    }
  );

  if (!res.ok) {
    throw new Error('Failed to submit review');
  }

  const doc = (await res.json()) as FirestoreDocument;
  const created: StudentReview = parseFirestoreDoc(doc) ?? {
    id: `${Date.now()}`,
    institutionId: input.institutionId,
    authorName,
    majorName: majorName || undefined,
    rating: input.rating,
    comment,
    createdAt,
  };

  recordReviewSubmission(input.institutionId);

  // Optimistically update persistent cache so no extra Firestore reads are needed
  const current = readPersistentCache()?.reviews ?? [];
  writePersistentCache([created, ...current]);

  return created;
}
