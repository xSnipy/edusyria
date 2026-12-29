import { SYRIA_INSTITUTIONS } from '../data/syriaInstitutions';
import type { Institution } from '../types/institution';
import type { EditableSuggestionField, EditSuggestion } from '../types/review';
import { getFreshIdToken, type AuthUser } from './authService';
import {
  FIREBASE_API_KEY,
  FIRESTORE_BASE,
  isDatabaseConfigured,
} from './firebaseConfig';
import { isCleanReviewText } from './reviewModeration';

// Single-document catalog in Firestore (1 read per user session instead of 36+ reads!)
const CATALOG_DOC_URL = `${FIRESTORE_BASE}/catalog/universities`;
const CATALOG_CACHE_KEY = 'edusyria:catalog_cache_v1';
const CATALOG_TTL_MS = 15 * 60 * 1000;

interface FirestoreValue {
  stringValue?: string;
  integerValue?: string;
  timestampValue?: string;
}

interface FirestoreDoc {
  name: string;
  fields?: Record<string, FirestoreValue>;
}

interface CachedCatalogPayload {
  fetchedAt: number;
  fromFirestore: boolean;
  items: Institution[];
}

export interface CatalogLoadResult {
  items: Institution[];
  source: 'firestore' | 'seed';
}

let memoryCatalog: CachedCatalogPayload | null = null;

function readSessionCatalog(): CachedCatalogPayload | null {
  if (memoryCatalog && Date.now() - memoryCatalog.fetchedAt < CATALOG_TTL_MS) {
    return memoryCatalog;
  }
  return null;
}

function readOfflineCatalogFallback(): CachedCatalogPayload | null {
  if (memoryCatalog) return memoryCatalog;
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedCatalogPayload;
    if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeCatalogCache(items: Institution[], fromFirestore: boolean): void {
  const payload: CachedCatalogPayload = {
    fetchedAt: Date.now(),
    fromFirestore,
    items,
  };
  memoryCatalog = payload;
  try {
    localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function getInitialCatalogSync(): CatalogLoadResult {
  const cached = readSessionCatalog() ?? readOfflineCatalogFallback();
  if (cached) {
    return {
      items: cached.items,
      source: cached.fromFirestore ? 'firestore' : 'seed',
    };
  }
  return {
    items: SYRIA_INSTITUTIONS,
    source: 'seed',
  };
}

/**
 * Fetches the entire Syrian universities catalog in ONE single Firestore read.
 * Full page reloads always re-sync with Firestore while keeping in-tab navigation cached.
 */
export async function fetchCatalogFromFirestore(
  forceRefresh = false
): Promise<CatalogLoadResult> {
  if (!isDatabaseConfigured()) {
    return { items: SYRIA_INSTITUTIONS, source: 'seed' };
  }

  if (!forceRefresh) {
    const cached = readSessionCatalog();
    if (cached && cached.fromFirestore) {
      return { items: cached.items, source: 'firestore' };
    }
  }

  try {
    const url = `${CATALOG_DOC_URL}?key=${encodeURIComponent(FIREBASE_API_KEY)}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (res.status === 404) {
      // Not seeded into Firestore yet — keep seed fallback until Admin seeds it
      return { items: SYRIA_INSTITUTIONS, source: 'seed' };
    }
    if (!res.ok) {
      throw new Error(`Catalog fetch failed (${res.status})`);
    }
    const doc = (await res.json()) as FirestoreDoc;
    const rawJson = doc.fields?.itemsJson?.stringValue;
    if (!rawJson) {
      return { items: SYRIA_INSTITUTIONS, source: 'seed' };
    }
    const parsed = JSON.parse(rawJson) as Institution[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return { items: SYRIA_INSTITUTIONS, source: 'seed' };
    }
    writeCatalogCache(parsed, true);
    return { items: parsed, source: 'firestore' };
  } catch {
    const cached = readOfflineCatalogFallback();
    if (cached) {
      return {
        items: cached.items,
        source: cached.fromFirestore ? 'firestore' : 'seed',
      };
    }
    return { items: SYRIA_INSTITUTIONS, source: 'seed' };
  }
}

/**
 * Admin-only: saves the entire updated catalog into `catalog/universities` (1 document write).
 */
export async function saveCatalogToFirestore(
  items: Institution[],
  adminEmail: string
): Promise<void> {
  if (!isDatabaseConfigured()) {
    throw new Error('Database not configured');
  }
  const idToken = await getFreshIdToken();
  const res = await fetch(
    `${CATALOG_DOC_URL}?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        fields: {
          itemsJson: { stringValue: JSON.stringify(items) },
          count: { integerValue: String(items.length) },
          updatedAt: { timestampValue: new Date().toISOString() },
          updatedBy: { stringValue: adminEmail },
        },
      }),
    }
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      res.status === 403
        ? 'Permission denied — verify your Admin email in Firestore Rules.'
        : `Failed to save catalog (${res.status}) ${errText}`
    );
  }
  writeCatalogCache(items, true);
}

