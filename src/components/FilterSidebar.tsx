import {
  Building2,
  GitCompareArrows,
  GraduationCap,
  Heart,
  Landmark,
  Layers,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  FEE_TIER_LABELS,
  FUNDING_LABELS,
  GOVERNORATES,
  UI_TEXT,
} from '../i18n/translations';
import { getAvailableGovernorates } from '../services/institutionService';
import type {
  FeeTier,
  FundingTab,
  FundingType,
  GovernorateId,
  Institution,
  InstitutionFilter,
  Language,
  SortOption,
} from '../types/institution';

interface FilterSidebarProps {
  language: Language;
  filter: InstitutionFilter;
  onChangeFilter: (patch: Partial<InstitutionFilter>) => void;
  onResetFilters: () => void;
  allInstitutions: Institution[];
  institutions: Institution[];
  fundingTabCounts: Record<FundingTab, number>;
  selectedId: string | null;
  onSelectInstitution: (inst: Institution) => void;
  favoriteIds: Set<string>;
  onToggleFavorite: (id: string) => void;
  compareIds: string[];
  onToggleCompare: (id: string) => void;
}

const FUNDING_BADGE_STYLES: Record<FundingType, string> = {
  public:
    'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
  private:
    'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/70',
  virtual:
    'bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
};

const FEE_BADGE_STYLES: Record<FeeTier, string> = {
  free: 'text-emerald-700 bg-emerald-50/70 dark:text-emerald-300 dark:bg-emerald-950/50',
  low: 'text-teal-700 bg-teal-50/70 dark:text-teal-300 dark:bg-teal-950/50',
  medium: 'text-slate-700 bg-slate-100 dark:text-slate-300 dark:bg-slate-800',
  high: 'text-amber-800 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/50',
};

