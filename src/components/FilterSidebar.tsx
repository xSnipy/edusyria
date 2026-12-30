import {
  Building2,
  GitCompareArrows,
  Heart,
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
    <div className="flex h-full flex-col bg-white dark:bg-zinc-950">
      {/* Top Controls */}
      <div className="shrink-0 space-y-2.5 border-b border-zinc-200/80 px-4 pb-3 pt-2.5 dark:border-zinc-800">
        {/* Clean underline tabs — zero pill-inside-pill bloat */}
        <div
          className="flex items-center gap-5 border-b border-zinc-200/70 dark:border-zinc-800"
          role="tablist"
          aria-label="University type"
        >
          {(
            [
              ['all', t.tabAll, fundingTabCounts.all],
              ['public', t.tabPublic, fundingTabCounts.public],
              ['private', t.tabPrivate, fundingTabCounts.private],
            ] as const
          ).map(([tabKey, label, count]) => {
            const active = filter.fundingTab === tabKey;
            return (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeFilter({ fundingTab: tabKey })}
                className={`relative flex items-center gap-1.5 pb-2.5 pt-1 text-sm font-semibold transition ${
                  active
                    ? 'text-zinc-950 dark:text-white'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <span>{label}</span>
                <span
                  className={`tabular-nums text-xs ${
                    active
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-zinc-400 dark:text-zinc-500'
                  }`}
                >
                  {count}
                </span>
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-zinc-950 dark:bg-teal-500" />
                )}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={filter.search}
            onChange={(e) => onChangeFilter({ search: e.target.value })}
            placeholder={t.searchPlaceholderUni}
            className="w-full rounded-lg border border-zinc-200/80 bg-zinc-100/70 py-2 pe-9 ps-9 text-base text-zinc-950 placeholder:text-zinc-400 transition focus:border-zinc-400 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-600 lg:text-sm"
          />
          {filter.search && (
            <button
              type="button"
              onClick={() => onChangeFilter({ search: '' })}
              className="absolute end-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              aria-label="Clear search"
            >
              <X className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
            </button>
          )}
        </div>

        {/* Compact Filters Row */}
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={filter.governorate}
            onChange={(e) =>
              onChangeFilter({
                governorate: e.target.value as GovernorateId | 'all',
              })
            }
            className="min-w-[130px] flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm font-medium text-zinc-700 focus:border-zinc-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 lg:py-1.5 lg:text-xs"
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
            className="min-w-[120px] flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm font-medium text-zinc-700 focus:border-zinc-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 lg:py-1.5 lg:text-xs"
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
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-sm font-medium transition lg:py-1.5 lg:text-xs ${
              showMoreFilters || filter.minRating > 0
                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-teal-600 dark:bg-teal-600'
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{showMoreFilters ? t.hideFilters : t.filters}</span>
          </button>
        </div>

        {/* Collapsible Sort & Min Rating */}
        {showMoreFilters && (
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <select
              value={filter.minRating}
              onChange={(e) =>
                onChangeFilter({ minRating: Number(e.target.value) })
              }
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm text-zinc-700 focus:border-zinc-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 lg:py-1.5 lg:text-xs"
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
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm text-zinc-700 focus:border-zinc-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 lg:py-1.5 lg:text-xs"
            >
              <option value="rating">{t.sortRating}</option>
              <option value="name">{t.sortName}</option>
              <option value="fees">{t.sortFees}</option>
              <option value="founded">{t.sortFounded}</option>
            </select>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span className="tabular-nums">
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              {institutions.length}
            </strong>{' '}
            {t.resultsCount}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline dark:text-teal-400"
            >
              <RotateCcw className="h-3 w-3" />
              {t.resetFilters}
            </button>
          )}
        </div>
      </div>

      {/* Hairline-divided Directory List (no card-inside-card clutter) */}
      <div className="edu-scroll flex-1 divide-y divide-zinc-200/75 overflow-y-auto pb-6 dark:divide-zinc-800/80 lg:pb-3">
        {institutions.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <Building2 className="mb-3 h-7 w-7 text-zinc-300 dark:text-zinc-700" />
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {t.noResultsTitle}
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {t.noResultsBody}
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-teal-600 dark:hover:bg-teal-500"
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
                className={`group cursor-pointer border-s-2 px-4 py-3.5 transition-colors ${
                  isSelected
                    ? isPrivate
                      ? 'border-s-sky-600 bg-zinc-50 dark:bg-zinc-900/80'
                      : 'border-s-teal-600 bg-zinc-50 dark:bg-zinc-900/80'
                    : 'border-s-transparent hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40'
                }`}
              >
                {/* Clean single-line eyebrow + tabular rating */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        isPrivate ? 'bg-sky-600' : 'bg-teal-600'
                      }`}
                    />
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">
                      {FUNDING_LABELS[inst.fundingType][language]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">
                      {FEE_TIER_LABELS[inst.fees.tier][language]}
                    </span>
                    {inst.campusLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate font-medium text-teal-700 dark:text-teal-400">
                          {inst.campusLabel[language]}
                        </span>
                      </>
                    )}
                  </div>

                  {inst.reviewCount > 0 && (
                    <span className="inline-flex shrink-0 items-center gap-1 tabular-nums text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {inst.rating.toFixed(1)}
                    </span>
                  )}
                </div>

                {/* Title */}
                <h3 className="mt-1 text-base font-semibold leading-snug tracking-tight text-zinc-950 transition-colors group-hover:text-teal-700 dark:text-zinc-50 dark:group-hover:text-teal-400 lg:text-[15px]">
                  {inst.name[language]}
                </h3>

                {/* City */}
                <div className="mt-0.5 truncate text-sm text-zinc-500 dark:text-zinc-400 lg:text-xs">
                  {inst.city[language]} · {GOVERNORATES[inst.governorate][language]}
                </div>

                {/* Concise Brief */}
                <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300 lg:text-xs">
                  {inst.briefing[language]}
                </p>

                {/* Inline majors text list (zero pill spam) & quiet actions */}
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-xs text-zinc-500 dark:text-zinc-400">
                    {inst.majorsOrTracks
                      .slice(0, 3)
                      .map((m) => m.name[language])
                      .join(' · ')}
                    {inst.majorsOrTracks.length > 3
                      ? ` +${inst.majorsOrTracks.length - 3}`
                      : ''}
                  </span>

                  <div
                    className="flex shrink-0 items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleCompare(inst.id)}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition lg:text-[11px] ${
                        isCompared
                          ? 'bg-zinc-900 text-white dark:bg-teal-600'
                          : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                      }`}
                      title={isCompared ? t.inCompare : t.addToCompare}
                    >
                      <GitCompareArrows className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                      <span>{isCompared ? t.inCompare : t.addToCompare}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(inst.id)}
                      className={`rounded-md p-1.5 transition ${
                        isFavorite
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-zinc-400 hover:bg-zinc-100 hover:text-rose-500 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-rose-400'
                      }`}
                      aria-label={t.save}
                    >
                      <Heart
                        className={`h-4 w-4 lg:h-3.5 lg:w-3.5 ${
                          isFavorite ? 'fill-rose-500 text-rose-500' : ''
                        }`}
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
