import { ChevronDown, ChevronUp } from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FilterSidebar } from './components/FilterSidebar';
import { Header, type ThemeMode } from './components/Header';
import type { LegalTab } from './components/LegalModal';
import type { MobileSheetSnap } from './components/SyriaMap';
import { UI_TEXT } from './i18n/translations';
import {
  isAdminUser,
  signInWithGmailPopup,
  signOutAccount,
  subscribeAuthState,
  type AuthUser,
} from './services/authService';
import {
  fetchCatalogFromFirestore,
  getInitialCatalogSync,
  type CatalogLoadResult,
} from './services/catalogService';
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
const CatalogEditorModal = lazy(() =>
  import('./components/CatalogEditorModal').then((m) => ({
    default: m.CatalogEditorModal,
  }))
);
const LegalModal = lazy(() =>
  import('./components/LegalModal').then((m) => ({
    default: m.LegalModal,
  }))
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
const STORAGE_LANG_KEY = 'edusyria:lang_v2';
const STORAGE_THEME_KEY = 'edusyria:theme';

function detectDefaultLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    if (saved === 'ar' || saved === 'en') return saved;
    const primaryLang = (
      navigator.languages?.[0] ||
      navigator.language ||
      ''
    ).toLowerCase();
    return primaryLang.startsWith('ar') ? 'ar' : 'en';
  } catch {
    // ignore storage / navigator access errors
  }
  return 'en';
}