export function FilterSidebar({
  language,
  filter,
  onChangeFilter,
  onResetFilters,
  allInstitutions,
  institutions,
  fundingTabCounts,
  selectedId,
  onSelectInstitution,
  favoriteIds,
  onToggleFavorite,
  compareIds,
  onToggleCompare,
}: FilterSidebarProps) {
  const t = UI_TEXT[language];
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const availableGovernorates = getAvailableGovernorates(allInstitutions);

  const hasActiveFilters =
    filter.search.trim() !== '' ||
    filter.fundingTab !== 'all' ||
    filter.governorate !== 'all' ||
    filter.feeTier !== 'all' ||
    filter.minRating > 0 ||
    filter.favoritesOnly;

  return (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900">
      {/* Top Controls Area */}
      <div className="shrink-0 space-y-3 border-b border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900 sm:p-4">
        {/* 1. All / Public / Private Segmented Toggle */}
        <div
          className="grid grid-cols-3 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
          role="tablist"
          aria-label="University type"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filter.fundingTab === 'all'}
            onClick={() => onChangeFilter({ fundingTab: 'all' })}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-semibold transition lg:py-2 ${
              filter.fundingTab === 'all'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Layers className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
            <span>{t.tabAll}</span>
            <span className="rounded-full bg-slate-200/80 px-1.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200 lg:text-[10px]">
              {fundingTabCounts.all}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={filter.fundingTab === 'public'}
            onClick={() => onChangeFilter({ fundingTab: 'public' })}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-semibold transition lg:py-2 ${
              filter.fundingTab === 'public'
                ? 'bg-white text-teal-700 shadow-xs dark:bg-slate-950 dark:text-teal-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Landmark className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
            <span>{t.tabPublic}</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-xs font-semibold lg:text-[10px] ${
                filter.fundingTab === 'public'
                  ? 'bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300'
                  : 'bg-slate-200/80 text-slate-600 dark:bg-slate-700 dark:text-slate-200'
              }`}
            >
              {fundingTabCounts.public}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={filter.fundingTab === 'private'}
            onClick={() => onChangeFilter({ fundingTab: 'private' })}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-semibold transition lg:py-2 ${
              filter.fundingTab === 'private'
                ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-950 dark:text-sky-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <GraduationCap className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
            <span>{t.tabPrivate}</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-xs font-semibold lg:text-[10px] ${
                filter.fundingTab === 'private'
                  ? 'bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                  : 'bg-slate-200/80 text-slate-600 dark:bg-slate-700 dark:text-slate-200'
              }`}
            >
              {fundingTabCounts.private}
            </span>
          </button>
        </div>

        {/* 2. Search Input (text-base on mobile prevents browser auto-zoom & stays readable) */}
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            value={filter.search}
            onChange={(e) => onChangeFilter({ search: e.target.value })}
            placeholder={t.searchPlaceholderUni}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pe-9 ps-9 text-base text-slate-900 placeholder:text-slate-400 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/15 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500 dark:focus:bg-slate-800 lg:text-sm"
          />
          {filter.search && (
            <button
              type="button"
              onClick={() => onChangeFilter({ search: '' })}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              aria-label="Clear search"
            >
              <X className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
            </button>
          )}
        </div>

        {/* 3. Primary Filters Row */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filter.governorate}
            onChange={(e) =>
              onChangeFilter({
                governorate: e.target.value as GovernorateId | 'all',
              })
            }
            className="min-w-[135px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-medium text-slate-700 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 lg:py-1.5 lg:text-xs"
          >
            <option value="all">{t.allGovernorates}</option>
            {availableGovernorates.map((govId) => (
              <option key={govId} value={govId}>
                {GOVERNORATES[govId][language]}
              </option>
            ))}
          </select>

          <select
            value={filter.feeTier}
            onChange={(e) =>
              onChangeFilter({ feeTier: e.target.value as FeeTier | 'all' })
            }
            className="min-w-[120px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-medium text-slate-700 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 lg:py-1.5 lg:text-xs"
          >
            <option value="all">{t.allFees}</option>
            <option value="free">{FEE_TIER_LABELS.free[language]}</option>
            <option value="low">{FEE_TIER_LABELS.low[language]}</option>
            <option value="medium">{FEE_TIER_LABELS.medium[language]}</option>
            <option value="high">{FEE_TIER_LABELS.high[language]}</option>
          </select>

          <button
            type="button"
            onClick={() => setShowMoreFilters((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition lg:px-2.5 lg:py-1.5 lg:text-xs ${
              showMoreFilters || filter.minRating > 0
                ? 'border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
            <span>{showMoreFilters ? t.hideFilters : t.filters}</span>
          </button>
        </div>

        {/* 4. Collapsible Secondary Filters */}
        {showMoreFilters && (
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-100 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/60">
            <select
              value={filter.minRating}
              onChange={(e) =>
                onChangeFilter({ minRating: Number(e.target.value) })
              }
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-700 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 lg:px-2 lg:py-1.5 lg:text-xs"
            >
              <option value={0}>{t.allRatings}</option>
              <option value={4.5}>4.5+ ★</option>
              <option value={4.0}>4.0+ ★</option>
            </select>

            <select
              value={filter.sortBy}
              onChange={(e) =>
                onChangeFilter({ sortBy: e.target.value as SortOption })
              }
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-700 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 lg:px-2 lg:py-1.5 lg:text-xs"
            >
              <option value="rating">{t.sortRating}</option>
              <option value="name">{t.sortName}</option>
              <option value="fees">{t.sortFees}</option>
              <option value="founded">{t.sortFounded}</option>
            </select>
          </div>
        )}

        {/* Result Count & Reset */}
        <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400 lg:text-xs">
          <span>
            <strong className="font-semibold text-slate-800 dark:text-slate-100">
              {institutions.length}
            </strong>{' '}
            {t.resultsCount}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 font-medium text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300"
            >
              <RotateCcw className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
              {t.resetFilters}
            </button>
          )}
        </div>
      </div>

      {/* Scrollable University Cards */}
      <div className="edu-scroll flex-1 overflow-y-auto bg-slate-50/50 p-3 pb-6 space-y-2.5 dark:bg-slate-950/60 lg:pb-3">
        {institutions.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
            <Building2 className="mb-3 h-8 w-8 text-slate-300 dark:text-slate-600" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {t.noResultsTitle}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t.noResultsBody}
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
            >
              {t.resetFilters}
            </button>
          </div>
        ) : (
          institutions.map((inst) => {
            const isSelected = inst.id === selectedId;
            const isFavorite = favoriteIds.has(inst.id);
            const isCompared = compareIds.includes(inst.id);
            const isPrivate = inst.fundingType === 'private';

            return (
              <article
                key={inst.id}
                onClick={() => onSelectInstitution(inst)}
                className={`group cursor-pointer rounded-2xl border bg-white p-3.5 transition dark:bg-slate-900 ${
                  isSelected
                    ? isPrivate
                      ? 'border-sky-600 ring-2 ring-sky-600/15 shadow-sm dark:border-sky-500'
                      : 'border-teal-600 ring-2 ring-teal-600/15 shadow-sm dark:border-teal-500'
                    : 'border-slate-200/90 hover:border-slate-300 hover:shadow-xs dark:border-slate-800 dark:hover:border-slate-700'
                }`}
              >
                {/* Header Row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold lg:px-1.5 lg:text-[10px] ${
                          FUNDING_BADGE_STYLES[inst.fundingType]
                        }`}
                      >
                        {FUNDING_LABELS[inst.fundingType][language]}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium lg:px-1.5 lg:text-[10px] ${
                          FEE_BADGE_STYLES[inst.fees.tier]
                        }`}
                      >
                        {FEE_TIER_LABELS[inst.fees.tier][language]}
                      </span>
                      {inst.campusLabel && (
                        <span className="inline-flex items-center rounded-md bg-teal-50/80 px-2 py-0.5 text-xs font-semibold text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 lg:px-1.5 lg:text-[10px]">
                          {inst.campusLabel[language]}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold leading-snug text-slate-900 transition-colors group-hover:text-teal-700 dark:text-slate-100 dark:group-hover:text-teal-400 lg:text-[15px]">
                      {inst.name[language]}
                    </h3>
                  </div>

                  {/* Rating pill */}
                  {inst.reviewCount > 0 ? (
                    <div className="flex shrink-0 items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-sm font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 lg:px-2 lg:text-xs">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400 lg:h-3.5 lg:w-3.5" />
                      <span>{inst.rating.toFixed(1)}</span>
                    </div>
                  ) : (
                    <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400 lg:text-[10px]">
                      {t.noReviewsYet}
                    </span>
                  )}
                </div>

                {/* Location */}
                <div className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400 lg:text-xs">
                  <MapPin className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500 lg:h-3.5 lg:w-3.5" />
                  <span className="truncate">
                    {inst.city[language]} • {GOVERNORATES[inst.governorate][language]}
                  </span>
                </div>

                {/* Brief */}
                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300 lg:text-xs">
                  {inst.briefing[language]}
                </p>

                {/* Top Majors Preview */}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {inst.majorsOrTracks.slice(0, 3).map((m, idx) => (
                    <span
                      key={idx}
                      className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300 lg:py-0.5 lg:text-[11px]"
                    >
                      {m.name[language]}
                    </span>
                  ))}
                  {inst.majorsOrTracks.length > 3 && (
                    <span className="rounded-md bg-slate-50 px-2 py-1 text-xs font-medium text-slate-500 dark:bg-slate-800/60 dark:text-slate-400 lg:py-0.5 lg:text-[11px]">
                      +{inst.majorsOrTracks.length - 3}
                    </span>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 lg:text-[11px]">
                    {t.founded} {inst.foundedYear}
                    {inst.reviewCount > 0
                      ? ` • ${inst.reviewCount.toLocaleString()} ${t.reviews}`
                      : ''}
                  </span>

                  <div
                    className="flex items-center gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleCompare(inst.id)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition lg:px-2 lg:py-1 lg:text-[11px] ${
                        isCompared
                          ? 'border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                      title={isCompared ? t.inCompare : t.addToCompare}
                    >
                      <GitCompareArrows className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                      <span>{isCompared ? t.inCompare : t.addToCompare}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(inst.id)}
                      className={`rounded-lg border p-2 transition lg:p-1.5 ${
                        isFavorite
                          ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-400'
                          : 'border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-rose-500 dark:border-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-rose-400'
                      }`}
                      aria-label={t.save}
                    >
                      <Heart
                        className={`h-4 w-4 lg:h-3.5 lg:w-3.5 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`}
                      />
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
