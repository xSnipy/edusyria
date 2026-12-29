export type Language = 'en' | 'ar';

export type FundingType = 'public' | 'private' | 'virtual';

export type FundingTab = 'all' | 'public' | 'private';

export type FeeTier = 'free' | 'low' | 'medium' | 'high';

export type GovernorateId =
  | 'damascus'
  | 'rural-damascus'
  | 'aleppo'
  | 'homs'
  | 'latakia'
  | 'tartus'
  | 'hama'
  | 'daraa'
  | 'sweida'
  | 'deir-ez-zor'
  | 'idlib'
  | 'hasakah';

export interface LocalizedText {
  en: string;
  ar: string;
}

export interface MajorOrTrack {
  name: LocalizedText;
  degreeOrStage: LocalizedText;
  durationYears?: number;
  note?: LocalizedText;
}

export interface FeeBreakdown {
  tier: FeeTier;
  summary: LocalizedText;
  annualRangeSyp?: string;
  annualRangeUsd?: string;
  notes: LocalizedText;
}

export interface ContactInfo {
  phones: string[];
  email?: string;
  website?: string;
  address: LocalizedText;
  officeHours?: LocalizedText;
}

export interface Institution {
  id: string;
  slug: string;
  category: 'university';
  fundingType: FundingType;
  /** Groups multi-campus universities like Damascus University or ASPU */
  parentGroupId?: string;
  campusLabel?: LocalizedText;
  name: LocalizedText;
  shortName?: string;
  governorate: GovernorateId;
  city: LocalizedText;
  coordinates: {
    lat: number;
    lng: number;
  };
  /** Clean place query for Google Maps POI routing (avoids raw lat/lng street-name snapping) */
  googleMapsQuery?: LocalizedText;
  rating: number;
  reviewCount: number;
  foundedYear: number;
  briefing: LocalizedText;
  highlights: LocalizedText[];
  majorsOrTracks: MajorOrTrack[];
  fees: FeeBreakdown;
  languages: ('ar' | 'en' | 'fr')[];
  admissionNote: LocalizedText;
  facilities: LocalizedText[];
  contact: ContactInfo;
  dataStatus: 'official-info' | 'estimated-directory';
}

export type SortOption = 'rating' | 'name' | 'founded' | 'fees';

export interface InstitutionFilter {
  fundingTab: FundingTab;
  search: string;
  governorate: GovernorateId | 'all';
  feeTier: FeeTier | 'all';
  minRating: number;
  sortBy: SortOption;
  favoritesOnly: boolean;
}