export function App() {
  const [language, setLanguage] = useState<Language>(detectDefaultLanguage);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    return saved === 'dark' || saved === 'light' ? saved : 'light';
  });

  const [filter, setFilter] = useState<InstitutionFilter>(INITIAL_FILTER);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [resetMapTrigger, setResetMapTrigger] = useState(0);
  const [mobileSheetSnap, setMobileSheetSnap] = useState<MobileSheetSnap>('half');
  const mainRef = useRef<HTMLElement | null>(null);
  const sheetRef = useRef<HTMLElement | null>(null);
  const dragStateRef = useRef<{
    startY: number;
    startHeight: number;
    currentHeight: number;
    moved: boolean;
  } | null>(null);

  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_FAV_KEY);
      if (raw) return new Set(JSON.parse(raw) as string[]);
    } catch {
      // ignore storage errors
    }
    return new Set();
  });

  const [catalog, setCatalog] = useState<CatalogLoadResult>(() =>
    getInitialCatalogSync()
  );
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [editorModal, setEditorModal] = useState<{
    mode: 'suggest' | 'admin';
    institutionId: string | null;
  } | null>(null);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [comparePickMode, setComparePickMode] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const [reviewStats, setReviewStats] = useState<Map<string, ReviewStats>>(
    () => new Map()
  );

  const isAdmin = useMemo(() => isAdminUser(authUser), [authUser]);

  const refreshReviewStats = useCallback(async (forceRefresh = false) => {
    const map = await fetchAllReviewStats(forceRefresh);
    setReviewStats(map);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchCatalogFromFirestore(false).then((res) => {
      if (!cancelled) setCatalog(res);
    });
    fetchAllReviewStats(false).then((map) => {
      if (!cancelled) setReviewStats(map);
    });
    const unsubAuth = subscribeAuthState((user) => {
      if (!cancelled) setAuthUser(user);
    });
    return () => {
      cancelled = true;
      unsubAuth();
    };
  }, []);

  const handleSignIn = useCallback(async (): Promise<AuthUser | null> => {
    const user = await signInWithGmailPopup();
    setAuthUser(user);
    return user;
  }, []);

  const handleSignOut = useCallback(() => {
    void signOutAccount().then(() => setAuthUser(null));
  }, []);

  // Sync HTML dir/lang attributes for seamless RTL/LTR
  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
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

  const fundingTabCounts = useMemo(
    () => getFundingTabCounts(catalog.items),
    [catalog.items]
  );

  const filteredInstitutions = useMemo(
    () =>
      filterInstitutions(
        catalog.items,
        filter,
        favoriteIds,
        language,
        reviewStats
      ),
    [catalog.items, filter, favoriteIds, language, reviewStats]
  );

  const selectedInstitution = useMemo(
    () => getInstitutionById(catalog.items, selectedId, reviewStats),
    [catalog.items, selectedId, reviewStats]
  );

  const compareItems = useMemo(
    () =>
      compareIds
        .map((id) => getInstitutionById(catalog.items, id, reviewStats))
        .filter((item): item is Institution => item !== null),
    [catalog.items, compareIds, reviewStats]
  );

  const comparePickInst = useMemo(() => {
    if (!comparePickMode || compareIds.length !== 1) return null;
    return getInstitutionById(catalog.items, compareIds[0], reviewStats);
  }, [comparePickMode, compareIds, catalog.items, reviewStats]);

  const handleChangeFilter = useCallback((patch: Partial<InstitutionFilter>) => {
    setFilter((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilter(INITIAL_FILTER);
  }, []);

  const handleGoHome = useCallback(() => {
    setSelectedId(null);
    setFilter(INITIAL_FILTER);
    setMobileSheetSnap('half');
    setCompareOpen(false);
    setComparePickMode(false);
    setResetMapTrigger((n) => n + 1);
  }, []);

  const handleSelectInstitution = useCallback(
    (inst: Institution) => {
      if (comparePickMode && compareIds.length >= 1) {
        if (!compareIds.includes(inst.id)) {
          const next =
            compareIds.length >= 4
              ? [...compareIds.slice(1), inst.id]
              : [...compareIds, inst.id];
          setCompareIds(next);
        }
        setComparePickMode(false);
        setCompareOpen(true);
        return;
      }

      setSelectedId(inst.id);
      setMobileSheetSnap((prev) => (prev === 'peek' ? 'half' : prev));
      setFocusTrigger((n) => n + 1);
    },
    [comparePickMode, compareIds]
  );

  const handleToggleLanguage = useCallback(() => {
    setLanguage((prev) => {
      const next: Language = prev === 'en' ? 'ar' : 'en';
      try {
        localStorage.setItem(STORAGE_LANG_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const handleToggleTheme = useCallback(() => {
    const root = document.documentElement;
    root.classList.add('edu-theme-switching');
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.remove('edu-theme-switching');
      });
    });
  }, []);

  const handleToggleFavoritesOnly = useCallback(() => {
    setFilter((prev) => ({ ...prev, favoritesOnly: !prev.favoritesOnly }));
  }, []);

  const handleOpenCompare = useCallback(() => setCompareOpen(true), []);

  const handleOpenAdmin = useCallback(() => {
    setEditorModal({ mode: 'admin', institutionId: selectedId });
  }, [selectedId]);

  const handleOpenLegal = useCallback((tab: LegalTab) => {
    setLegalTab(tab);
  }, []);

  const handleBackToList = useCallback(() => setSelectedId(null), []);

  const handleZoomToPin = useCallback(() => {
    setMobileSheetSnap('half');
    setFocusTrigger((n) => n + 1);
  }, []);

  const handleOpenSuggestEdit = useCallback((id: string) => {
    setEditorModal({ mode: 'suggest', institutionId: id });
  }, []);

  const handleOpenAdminEdit = useCallback((id: string) => {
    setEditorModal({ mode: 'admin', institutionId: id });
  }, []);

  const handleSheetPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const containerH = mainRef.current?.clientHeight || window.innerHeight - 56;
    const currentH =
      mobileSheetSnap === 'peek'
        ? 44
        : mobileSheetSnap === 'half'
          ? containerH * 0.54
          : containerH * 0.9;
    dragStateRef.current = {
      startY: e.clientY,
      startHeight: currentH,
      currentHeight: currentH,
      moved: false,
    };
    sheetRef.current?.classList.remove('transition-[height]', 'duration-300', 'ease-out');
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleSheetPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const deltaY = drag.startY - e.clientY;
    if (Math.abs(deltaY) > 4) drag.moved = true;
    const containerH = mainRef.current?.clientHeight || window.innerHeight - 56;
    const nextH = Math.max(44, Math.min(containerH * 0.92, drag.startHeight + deltaY));
    drag.currentHeight = nextH;
    if (sheetRef.current) {
      sheetRef.current.style.height = `${Math.round(nextH)}px`;
    }
  };

  const handleSheetPointerEnd = () => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const containerH = mainRef.current?.clientHeight || window.innerHeight - 56;
    const finalH = drag.currentHeight;
    dragStateRef.current = null;

    if (sheetRef.current) {
      sheetRef.current.style.height = '';
      sheetRef.current.classList.add('transition-[height]', 'duration-300', 'ease-out');
    }

    if (!drag.moved) {
      setMobileSheetSnap((prev) => (prev === 'peek' ? 'half' : prev === 'half' ? 'full' : 'half'));
      return;
    }

    const ratio = finalH / containerH;
    if (ratio < 0.28) setMobileSheetSnap('peek');
    else if (ratio < 0.72) setMobileSheetSnap('half');
    else setMobileSheetSnap('full');
  };

  const handleSelectGovernorateFromMap = useCallback((gov: GovernorateId | 'all') => {
    setFilter((prev) => ({ ...prev, governorate: gov }));
    setSelectedId(null);
  }, []);

  const handleToggleFavorite = useCallback((id: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleToggleCompare = useCallback(
    (id: string) => {
      if (compareIds.includes(id)) {
        const next = compareIds.filter((item) => item !== id);
        setCompareIds(next);
        if (next.length === 0) setComparePickMode(false);
        return;
      }

      const next =
        compareIds.length >= 4
          ? [...compareIds.slice(1), id]
          : [...compareIds, id];
      setCompareIds(next);

      if (next.length === 1) {
        setComparePickMode(true);
        setSelectedId(null);
      } else {
        setComparePickMode(false);
        setCompareOpen(true);
      }
    },
    [compareIds]
  );

  const handleAddToCompareFromModal = useCallback((id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id) || prev.length >= 4) return prev;
      return [...prev, id];
    });
  }, []);

  const handleRemoveCompareItem = useCallback((id: string) => {
    setCompareIds((prev) => prev.filter((item) => item !== id));
  }, []);

  const handleClearCompareAll = useCallback(() => {
    setCompareIds([]);
    setComparePickMode(false);
  }, []);

  const handleCancelComparePick = useCallback(() => {
    setCompareIds([]);
    setComparePickMode(false);
  }, []);

  const t = UI_TEXT[language];

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white text-zinc-950 dark:bg-zinc-950 dark:text-zinc-100">
      <Header
        language={language}
        onToggleLanguage={handleToggleLanguage}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onGoHome={handleGoHome}
        savedCount={favoriteIds.size}
        favoritesOnly={filter.favoritesOnly}
        onToggleFavoritesOnly={handleToggleFavoritesOnly}
        compareCount={compareIds.length}
        onOpenCompare={handleOpenCompare}
        totalCount={catalog.items.length}
        authUser={authUser}
        isAdmin={isAdmin}
        onSignOut={handleSignOut}
        onOpenAdmin={handleOpenAdmin}
        onOpenLegal={handleOpenLegal}
      />

      {/* Main Split Workspace (Google Maps mobile sheet + desktop side-by-side) */}
      <main
        ref={mainRef}
        className="relative flex flex-1 min-h-0 flex-col overflow-hidden lg:flex-row"
      >
        {/* Interactive Syria Map: always visible on mobile behind the sheet & right pane on desktop */}
        <section className="relative order-1 h-full w-full flex-1 min-h-0 lg:order-2">
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center bg-zinc-100 text-xs font-medium text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
                Loading Syria map...
              </div>
            }
          >
            <SyriaMap
              language={language}
              institutions={filteredInstitutions}
              selectedInstitution={selectedInstitution}
              onSelectInstitution={handleSelectInstitution}
              mobileSheetSnap={mobileSheetSnap}
              activeFundingTab={filter.fundingTab}
              activeGovernorate={filter.governorate}
              onSelectGovernorate={handleSelectGovernorateFromMap}
              focusTrigger={focusTrigger}
              resetTrigger={resetMapTrigger}
            />
          </Suspense>
        </section>

        {/* Bottom Sheet on Mobile (<lg) / Left Split Sidebar on Desktop (>=lg) */}
        <section
          ref={sheetRef}
          className={`absolute inset-x-0 bottom-0 z-[1050] flex w-full shrink-0 flex-col overflow-hidden rounded-t-2xl border-t border-zinc-200 bg-white shadow-[0_-8px_28px_rgba(9,9,11,0.12)] transition-[height] duration-300 ease-out dark:border-zinc-800 dark:bg-zinc-950 lg:static lg:order-1 lg:z-auto lg:h-full lg:w-[440px] lg:rounded-none lg:border-t-0 lg:border-e lg:border-zinc-200/80 lg:shadow-none dark:lg:border-zinc-800 xl:w-[480px] ${
            mobileSheetSnap === 'peek'
              ? 'h-[44px]'
              : mobileSheetSnap === 'half'
                ? 'h-[54%]'
                : 'h-[90%]'
          }`}
        >
          {/* Sleek single-line Mobile Sheet Handle */}
          <div
            onPointerDown={handleSheetPointerDown}
            onPointerMove={handleSheetPointerMove}
            onPointerUp={handleSheetPointerEnd}
            onPointerCancel={handleSheetPointerEnd}
            className="grid h-[44px] shrink-0 cursor-grab grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-zinc-200/70 bg-white px-3.5 select-none touch-none active:cursor-grabbing dark:border-zinc-800 dark:bg-zinc-950 lg:hidden"
          >
            <span className="min-w-0 justify-self-start truncate text-xs font-semibold text-zinc-700 dark:text-zinc-200">
              {selectedInstitution
                ? selectedInstitution.name[language]
                : `${filteredInstitutions.length} ${t.resultsCount}`}
            </span>

            <div className="h-1 w-9 shrink-0 justify-self-center rounded-full bg-zinc-300 dark:bg-zinc-600" />

            <div className="flex shrink-0 items-center gap-1 justify-self-end">
              {mobileSheetSnap !== 'peek' && (
                <button
                  type="button"
                  onClick={() =>
                    setMobileSheetSnap(
                      mobileSheetSnap === 'full' ? 'half' : 'peek'
                    )
                  }
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  aria-label={t.collapseSheet}
                  title={t.collapseSheet}
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              )}
              {mobileSheetSnap !== 'full' && (
                <button
                  type="button"
                  onClick={() =>
                    setMobileSheetSnap(
                      mobileSheetSnap === 'peek' ? 'half' : 'full'
                    )
                  }
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                  aria-label={t.expandSheet}
                  title={t.expandSheet}
                >
                  <ChevronUp className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-hidden">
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
                  allInstitutions={catalog.items}
                  authUser={authUser}
                  isAdmin={isAdmin}
                  onSignIn={handleSignIn}
                  onSignOut={handleSignOut}
                  onOpenSuggestEdit={handleOpenSuggestEdit}
                  onOpenAdminEdit={handleOpenAdminEdit}
                  onBack={handleBackToList}
                  onZoomToPin={handleZoomToPin}
                  onSelectInstitution={handleSelectInstitution}
                  onRatingUpdated={refreshReviewStats}
                  isFavorite={favoriteIds.has(selectedInstitution.id)}
                  onToggleFavorite={handleToggleFavorite}
                  isCompared={compareIds.includes(selectedInstitution.id)}
                  onToggleCompare={handleToggleCompare}
                  onOpenLegal={handleOpenLegal}
                />
              </Suspense>
            ) : (
              <FilterSidebar
                language={language}
                filter={filter}
                onChangeFilter={handleChangeFilter}
                onResetFilters={handleResetFilters}
                allInstitutions={catalog.items}
                institutions={filteredInstitutions}
                fundingTabCounts={fundingTabCounts}
                selectedId={selectedId}
                onSelectInstitution={handleSelectInstitution}
                favoriteIds={favoriteIds}
                onToggleFavorite={handleToggleFavorite}
                compareIds={compareIds}
                onToggleCompare={handleToggleCompare}
                comparePickInst={comparePickInst}
                onCancelComparePick={handleCancelComparePick}
                onOpenLegal={handleOpenLegal}
              />
            )}
          </div>
        </section>
      </main>

      {compareOpen && (
        <Suspense fallback={null}>
          <CompareModal
            language={language}
            isOpen={compareOpen}
            onClose={() => setCompareOpen(false)}
            items={compareItems}
            allInstitutions={catalog.items}
            onAddItem={handleAddToCompareFromModal}
            onRemoveItem={handleRemoveCompareItem}
            onClearAll={handleClearCompareAll}
            onSelectInstitution={handleSelectInstitution}
          />
        </Suspense>
      )}

      {editorModal && (
        <Suspense fallback={null}>
          <CatalogEditorModal
            key={`${editorModal.mode}:${editorModal.institutionId ?? 'root'}`}
            language={language}
            mode={editorModal.mode}
            isOpen={Boolean(editorModal)}
            onClose={() => setEditorModal(null)}
            catalogItems={catalog.items}
            catalogSource={catalog.source}
            initialInstitutionId={editorModal.institutionId}
            authUser={authUser}
            onSignIn={handleSignIn}
            onCatalogUpdated={(nextItems) =>
              setCatalog({ items: nextItems, source: 'firestore' })
            }
          />
        </Suspense>
      )}

      {legalTab && (
        <Suspense fallback={null}>
          <LegalModal
            language={language}
            isOpen={Boolean(legalTab)}
            activeTab={legalTab}
            onChangeTab={setLegalTab}
            onClose={() => setLegalTab(null)}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
