import { List, Map as MapIcon } from 'lucide-react';
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { FilterSidebar } from './components/FilterSidebar';
import { Header, type ThemeMode } from './components/Header';
import { SYRIA_INSTITUTIONS } from './data/syriaInstitutions';
import { UI_TEXT } from './i18n/translations';
import {
  filterInstitutions,
  getFundingTabCounts,
  getInstitutionById,
} from './services/institutionService';
import { fetchAllReviewStats } from './services/reviewService';
import type {
  GovernorateId,
  Institution,
  InstitutionFilter,
  Language,
} from './types/institution';
import type { ReviewStats } from './types/review';

const SyriaMap = lazy(() =>
  import('./components/SyriaMap').then((m) => ({ default: m.SyriaMap }))
);
const InstitutionDetail = lazy(() =>
  import('./components/InstitutionDetail').then((m) => ({
    default: m.InstitutionDetail,
  }))
);
const CompareModal = lazy(() =>
  import('./components/CompareModal').then((m) => ({ default: m.CompareModal }))
);

const INITIAL_FILTER: InstitutionFilter = {
  fundingTab: 'all',
  search: '',
  governorate: 'all',
  feeTier: 'all',
  minRating: 0,
  sortBy: 'rating',
  favoritesOnly: false,
};

const STORAGE_FAV_KEY = 'edusyria:favorites';
const STORAGE_LANG_KEY = 'edusyria:lang';
const STORAGE_THEME_KEY = 'edusyria:theme';

