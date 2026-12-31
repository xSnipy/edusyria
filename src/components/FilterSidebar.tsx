import {
  Bookmark,
  Building2,
  GitCompareArrows,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { memo, useMemo, useState } from 'react';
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
import type { LegalTab } from './LegalModal';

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
  comparePickInst?: Institution | null;
  onCancelComparePick?: () => void;
  onOpenLegal: (tab: LegalTab) => void;
}

export const FilterSidebar = memo(function FilterSidebar({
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
  comparePickInst,
  onCancelComparePick,
  onOpenLegal,
}: FilterSidebarProps) {
  const t = UI_TEXT[language];
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const availableGovernorates = useMemo(
    () => getAvailableGovernorates(allInstitutions),
    [allInstitutions]
  );

  const hasActiveFilters =
    filter.search.trim() !== '' ||
    filter.fundingTab !== 'all' ||
    filter.governorate !== 'all' ||
    filter.feeTier !== 'all' ||
    filter.minRating > 0 ||
    filter.favoritesOnly;

  return (
    <div className="flex h-full flex-col bg-zinc-50/70 dark:bg-zinc-950">
      {/* Sticky Filter Header */}
      <div className="shrink-0 space-y-2.5 border-b border-zinc-200/80 bg-white px-3.5 py-3 dark:border-zinc-800 dark:bg-zinc-950 sm:px-4">
        {/* Clean Segmented Rail */}
        <div
          className="grid grid-cols-3 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-900"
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
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-sm font-semibold transition lg:text-xs ${
                  active
                    ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
                    : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <span>{label}</span>
                <span
                  className={`tabular-nums text-xs lg:text-[11px] ${
                    active
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-zinc-400 dark:text-zinc-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={filter.search}
            onChange={(e) => onChangeFilter({ search: e.target.value })}
            placeholder={t.searchPlaceholderUni}
            className="w-full rounded-xl border border-zinc-200/90 bg-zinc-50/70 py-2 pe-9 ps-9 text-base text-zinc-950 placeholder:text-zinc-400 transition focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-teal-500 lg:text-sm"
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

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={filter.governorate}
            onChange={(e) =>
              onChangeFilter({
                governorate: e.target.value as GovernorateId | 'all',
              })
            }
            className="min-w-[130px] flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm font-medium text-zinc-700 focus:border-teal-600 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 lg:py-1.5 lg:text-xs"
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
            className="min-w-[120px] flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm font-medium text-zinc-700 focus:border-teal-600 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 lg:py-1.5 lg:text-xs"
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

        {showMoreFilters && (
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <select
              value={filter.minRating}
              onChange={(e) =>
                onChangeFilter({ minRating: Number(e.target.value) })
              }
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm text-zinc-700 focus:border-teal-600 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 lg:py-1.5 lg:text-xs"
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
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm text-zinc-700 focus:border-teal-600 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 lg:py-1.5 lg:text-xs"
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

        {comparePickInst && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-teal-600/30 bg-teal-50/90 px-3 py-2 text-xs dark:border-teal-500/30 dark:bg-teal-950/60">
            <div className="min-w-0">
              <div className="truncate font-semibold text-teal-900 dark:text-teal-200">
                {t.compareSelectedOne}: {comparePickInst.name[language]}
              </div>
              <div className="text-[11px] text-teal-700 dark:text-teal-300">
                {t.comparePickPrompt}
              </div>
            </div>
            {onCancelComparePick && (
              <button
                type="button"
                onClick={onCancelComparePick}
                className="shrink-0 rounded-lg border border-teal-600/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-700 dark:bg-zinc-900 dark:text-teal-300 dark:hover:bg-zinc-800"
              >
                {t.cancel}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Crisp Elevated Cards (no rainbow badge soup, subtle borders & clean whitespace) */}
      <div className="edu-scroll flex-1 space-y-2.5 overflow-y-auto p-3 pb-6 dark:bg-zinc-950 lg:pb-3">
        {institutions.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 bg-white px-6 py-12 text-center dark:border-zinc-800 dark:bg-zinc-900">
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
              className="mt-4 rounded-lg bg-zinc-950 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-teal-600 dark:hover:bg-teal-500"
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
                className={`group cursor-pointer rounded-xl border bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-[border-color] dark:bg-zinc-900 ${
                  isSelected
                    ? isPrivate
                      ? 'border-sky-600 ring-1 ring-sky-600/30 dark:border-sky-500'
                      : 'border-teal-600 ring-1 ring-teal-600/30 dark:border-teal-500'
                    : 'border-zinc-200/85 hover:border-zinc-300 hover:shadow-xs dark:border-zinc-800 dark:hover:border-zinc-700'
                }`}
              >
                {/* Clean single metadata eyebrow + rating */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        isPrivate ? 'bg-sky-600' : 'bg-teal-600'
                      }`}
                    />
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">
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
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-zinc-100 px-1.5 py-0.5 tabular-nums text-xs font-semibold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {inst.rating.toFixed(1)}
                    </span>
                  )}
                </div>

                {/* Title */}
                <h3 className="mt-1.5 text-base font-semibold leading-snug tracking-tight text-zinc-950 transition-colors group-hover:text-teal-700 dark:text-white dark:group-hover:text-teal-400 lg:text-[15px]">
                  {inst.name[language]}
                </h3>

                {/* Location */}
                <div className="mt-1 flex items-center gap-1.5 text-sm text-zinc-500 dark:text-zinc-400 lg:text-xs">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  <span className="truncate">
                    {inst.city[language]} · {GOVERNORATES[inst.governorate][language]}
                  </span>
                </div>

                {/* Brief */}
                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300 lg:text-xs">
                  {inst.briefing[language]}
                </p>

                {/* Subtle monochrome major tags */}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {inst.majorsOrTracks.slice(0, 3).map((m, idx) => (
                    <span
                      key={idx}
                      className="rounded-md bg-zinc-100/90 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 lg:text-[11px]"
                    >
                      {m.name[language]}
                    </span>
                  ))}
                  {inst.majorsOrTracks.length > 3 && (
                    <span className="rounded-md px-1.5 py-0.5 tabular-nums text-xs font-medium text-zinc-400 dark:text-zinc-500 lg:text-[11px]">
                      +{inst.majorsOrTracks.length - 3}
                    </span>
                  )}
                </div>

                {/* Footer */}
                <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
                  <span className="tabular-nums text-xs text-zinc-400 dark:text-zinc-500 lg:text-[11px]">
                    {t.founded} {inst.foundedYear}
                    {inst.reviewCount > 0
                      ? ` · ${inst.reviewCount.toLocaleString()} ${t.reviews}`
                      : ''}
                  </span>

                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleCompare(inst.id)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition lg:text-[11px] ${
                        isCompared
                          ? 'border-zinc-900 bg-zinc-900 text-white dark:border-teal-600 dark:bg-teal-600'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                      }`}
                      title={isCompared ? t.inCompare : t.addToCompare}
                    >
                      <GitCompareArrows className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                      <span>{isCompared ? t.inCompare : t.addToCompare}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(inst.id)}
                      className={`rounded-lg p-1.5 transition ${
                        isFavorite
                          ? 'text-teal-600 dark:text-teal-400'
                          : 'text-zinc-400 hover:bg-zinc-100 hover:text-teal-600 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-teal-400'
                      }`}
                      aria-label={t.save}
                    >
                      <Bookmark
                        className={`h-4 w-4 lg:h-3.5 lg:w-3.5 ${
                          isFavorite
                            ? 'fill-teal-600 text-teal-600 dark:fill-teal-400 dark:text-teal-400'
                            : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}

        <footer className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-2 pb-1 text-[11px] text-zinc-400 dark:text-zinc-500">
          <button
            type="button"
            onClick={() => onOpenLegal('privacy')}
            className="hover:text-teal-700 hover:underline dark:hover:text-teal-400"
          >
            {t.privacyPolicy}
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="hover:text-teal-700 hover:underline dark:hover:text-teal-400"
          >
            {t.termsOfUse}
          </button>
        </footer>
      </div>
    </div>
  );
});
