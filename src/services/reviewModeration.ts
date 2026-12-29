const RATING_HISTORY_KEY = 'edusyria:user_ratings_v1';
const GLOBAL_COOLDOWN_MS = 30 * 1000; // 30 seconds between rating different campuses

export type RatingRejectionReason = 'cooldown-global' | 'already-rated';

interface UserRatingHistory {
  lastPostAt?: number;
  /** Map of institutionId -> star rating (1..5) submitted by this browser */
  ratings?: Record<string, number>;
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

export function getUserCampusRating(institutionId: string): number | null {
  const history = readHistory();
  const val = history.ratings?.[institutionId];
  return typeof val === 'number' && val >= 1 && val <= 5 ? val : null;
}

export function canSubmitRating(
  institutionId: string
): { ok: true } | { ok: false; reason: RatingRejectionReason } {
  const history = readHistory();
  if (history.ratings?.[institutionId]) {
    return { ok: false, reason: 'already-rated' };
  }
  if (history.lastPostAt && Date.now() - history.lastPostAt < GLOBAL_COOLDOWN_MS) {
    return { ok: false, reason: 'cooldown-global' };
  }
  return { ok: true };
}

export function recordRatingSubmission(institutionId: string, rating: number): void {
  try {
    const history = readHistory();
    localStorage.setItem(
      RATING_HISTORY_KEY,
      JSON.stringify({
        lastPostAt: Date.now(),
        ratings: { ...(history.ratings ?? {}), [institutionId]: rating },
      })
    );
  } catch {
    // ignore storage errors
  }
}
