import { SYRIA_INSTITUTIONS } from '../data/syriaInstitutions';
import { GOVERNORATES } from '../i18n/translations';
import type {
  FeeTier,
  FundingTab,
  Institution,
  InstitutionFilter,
  Language,
} from '../types/institution';
import type { ReviewStats } from '../types/review';

const FEE_RANK: Record<FeeTier, number> = {
  free: 0,
  low: 1,
  medium: 2,
  high: 3,
};

// Precomputed search index for instant, zero-lag client filtering (mobile-ready pattern)
const SEARCH_INDEX = new Map<string, string>();
for (const inst of SYRIA_INSTITUTIONS) {
  const gov = GOVERNORATES[inst.governorate];
  const tokens = [
    inst.name.en,
    inst.name.ar,
    inst.shortName ?? '',
    inst.campusLabel?.en ?? '',
    inst.campusLabel?.ar ?? '',
    inst.city.en,
    inst.city.ar,
    gov.en,
    gov.ar,
    inst.briefing.en,
    inst.briefing.ar,
    ...inst.majorsOrTracks.flatMap((m) => [m.name.en, m.name.ar]),
  ]
    .join(' ')
    .toLowerCase();
  SEARCH_INDEX.set(inst.id, tokens);
}

export function getFundingTabCounts(): Record<FundingTab, number> {
  let publicCount = 0;
  let privateCount = 0;
  for (const item of SYRIA_INSTITUTIONS) {
    if (item.fundingType === 'private') privateCount++;
    else publicCount++;
  }
  return {
    all: SYRIA_INSTITUTIONS.length,
    public: publicCount,
    private: privateCount,
  };
}

export function applyLiveReviewStats(
  institutions: Institution[],
  statsMap: Map<string, ReviewStats>
): Institution[] {
  if (statsMap.size === 0) return institutions;
  return institutions.map((inst) => {
    const live = statsMap.get(inst.id);
    if (!live) return inst;
    return {
      ...inst,
      rating: live.rating,
      reviewCount: live.reviewCount,
    };
  });
}

export function getInstitutionById(
  id: string | null,
  statsMap?: Map<string, ReviewStats>
): Institution | null {
  if (!id) return null;
  const found = SYRIA_INSTITUTIONS.find((item) => item.id === id) ?? null;
  if (!found) return null;
  const live = statsMap?.get(found.id);
  return live
    ? { ...found, rating: live.rating, reviewCount: live.reviewCount }
    : found;
}

export function getSiblingCampuses(institution: Institution): Institution[] {
  if (!institution.parentGroupId) return [];
  return SYRIA_INSTITUTIONS.filter(
    (item) =>
      item.parentGroupId === institution.parentGroupId &&
      item.id !== institution.id
  );
}

export function filterInstitutions(
  filter: InstitutionFilter,
  favoriteIds: Set<string>,
  language: Language,
  statsMap?: Map<string, ReviewStats>
): Institution[] {
  const query = filter.search.trim().toLowerCase();

  const source = statsMap
    ? applyLiveReviewStats(SYRIA_INSTITUTIONS, statsMap)
    : SYRIA_INSTITUTIONS;

  const filtered = source.filter((inst) => {
    if (filter.fundingTab === 'public' && inst.fundingType === 'private') return false;
    if (filter.fundingTab === 'private' && inst.fundingType !== 'private') return false;
    if (filter.governorate !== 'all' && inst.governorate !== filter.governorate) return false;
    if (filter.feeTier !== 'all' && inst.fees.tier !== filter.feeTier) return false;
    if (filter.minRating > 0 && (inst.reviewCount === 0 || inst.rating < filter.minRating)) return false;
    if (filter.favoritesOnly && !favoriteIds.has(inst.id)) return false;

    if (query.length > 0) {
      const hay = SEARCH_INDEX.get(inst.id) ?? '';
      const parts = query.split(/\s+/);
      for (const part of parts) {
        if (!hay.includes(part)) return false;
      }
    }
    return true;
  });

  return filtered.sort((a, b) => {
    switch (filter.sortBy) {
      case 'rating':
        if (b.reviewCount !== a.reviewCount && (a.reviewCount === 0 || b.reviewCount === 0)) {
          return b.reviewCount - a.reviewCount;
        }
        if (b.rating !== a.rating) return b.rating - a.rating;
        if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount;
        return a.name[language].localeCompare(b.name[language], language);
      case 'name':
        return a.name[language].localeCompare(b.name[language], language);
      case 'founded':
        return a.foundedYear - b.foundedYear;
      case 'fees':
        return FEE_RANK[a.fees.tier] - FEE_RANK[b.fees.tier] || b.rating - a.rating;
      default:
        return 0;
    }
  });
}

export function getAvailableGovernorates() {
  const set = new Set<Institution['governorate']>();
  for (const inst of SYRIA_INSTITUTIONS) {
    set.add(inst.governorate);
  }
  return Array.from(set);
}

/**
 * Builds a Google Maps Directions URL using a clean place query (so Google Maps
 * displays the university/faculty name instead of snapping coordinates to an
 * unrelated nearby street label).
 */
export function getGoogleMapsDirectionsUrl(
  inst: Institution,
  language: Language
): string {
  const cleanName = inst.name[language].replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  const query =
    inst.googleMapsQuery?.[language] ??
    `${cleanName}, ${GOVERNORATES[inst.governorate][language]}, ${
      language === 'ar' ? 'سوريا' : 'Syria'
    }`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;
}

export function getGoogleMapsCoordinatesUrl(inst: Institution): string {
  return `https://www.google.com/maps/search/?api=1&query=${inst.coordinates.lat},${inst.coordinates.lng}`;
}