export function App() {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    return saved === 'ar' || saved === 'en' ? saved : 'en';
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    return saved === 'dark' || saved === 'light' ? saved : 'light';
  });

  const [filter, setFilter] = useState<InstitutionFilter>(INITIAL_FILTER);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [resetMapTrigger, setResetMapTrigger] = useState(0);
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');

  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_FAV_KEY);
      if (raw) return new Set(JSON.parse(raw) as string[]);
    } catch {
      // ignore storage errors
    }
    return new Set();
  });

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [reviewStats, setReviewStats] = useState<Map<string, ReviewStats>>(
    () => new Map()
  );

  const refreshReviewStats = async (forceRefresh = false) => {
    const map = await fetchAllReviewStats(forceRefresh);
    setReviewStats(map);
  };

  useEffect(() => {
    let cancelled = false;
    fetchAllReviewStats(false).then((map) => {
      if (!cancelled) setReviewStats(map);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync HTML dir/lang attributes for seamless RTL/LTR
  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
    localStorage.setItem(STORAGE_LANG_KEY, language);
  }, [language]);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
    localStorage.setItem(STORAGE_THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_FAV_KEY,
        JSON.stringify(Array.from(favoriteIds))
      );
    } catch {
      // ignore storage errors
    }
  }, [favoriteIds]);

  const fundingTabCounts = useMemo(() => getFundingTabCounts(), []);

  const filteredInstitutions = useMemo(
    () => filterInstitutions(filter, favoriteIds, language, reviewStats),
    [filter, favoriteIds, language, reviewStats]
  );

  const selectedInstitution = useMemo(
    () => getInstitutionById(selectedId, reviewStats),
    [selectedId, reviewStats]
  );

  const compareItems = useMemo(
    () =>
      compareIds
        .map((id) => getInstitutionById(id, reviewStats))
        .filter((item): item is Institution => item !== null),
    [compareIds, reviewStats]
  );

  const handleChangeFilter = (patch: Partial<InstitutionFilter>) => {
    setFilter((prev) => ({ ...prev, ...patch }));
  };

  const handleResetFilters = () => {
    setFilter(INITIAL_FILTER);
  };

  const handleGoHome = () => {
    setSelectedId(null);
    setFilter(INITIAL_FILTER);
    setMobileView('list');
    setCompareOpen(false);
    setResetMapTrigger((n) => n + 1);
  };

  const handleSelectInstitution = (inst: Institution) => {
    setSelectedId(inst.id);
    setFocusTrigger((n) => n + 1);
  };

  const handleSelectGovernorateFromMap = (gov: GovernorateId | 'all') => {
    setFilter((prev) => ({ ...prev, governorate: gov }));
    setSelectedId(null);
  };

  const handleToggleFavorite = (id: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const t = UI_TEXT[language];

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header
        language={language}
        onToggleLanguage={() =>
          setLanguage((l) => (l === 'en' ? 'ar' : 'en'))
        }
        theme={theme}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
        }
        onGoHome={handleGoHome}
        savedCount={favoriteIds.size}
        favoritesOnly={filter.favoritesOnly}
        onToggleFavoritesOnly={() =>
          handleChangeFilter({ favoritesOnly: !filter.favoritesOnly })
        }
        compareCount={compareIds.length}
        onOpenCompare={() => setCompareOpen(true)}
        totalCount={SYRIA_INSTITUTIONS.length}
      />

      {/* Main Split Workspace */}
      <main className="relative flex flex-1 min-h-0 flex-col lg:flex-row">
        {/* Left/Start Pane: Selector, Filters, List, or Selected University Info */}
        <section
          className={`h-full w-full shrink-0 border-e border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:w-[440px] xl:w-[480px] ${
            mobileView === 'list' ? 'block' : 'hidden lg:block'
          }`}
        >
          {selectedInstitution ? (
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  Loading...
                </div>
              }
            >
              <InstitutionDetail
                key={selectedInstitution.id}
                language={language}
                institution={selectedInstitution}
                onBack={() => setSelectedId(null)}
                onZoomToPin={() => {
                  setFocusTrigger((n) => n + 1);
                  setMobileView('map');
                }}
                onSelectInstitution={handleSelectInstitution}
                onRatingUpdated={refreshReviewStats}
                isFavorite={favoriteIds.has(selectedInstitution.id)}
                onToggleFavorite={handleToggleFavorite}
                isCompared={compareIds.includes(selectedInstitution.id)}
                onToggleCompare={handleToggleCompare}
              />
            </Suspense>
          ) : (
            <FilterSidebar
              language={language}
              filter={filter}
              onChangeFilter={handleChangeFilter}
              onResetFilters={handleResetFilters}
              institutions={filteredInstitutions}
              fundingTabCounts={fundingTabCounts}
              selectedId={selectedId}
              onSelectInstitution={handleSelectInstitution}
              favoriteIds={favoriteIds}
              onToggleFavorite={handleToggleFavorite}
              compareIds={compareIds}
              onToggleCompare={handleToggleCompare}
            />
          )}
        </section>

        {/* Right/End Pane: Interactive Syria Map */}
        <section
          className={`relative h-full flex-1 min-h-0 ${
            mobileView === 'map' ? 'block' : 'hidden lg:block'
          }`}
        >
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center bg-slate-100 text-xs font-medium text-slate-500 dark:bg-slate-950 dark:text-slate-400">
                Loading Syria map...
              </div>
            }
          >
            <SyriaMap
              language={language}
              institutions={filteredInstitutions}
              selectedInstitution={selectedInstitution}
              onSelectInstitution={handleSelectInstitution}
              onClearSelection={() => setSelectedId(null)}
              onOpenDetails={() => setMobileView('list')}
              isVisible={mobileView === 'map'}
              activeFundingTab={filter.fundingTab}
              activeGovernorate={filter.governorate}
              onSelectGovernorate={handleSelectGovernorateFromMap}
              focusTrigger={focusTrigger}
              resetTrigger={resetMapTrigger}
            />
          </Suspense>
        </section>

        {/* Mobile Floating List / Map Switcher */}
        <div className="fixed bottom-4 left-1/2 z-[500] -translate-x-1/2 lg:hidden">
          <div className="flex items-center rounded-full border border-slate-200 bg-slate-900/95 p-1 text-sm font-semibold text-white shadow-lg backdrop-blur-sm dark:border-slate-700 dark:bg-slate-800/95">
            <button
              type="button"
              onClick={() => setMobileView('list')}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2 transition ${
                mobileView === 'list'
                  ? 'bg-white text-slate-900'
                  : 'text-slate-200'
              }`}
            >
              <List className="h-4 w-4" />
              <span>{t.listView}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileView('map');
                if (selectedInstitution) {
                  setFocusTrigger((n) => n + 1);
                }
              }}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2 transition ${
                mobileView === 'map'
                  ? 'bg-white text-slate-900'
                  : 'text-slate-200'
              }`}
            >
              <MapIcon className="h-4 w-4" />
              <span>{t.mapView}</span>
            </button>
          </div>
        </div>
      </main>

      {compareOpen && (
        <Suspense fallback={null}>
          <CompareModal
            language={language}
            isOpen={compareOpen}
            onClose={() => setCompareOpen(false)}
            items={compareItems}
            onRemoveItem={handleToggleCompare}
            onClearAll={() => setCompareIds([])}
            onSelectInstitution={handleSelectInstitution}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
