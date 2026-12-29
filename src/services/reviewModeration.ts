const RATING_HISTORY_KEY = 'edusyria:user_ratings_v1';
const GLOBAL_COOLDOWN_MS = 30 * 1000; // 30 seconds between submissions across campuses

const LINK_OR_HANDLE_PATTERN =
  /(https?:\/\/|www\.|t\.me\/|wa\.me\/|\b[a-z0-9-]+\.(com|net|org|sy|io|xyz|tk)\b)/i;

const REPEATED_CHARS_PATTERN = /(.)\1{6,}/;

const BLOCKED_TERMS_PATTERN =
  /\b(fuck|shit|bitch|asshole|bastard|whore|slut|retard|scam|crypto|casino|porn|sex)\b|(كسم|شرموط|منيك|قحبة|عرص|ابن الكلب|حيوان|تافهين|احتيال|نصب)/i;

export type RatingRejectionReason =
  | 'already-rated'
  | 'cooldown-global'
  | 'too-long'
  | 'links-blocked'
  | 'spam-pattern'
  | 'profanity';

export type StoredCampusRating = number | { rating: number; reviewId?: string };

interface UserRatingHistory {
  lastPostAt?: number;
  ratings?: Record<string, StoredCampusRating>;
}

function readHistory(): UserRatingHistory {
  try {
    const raw = localStorage.getItem(RATING_HISTORY_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as UserRatingHistory;
  } catch {
    return {};
  }
}

function extractStarRating(entry: StoredCampusRating | undefined): number | null {
  const num = typeof entry === 'number' ? entry : entry?.rating;
  return typeof num === 'number' && num >= 1 && num <= 5 ? num : null;
}

export function getUserCampusRating(institutionId: string): number | null {
  const history = readHistory();
  return extractStarRating(history.ratings?.[institutionId]);
}

export function validateRatingSubmission(
  institutionId: string,
  authorName: string,
  comment: string,
  allowOverwrite = false
): { ok: true } | { ok: false; reason: RatingRejectionReason } {
  const history = readHistory();
  if (!allowOverwrite && history.ratings?.[institutionId]) {
    return { ok: false, reason: 'already-rated' };
  }
  if (history.lastPostAt && Date.now() - history.lastPostAt < GLOBAL_COOLDOWN_MS) {
    return { ok: false, reason: 'cooldown-global' };
  }

  const cleanName = authorName.trim();
  const cleanComment = comment.trim();
  const combined = `${cleanName} ${cleanComment}`;

  if (cleanName.length > 40 || cleanComment.length > 400) {
    return { ok: false, reason: 'too-long' };
  }
  if (combined.trim().length > 0) {
    if (LINK_OR_HANDLE_PATTERN.test(combined)) {
      return { ok: false, reason: 'links-blocked' };
    }
    if (
      (cleanName && REPEATED_CHARS_PATTERN.test(cleanName)) ||
      (cleanComment && REPEATED_CHARS_PATTERN.test(cleanComment))
    ) {
      return { ok: false, reason: 'spam-pattern' };
    }
    if (BLOCKED_TERMS_PATTERN.test(combined)) {
      return { ok: false, reason: 'profanity' };
    }
  }

  return { ok: true };
}

export function recordRatingSubmission(
  institutionId: string,
  rating: number,
  reviewId?: string
): void {
  try {
    const history = readHistory();
    localStorage.setItem(
      RATING_HISTORY_KEY,
      JSON.stringify({
        lastPostAt: Date.now(),
        ratings: {
          ...(history.ratings ?? {}),
          [institutionId]: reviewId ? { rating, reviewId } : rating,
        },
      })
    );
  } catch {
    // ignore storage errors
  }
}

/**
 * Clears any locally locked campus rating whose Firestore document was deleted
 * by an admin, on fresh server sync so the form never stays stuck.
 */
export function pruneDeletedCampusRatings(
  activeInstitutionIds: Set<string>,
  activeReviewIds: Set<string>
): void {
  try {
    const history = readHistory();
    if (!history.ratings) return;
    let changed = false;
    const nextRatings: Record<string, StoredCampusRating> = {};
    for (const [id, entry] of Object.entries(history.ratings)) {
      const reviewId = typeof entry === 'object' && entry !== null ? entry.reviewId : undefined;
      const stillExists = reviewId
        ? activeReviewIds.has(reviewId)
        : activeInstitutionIds.has(id);
      if (stillExists) {
        nextRatings[id] = entry;
      } else {
        changed = true;
      }
    }
    if (changed) {
      localStorage.setItem(
        RATING_HISTORY_KEY,
        JSON.stringify({ ...history, ratings: nextRatings })
      );
    }
  } catch {
    // ignore storage errors
  }
}

export function clearCampusRatingHistory(institutionId: string): void {
  try {
    const history = readHistory();
    if (!history.ratings || !(institutionId in history.ratings)) return;
    const nextRatings = { ...history.ratings };
    delete nextRatings[institutionId];
    localStorage.setItem(
      RATING_HISTORY_KEY,
      JSON.stringify({ ...history, ratings: nextRatings })
    );
  } catch {
    // ignore storage errors
  }
}

export function isCleanReviewText(authorName?: string, comment?: string): boolean {
  const combined = `${authorName ?? ''} ${comment ?? ''}`.trim();
  if (!combined) return true;
  if (LINK_OR_HANDLE_PATTERN.test(combined)) return false;
  if (comment && REPEATED_CHARS_PATTERN.test(comment)) return false;
  if (BLOCKED_TERMS_PATTERN.test(combined)) return false;
  return true;
}