/**
 * Signed-in Gmail user: submits a fix suggestion (`edit_suggestions` collection) for Admin review.
 */
export async function submitEditSuggestion(
  input: {
    institutionId: string;
    institutionName: string;
    field: EditableSuggestionField;
    suggestedValue: string;
    note?: string;
  },
  user: AuthUser
): Promise<void> {
  if (!isDatabaseConfigured()) {
    throw new Error('Database not configured');
  }
  const cleanValue = input.suggestedValue.trim();
  const cleanNote = input.note?.trim() ?? '';
  if (cleanValue.length < 3 || cleanValue.length > 600) {
    throw new Error('Suggestion must be between 3 and 600 characters.');
  }
  if (cleanNote.length > 300) {
    throw new Error('Note must be 300 characters or fewer.');
  }
  if (!isCleanReviewText(user.displayName, `${cleanValue} ${cleanNote}`)) {
    throw new Error('Links or inappropriate words are not allowed.');
  }

  const idToken = await getFreshIdToken();
  const fields: Record<string, FirestoreValue> = {
    institutionId: { stringValue: input.institutionId },
    institutionName: { stringValue: input.institutionName.slice(0, 120) },
    field: { stringValue: input.field },
    suggestedValue: { stringValue: cleanValue },
    authorUid: { stringValue: user.uid },
    authorName: { stringValue: user.displayName.slice(0, 60) },
    authorEmail: { stringValue: user.email.slice(0, 100) },
    createdAt: { timestampValue: new Date().toISOString() },
  };
  if (cleanNote) {
    fields.note = { stringValue: cleanNote };
  }

  const res = await fetch(
    `${FIRESTORE_BASE}/edit_suggestions?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ fields }),
    }
  );
  if (!res.ok) {
    throw new Error(`Could not submit suggestion (${res.status})`);
  }
}

export async function fetchEditSuggestions(): Promise<EditSuggestion[]> {
  if (!isDatabaseConfigured()) return [];
  const idToken = await getFreshIdToken();
  const res = await fetch(
    `${FIRESTORE_BASE}/edit_suggestions?pageSize=100&key=${encodeURIComponent(FIREBASE_API_KEY)}`,
    {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${idToken}` },
    }
  );
  if (!res.ok) {
    throw new Error(`Failed to load suggestions (${res.status})`);
  }
  const data = (await res.json()) as { documents?: FirestoreDoc[] };
  const list: EditSuggestion[] = [];
  for (const doc of data.documents ?? []) {
    const f = doc.fields;
    const institutionId = f?.institutionId?.stringValue;
    const suggestedValue = f?.suggestedValue?.stringValue;
    const authorUid = f?.authorUid?.stringValue;
    if (!institutionId || !suggestedValue || !authorUid) continue;
    list.push({
      id: doc.name.split('/').pop() ?? '',
      institutionId,
      institutionName: f?.institutionName?.stringValue ?? institutionId,
      field: (f?.field?.stringValue as EditableSuggestionField) ?? 'other',
      suggestedValue,
      note: f?.note?.stringValue,
      authorUid,
      authorName: f?.authorName?.stringValue ?? 'Student',
      authorEmail: f?.authorEmail?.stringValue,
      createdAt: f?.createdAt?.timestampValue ?? new Date().toISOString(),
    });
  }
  return list.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function deleteEditSuggestion(suggestionId: string): Promise<void> {
  const idToken = await getFreshIdToken();
  const res = await fetch(
    `${FIRESTORE_BASE}/edit_suggestions/${encodeURIComponent(suggestionId)}?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${idToken}` },
    }
  );
  if (!res.ok && res.status !== 404) {
    throw new Error(`Failed to remove suggestion (${res.status})`);
  }
}
