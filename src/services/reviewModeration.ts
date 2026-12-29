const COOLDOWN_KEY = 'edusyria:review_cooldown_v1';
const GLOBAL_COOLDOWN_MS = 60 * 1000; // 1 minute between posts per browser
const CAMPUS_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 1 review per campus per 24h per browser

const LINK_OR_HANDLE_PATTERN =
  /(https?:\/\/|www\.|t\.me\/|wa\.me\/|\b[a-z0-9-]+\.(com|net|org|sy|io|xyz|tk)\b)/i;

const REPEATED_CHARS_PATTERN = /(.)\1{6,}/;

// Keep list strictly to clear abuse/slurs/spam terms to avoid false positives on normal student reviews
const BLOCKED_TERMS_PATTERN =
  /\b(fuck|shit|bitch|asshole|bastard|whore|slut|retard|scam|crypto|casino|porn|sex)\b|(كسم|شرموط|منيك|قحبة|عرص|ابن الكلب|حيوان|تافهين|احتيال|نصب)/i;

export type ModerationRejectionReason =
  | 'too-short'
  | 'too-long'
  | 'links-blocked'
  | 'spam-pattern'
  | 'profanity'
  | 'cooldown-global'
  | 'cooldown-campus';

export interface ModerationResult {
  ok: boolean;
  reason?: ModerationRejectionReason;
}

interface CooldownRecord {
  lastPostAt?: number;
  byCampus?: Record<string, number>;
}

function readCooldown(): CooldownRecord {
  try {
    const raw = localStorage.getItem(COOLDOWN_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as CooldownRecord;
  } catch {
    return {};
  }
}

export function recordReviewSubmission(institutionId: string): void {
  try {
    const now = Date.now();
    const record = readCooldown();
    const byCampus = { ...(record.byCampus ?? {}), [institutionId]: now };
    // Prune expired campus entries (> 24h)
    for (const [id, ts] of Object.entries(byCampus)) {
      if (now - ts > CAMPUS_COOLDOWN_MS) delete byCampus[id];
    }
    localStorage.setItem(
      COOLDOWN_KEY,
      JSON.stringify({ lastPostAt: now, byCampus })
    );
  } catch {
    // ignore storage errors
  }
}

export function validateReviewSubmission(
  institutionId: string,
  authorName: string,
  majorName: string,
  comment: string
): ModerationResult {
  const name = authorName.trim();
  const body = comment.trim();
  const combined = `${name} ${majorName.trim()} ${body}`;

  if (name.length < 2 || body.length < 5) {
    return { ok: false, reason: 'too-short' };
  }
  if (name.length > 60 || majorName.trim().length > 80 || body.length > 800) {
    return { ok: false, reason: 'too-long' };
  }
  if (LINK_OR_HANDLE_PATTERN.test(combined)) {
    return { ok: false, reason: 'links-blocked' };
  }
  if (REPEATED_CHARS_PATTERN.test(name) || REPEATED_CHARS_PATTERN.test(body)) {
    return { ok: false, reason: 'spam-pattern' };
  }
  if (BLOCKED_TERMS_PATTERN.test(combined)) {
    return { ok: false, reason: 'profanity' };
  }

  const now = Date.now();
  const cooldown = readCooldown();
  if (cooldown.lastPostAt && now - cooldown.lastPostAt < GLOBAL_COOLDOWN_MS) {
    return { ok: false, reason: 'cooldown-global' };
  }
  const lastCampusAt = cooldown.byCampus?.[institutionId];
  if (lastCampusAt && now - lastCampusAt < CAMPUS_COOLDOWN_MS) {
    return { ok: false, reason: 'cooldown-campus' };
  }

  return { ok: true };
}

/**
 * Also filters out any spam/troll reviews already stored before stricter rules were applied.
 */
export function isCleanReviewText(authorName: string, comment: string): boolean {
  const combined = `${authorName} ${comment}`;
  if (LINK_OR_HANDLE_PATTERN.test(combined)) return false;
  if (REPEATED_CHARS_PATTERN.test(comment)) return false;
  if (BLOCKED_TERMS_PATTERN.test(combined)) return false;
  return true;
}
