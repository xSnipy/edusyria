import {
  Bookmark,
  GitCompareArrows,
  GraduationCap,
  Info,
  Languages,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { memo } from 'react';
import { UI_TEXT } from '../i18n/translations';
import type { AuthUser } from '../services/authService';
import type { Language } from '../types/institution';
import type { LegalTab } from './LegalModal';

export type ThemeMode = 'light' | 'dark';

interface HeaderProps {
  language: Language;
  onToggleLanguage: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onGoHome: () => void;
  savedCount: number;
  favoritesOnly: boolean;
  onToggleFavoritesOnly: () => void;
  compareCount: number;
  onOpenCompare: () => void;
  totalCount: number;
  authUser: AuthUser | null;
  isAdmin: boolean;
  onSignOut: () => void;
  onOpenAdmin: () => void;
  onOpenLegal: (tab: LegalTab) => void;
}

export const Header = memo(function Header({
  language,
  onToggleLanguage,
  theme,
  onToggleTheme,
  onGoHome,
  savedCount,
  favoritesOnly,
  onToggleFavoritesOnly,
  compareCount,
  onOpenCompare,
  totalCount,
  authUser,
  isAdmin,
  onSignOut,
  onOpenAdmin,
  onOpenLegal,
}: HeaderProps) {
  const t = UI_TEXT[language];

  return (
    <header className="sticky top-0 z-30 flex h-13 shrink-0 items-center justify-between gap-2 border-b border-zinc-200/80 bg-white px-3 transition-colors dark:border-zinc-800 dark:bg-zinc-950 sm:px-5">
      {/* Brand */}
      <button
        type="button"
        onClick={onGoHome}
        className="group flex shrink-0 items-center gap-2 rounded-lg py-1 pe-1 text-start transition hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        title={language === 'ar' ? 'العودة للرئيسية' : 'Back to home'}
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white">
          <GraduationCap className="h-4.5 w-4.5" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="whitespace-nowrap text-[17px] font-bold tracking-tight text-black dark:text-white">
            {t.brandName}
          </span>
          <span className="hidden text-xs font-medium text-zinc-400 dark:text-zinc-500 sm:inline">
            {language === 'en' ? 'للجامعات السورية' : t.brandTagline}
          </span>
        </div>
      </button>

      {/* Quiet, hairline-free utility actions */}
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        <span className="hidden pe-2 text-xs tabular-nums text-zinc-400 dark:text-zinc-500 md:inline">
          {totalCount} {t.totalLoaded}
        </span>

        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
          title={theme === 'dark' ? t.switchToLight : t.switchToDark}
          aria-label={theme === 'dark' ? t.switchToLight : t.switchToDark}
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleFavoritesOnly}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition ${
            favoritesOnly
              ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
              : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white'
          }`}
          title={t.savedOnly}
        >
          <Bookmark
            className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${
              favoritesOnly
                ? 'fill-teal-600 text-teal-600 dark:fill-teal-400 dark:text-teal-400'
                : ''
            }`}
          />
          <span className="hidden sm:inline">{t.savedOnly}</span>
          {savedCount > 0 && (
            <span className="tabular-nums text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              {savedCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenCompare}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition ${
            compareCount > 0
              ? 'bg-zinc-900 text-white dark:bg-teal-600 dark:text-white'
              : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white'
          }`}
        >
          <GitCompareArrows className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          <span className="hidden sm:inline">{t.compare}</span>
          {compareCount > 0 && (
            <span className="tabular-nums text-[11px] font-semibold">
              {compareCount}
            </span>
          )}
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-50 px-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300"
            title={t.adminPanel}
          >
            <ShieldCheck className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            <span className="hidden md:inline">{t.adminPanel}</span>
          </button>
        )}

        {authUser && (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            title={`${t.signedInAs} ${authUser.email} — ${t.signOut}`}
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-[10px] font-semibold text-white dark:bg-teal-600">
              {authUser.displayName.charAt(0).toUpperCase()}
            </span>
            <span className="hidden max-w-[84px] truncate md:inline">
              {authUser.displayName}
            </span>
            <LogOut className="h-3.5 w-3.5 text-zinc-400" />
          </button>
        )}

        <button
          type="button"
          onClick={() => onOpenLegal('privacy')}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          title={t.privacyAndTerms}
          aria-label={t.privacyAndTerms}
        >
          <Info className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleLanguage}
          className="ms-1 inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-900"
          aria-label="Toggle language"
        >
          <Languages className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          <span>{language === 'en' ? 'العربية' : 'English'}</span>
        </button>
      </div>
    </header>
  );
});
