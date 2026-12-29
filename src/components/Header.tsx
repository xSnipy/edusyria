import {
  Bookmark,
  GitCompareArrows,
  GraduationCap,
  Languages,
  LogIn,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { UI_TEXT } from '../i18n/translations';
import type { AuthUser } from '../services/authService';
import type { Language } from '../types/institution';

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
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenAdmin: () => void;
}

export function Header({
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
  onSignIn,
  onSignOut,
  onOpenAdmin,
}: HeaderProps) {
  const t = UI_TEXT[language];

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-1.5 border-b border-slate-200 bg-white/95 px-2.5 backdrop-blur-sm transition-colors dark:border-slate-800 dark:bg-slate-900/95 sm:gap-2 sm:px-6">
      {/* Brand (click to go home) */}
      <button
        type="button"
        onClick={onGoHome}
        className="group flex shrink-0 items-center gap-2 rounded-xl py-1 pe-1 text-start transition hover:opacity-85 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 sm:gap-3 sm:pe-2"
        title={language === 'ar' ? 'العودة للرئيسية' : 'Back to home'}
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-xs transition-transform group-hover:scale-[1.03] sm:h-9 sm:w-9">
          <GraduationCap className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>
        <div className="flex items-baseline gap-2.5">
          <span className="whitespace-nowrap text-base font-bold tracking-tight text-black dark:text-white sm:text-lg">
            {t.brandName}
          </span>
          <span className="hidden text-xs font-medium text-slate-500 dark:text-slate-400 sm:inline">
            • {language === 'en' ? 'للجامعات السورية' : t.brandTagline}
          </span>
        </div>
      </button>

      {/* Subtle status & quick actions */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <span className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300 md:inline-flex">
          {totalCount} {t.totalLoaded}
        </span>

        {/* Light / Dark Mode Toggle right next to Saved / Archive */}
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700"
          title={theme === 'dark' ? t.switchToLight : t.switchToDark}
          aria-label={theme === 'dark' ? t.switchToLight : t.switchToDark}
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        {/* Saved / Archive filter shortcut */}
        <button
          type="button"
          onClick={onToggleFavoritesOnly}
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition sm:gap-1.5 sm:px-2.5 ${
            favoritesOnly
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
          title={t.savedOnly}
        >
          <Bookmark
            className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${
              favoritesOnly ? 'fill-rose-500 text-rose-500' : ''
            }`}
          />
          <span className="hidden sm:inline">{t.savedOnly}</span>
          {savedCount > 0 && (
            <span className="rounded-full bg-slate-100 px-1.5 py-0.2 text-[11px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
              {savedCount}
            </span>
          )}
        </button>

        {/* Compare modal trigger */}
        <button
          type="button"
          onClick={onOpenCompare}
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition sm:gap-1.5 sm:px-2.5 ${
            compareCount > 0
              ? 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100/70 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/60'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <GitCompareArrows className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          <span className="hidden sm:inline">{t.compare}</span>
          {compareCount > 0 && (
            <span className="rounded-full bg-teal-600 px-1.5 py-0.2 text-[11px] font-semibold text-white">
              {compareCount}
            </span>
          )}
        </button>

        {/* Admin Catalog Editor (only visible to signed-in Admin Gmail) */}
        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300 sm:px-2.5"
            title={t.adminPanel}
          >
            <ShieldCheck className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            <span className="hidden md:inline">{t.adminPanel}</span>
          </button>
        )}

        {/* Gmail Account Button */}
        {authUser ? (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:px-2.5"
            title={`${t.signedInAs} ${authUser.email} — ${t.signOut}`}
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-teal-600 text-[10px] font-bold text-white">
              {authUser.displayName.charAt(0).toUpperCase()}
            </span>
            <span className="hidden max-w-[90px] truncate md:inline">
              {authUser.displayName}
            </span>
            <LogOut className="h-3.5 w-3.5 text-slate-400" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:px-2.5"
            title={t.signInWithGmail}
            aria-label={t.signInWithGmail}
          >
            <LogIn className="h-4 w-4 text-teal-600 dark:text-teal-400 sm:h-3.5 sm:w-3.5" />
            <span className="hidden md:inline">Gmail</span>
          </button>
        )}

        {/* Language Toggle */}
        <button
          type="button"
          onClick={onToggleLanguage}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:gap-1.5 sm:px-2.5"
          aria-label="Toggle language"
        >
          <Languages className="h-4 w-4 text-teal-600 dark:text-teal-400 sm:h-3.5 sm:w-3.5" />
          <span>{language === 'en' ? 'العربية' : 'English'}</span>
        </button>
      </div>
    </header>
  );
}
