import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Check,
  Clock,
  Copy,
  ExternalLink,
  GitCompareArrows,
  Globe,
  GraduationCap,
  Heart,
  Info,
  LocateFixed,
  LogIn,
  Mail,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Star,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  FEE_TIER_LABELS,
  FUNDING_LABELS,
  GOVERNORATES,
  UI_TEXT,
  localizeFeeRange,
} from '../i18n/translations';
import type { AuthUser } from '../services/authService';
import {
  getGoogleMapsCoordinatesUrl,
  getGoogleMapsDirectionsUrl,
  getSiblingCampuses,
} from '../services/institutionService';
import { getUserCampusRating } from '../services/reviewModeration';
import {
  RatingValidationError,
  deleteMyCampusReview,
  fetchInstitutionReviews,
  isDatabaseConfigured,
  submitCampusReview,
} from '../services/reviewService';
import type { Institution, Language } from '../types/institution';
import type { StudentReview } from '../types/review';

interface InstitutionDetailProps {
  language: Language;
  institution: Institution;
  allInstitutions: Institution[];
  authUser: AuthUser | null;
  isAdmin: boolean;
  onSignIn: () => Promise<AuthUser | null>;
  onSignOut: () => void;
  onOpenSuggestEdit: (institutionId: string) => void;
  onOpenAdminEdit: (institutionId: string) => void;
  onBack: () => void;
  onZoomToPin: () => void;
  onSelectInstitution: (inst: Institution) => void;
  onRatingUpdated: (forceRefresh?: boolean) => Promise<void> | void;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  isCompared: boolean;
  onToggleCompare: (id: string) => void;
}

export function InstitutionDetail({
  language,
  institution,
  allInstitutions,
  authUser,
  isAdmin,
  onSignIn,
  onSignOut,
  onOpenSuggestEdit,
  onOpenAdminEdit,
  onBack,
  onZoomToPin,
  onSelectInstitution,
  onRatingUpdated,
  isFavorite,
  onToggleFavorite,
  isCompared,
  onToggleCompare,
}: InstitutionDetailProps) {
  const t = UI_TEXT[language];
  const [majorSearch, setMajorSearch] = useState('');
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [selectedStar, setSelectedStar] = useState<number>(5);
  const [hoveredStar, setHoveredStar] = useState<number>(0);
  const [authorName, setAuthorName] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const [userRating, setUserRating] = useState<number | null>(() =>
    getUserCampusRating(institution.id)
  );
  const [reviews, setReviews] = useState<StudentReview[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [ratingStatus, setRatingStatus] = useState<'idle' | 'success' | 'deleted' | 'error'>('idle');
  const [ratingErrorMsg, setRatingErrorMsg] = useState('');

  const dbConnected = isDatabaseConfigured();

  const myExistingReview = useMemo(
    () => (authUser ? reviews.find((r) => r.authorUid === authUser.uid) ?? null : null),
    [reviews, authUser]
  );

  useEffect(() => {
    if (!dbConnected) return;
    let cancelled = false;
    fetchInstitutionReviews(institution.id, false).then((list) => {
      if (!cancelled) {
        setReviews(list);
        const mine = authUser
          ? list.find((r) => r.authorUid === authUser.uid)
          : undefined;
        setUserRating(mine ? mine.rating : getUserCampusRating(institution.id));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [institution.id, dbConnected, authUser]);

  const BackIcon = language === 'ar' ? ArrowRight : ArrowLeft;
  const isPrivate = institution.fundingType === 'private';
  const siblingCampuses = useMemo(
    () => getSiblingCampuses(allInstitutions, institution),
    [allInstitutions, institution]
  );

  const filteredMajors = useMemo(() => {
    const q = majorSearch.trim().toLowerCase();
    if (!q) return institution.majorsOrTracks;
    return institution.majorsOrTracks.filter(
      (m) =>
        m.name.en.toLowerCase().includes(q) ||
        m.name.ar.toLowerCase().includes(q) ||
        m.degreeOrStage.en.toLowerCase().includes(q) ||
        m.degreeOrStage.ar.toLowerCase().includes(q)
    );
  }, [institution.majorsOrTracks, majorSearch]);

  const handleCopyPhone = async (phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedPhone(phone);
      setTimeout(() => setCopiedPhone(null), 1600);
    } catch {
      // Clipboard might be unavailable in non-HTTPS contexts
    }
  };

  const triggerGmailPopup = async (): Promise<AuthUser | null> => {
    if (authUser) return authUser;
    if (signingIn) return null;
    setSigningIn(true);
    setRatingStatus('idle');
    setRatingErrorMsg('');
    try {
      return await onSignIn();
    } catch (err) {
      setRatingStatus('error');
      setRatingErrorMsg(
        err instanceof Error ? err.message : t.ratingError
      );
      return null;
    } finally {
      setSigningIn(false);
    }
  };

  const handleStarClick = async (star: number) => {
    if (submitting || userRating !== null) return;
    setSelectedStar(star);
    if (!authUser) {
      await triggerGmailPopup();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!dbConnected || submitting) return;
    setSubmitting(true);
    setRatingStatus('idle');
    setRatingErrorMsg('');
    try {
      const user = authUser ?? (await triggerGmailPopup());
      if (!user) {
        setSubmitting(false);
        return;
      }
      const created = await submitCampusReview(
        {
          institutionId: institution.id,
          rating: selectedStar,
          authorName: authorName || user.displayName,
          comment: commentInput,
        },
        user
      );
      setUserRating(selectedStar);
      setReviews((prev) => [
        created,
        ...prev.filter((r) => r.id !== created.id),
      ]);
      setAuthorName('');
      setCommentInput('');
      setRatingStatus('success');
      await onRatingUpdated(false);
    } catch (err) {
      setRatingStatus('error');
      if (err instanceof RatingValidationError) {
        const msgMap: Record<string, string> = {
          'already-rated': t.alreadyRatedCampus,
          'cooldown-global': t.ratingCooldown,
          'too-long': t.ratingTooLong,
          'links-blocked': t.ratingLinksBlocked,
          'spam-pattern': t.ratingSpam,
          profanity: t.ratingProfanity,
        };
        setRatingErrorMsg(msgMap[err.reason] ?? t.ratingError);
      } else {
        setRatingErrorMsg(err instanceof Error ? err.message : t.ratingError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteMyReview = async () => {
    if (!authUser || submitting) return;
    setSubmitting(true);
    setRatingStatus('idle');
    setRatingErrorMsg('');
    try {
      await deleteMyCampusReview(institution.id, authUser);
      setUserRating(null);
      setReviews((prev) =>
        prev.filter((r) => r.authorUid !== authUser.uid)
      );
      setRatingStatus('deleted');
      await onRatingUpdated(false);
    } catch {
      setRatingStatus('error');
      setRatingErrorMsg(t.ratingError);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefresh = async () => {
    if (!dbConnected || refreshing) return;
    setRefreshing(true);
    try {
      const list = await fetchInstitutionReviews(institution.id, true);
      setReviews(list);
      const mine = authUser
        ? list.find((r) => r.authorUid === authUser.uid)
        : undefined;
      setUserRating(mine ? mine.rating : getUserCampusRating(institution.id));
      await onRatingUpdated(false);
    } finally {
      setRefreshing(false);
    }
  };

  const langLabels = institution.languages
    .map((code) =>
      code === 'ar' ? t.langAr : code === 'en' ? t.langEn : t.langFr
    )
    .join(' • ');

  const displayStars = userRating ?? (hoveredStar || selectedStar);
  const commentedReviews = useMemo(
    () => reviews.filter((r) => Boolean(r.comment)),
    [reviews]
  );

  return (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900">
      {/* Sticky Top Action Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900 sm:px-4 sm:py-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 lg:py-1.5 lg:text-xs"
        >
          <BackIcon className="h-4 w-4" />
          <span>{t.backToList}</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onZoomToPin}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/60 lg:py-1.5"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            <span>{t.zoomOnMap}</span>
          </button>

          <a
            href={getGoogleMapsDirectionsUrl(institution, language)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500 lg:py-1.5"
            title={t.openInGoogleMaps}
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>{t.directions}</span>
          </a>

          <button
            type="button"
            onClick={() => onToggleCompare(institution.id)}
            className={`inline-flex items-center justify-center rounded-lg border p-2 transition lg:p-1.5 ${
              isCompared
                ? 'border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
            title={isCompared ? t.inCompare : t.addToCompare}
            aria-label={isCompared ? t.inCompare : t.addToCompare}
          >
            <GitCompareArrows className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              isAdmin
                ? onOpenAdminEdit(institution.id)
                : onOpenSuggestEdit(institution.id)
            }
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 lg:py-1.5"
            title={isAdmin ? t.editCampus : t.suggestEdit}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {isAdmin ? t.editCampus : t.suggestEdit}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(institution.id)}
            className={`inline-flex items-center justify-center rounded-lg border p-2 transition lg:p-1.5 ${
              isFavorite
                ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-400'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
            title={isFavorite ? t.saved : t.save}
            aria-label={isFavorite ? t.saved : t.save}
          >
            <Heart
              className={`h-4 w-4 lg:h-3.5 lg:w-3.5 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="edu-scroll flex-1 overflow-y-auto p-4 pb-8 sm:p-5 sm:pb-8 lg:pb-5 space-y-5">
        {/* Hero Card */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-semibold lg:text-[11px] ${
                isPrivate
                  ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                  : 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
              }`}
            >
              {FUNDING_LABELS[institution.fundingType][language]}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300 lg:text-[11px]">
              {t.founded} {institution.foundedYear}
            </span>
          </div>

          <div>
            <h1 className="text-xl font-bold leading-snug text-slate-900 dark:text-slate-50">
              {institution.name[language]}
            </h1>
            <p className="mt-0.5 text-sm font-medium text-slate-500 dark:text-slate-400 lg:text-xs">
              {language === 'en' ? institution.name.ar : institution.name.en}
            </p>
          </div>

          {/* Rating & City Strip */}
          <div className="flex flex-wrap items-center gap-3 pt-0.5">
            {institution.reviewCount > 0 ? (
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-2.5 py-1 text-sm font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 lg:text-xs">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400 lg:h-3.5 lg:w-3.5" />
                <span>{institution.rating.toFixed(1)}</span>
                <span className="font-normal text-amber-700/80 dark:text-amber-300/80">
                  ({institution.reviewCount.toLocaleString()} {t.reviews})
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-1 text-sm font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400 lg:text-xs">
                <Star className="h-4 w-4 text-slate-400 lg:h-3.5 lg:w-3.5" />
                <span>{t.noReviewsYet}</span>
              </div>
            )}

            <div className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 dark:text-slate-300 lg:text-xs">
              <MapPin className="h-4 w-4 text-teal-600 dark:text-teal-400 lg:h-3.5 lg:w-3.5" />
              <span>
                {institution.city[language]} •{' '}
                {GOVERNORATES[institution.governorate][language]}
              </span>
            </div>
          </div>

          <p className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 lg:text-sm">
            {institution.briefing[language]}
          </p>

          {/* Key Highlights */}
          {institution.highlights.length > 0 && (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2 dark:border-slate-800 dark:bg-slate-800/50 lg:p-3 lg:space-y-1.5">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200 lg:text-xs">
                <Sparkles className="h-4 w-4 text-teal-600 dark:text-teal-400 lg:h-3.5 lg:w-3.5" />
                <span>{t.highlights}</span>
              </div>
              <ul className="space-y-1.5 lg:space-y-1">
                {institution.highlights.map((h, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300 lg:text-xs"
                  >
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500 lg:mt-1.5" />
                    <span>{h[language]}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Other Campuses / Colleges of the same University */}
          {siblingCampuses.length > 0 && (
            <div className="rounded-xl border border-teal-200/70 bg-teal-50/40 p-3.5 space-y-2 dark:border-teal-900/70 dark:bg-teal-950/30 lg:p-3">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-teal-900 dark:text-teal-300 lg:text-xs">
                <Building2 className="h-4 w-4 text-teal-600 dark:text-teal-400 lg:h-3.5 lg:w-3.5" />
                <span>{t.otherCampuses}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {siblingCampuses.map((sibling) => (
                  <button
                    key={sibling.id}
                    type="button"
                    onClick={() => onSelectInstitution(sibling)}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition hover:border-teal-600 hover:bg-teal-600 hover:text-white dark:border-teal-800 dark:bg-slate-900 dark:text-teal-300 dark:hover:bg-teal-600 dark:hover:text-white lg:py-1 lg:text-[11px]"
                  >
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span>
                      {sibling.campusLabel?.[language] ?? sibling.city[language]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Quick Specs Grid */}
        <section className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 lg:text-[11px]">
              <Globe className="h-3.5 w-3.5" />
              <span>{t.languages}</span>
            </div>
            <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100 lg:text-xs">
              {langLabels}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 lg:text-[11px]">
              <Wallet className="h-3.5 w-3.5" />
              <span>{t.feesOverview}</span>
            </div>
            <p className="mt-1 text-sm font-semibold text-teal-800 dark:text-teal-300 lg:text-xs">
              {FEE_TIER_LABELS[institution.fees.tier][language]}
            </p>
          </div>
        </section>

        {/* Tuition & Fees Breakdown */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100 lg:text-sm">
              <Wallet className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <span>{t.feesOverview}</span>
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300 lg:px-2 lg:text-[11px]">
              {institution.fees.summary[language]}
            </span>
          </div>

          {(institution.fees.annualRangeSyp ||
            institution.fees.annualRangeUsd) && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {institution.fees.annualRangeSyp && (
                <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
                  <div className="text-xs text-slate-500 dark:text-slate-400 lg:text-[11px]">
                    {t.feesSyp}
                  </div>
                  <div
                    className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100 lg:text-xs"
                    dir={
                      language === 'ar' &&
                      !/\d/.test(institution.fees.annualRangeSyp)
                        ? 'rtl'
                        : 'ltr'
                    }
                  >
                    {localizeFeeRange(institution.fees.annualRangeSyp, language)}
                  </div>
                </div>
              )}
              {institution.fees.annualRangeUsd && (
                <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
                  <div className="text-xs text-slate-500 dark:text-slate-400 lg:text-[11px]">
                    {t.feesUsd}
                  </div>
                  <div
                    className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100 lg:text-xs"
                    dir="ltr"
                  >
                    {institution.fees.annualRangeUsd}
                  </div>
                </div>
              )}
            </div>
          )}

          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 lg:text-xs">
            {institution.fees.notes[language]}
          </p>

          <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400 lg:text-[11px]">
            <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>
              {institution.dataStatus === 'official-info'
                ? t.dataNoteOfficial
                : t.dataNoteEstimated}
            </span>
          </div>
        </section>

        {/* Admission & Acceptance */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100 lg:text-sm">
            <GraduationCap className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <span>{t.admissionReq}</span>
          </h2>
          <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 lg:text-xs">
            {institution.admissionNote[language]}
          </p>
        </section>

        {/* Majors Offered */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100 lg:text-sm">
              <BookOpen className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <span>
                {t.majorsOffered} ({institution.majorsOrTracks.length})
              </span>
            </h2>
          </div>

          {institution.majorsOrTracks.length > 4 && (
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500 lg:start-2.5 lg:h-3.5 lg:w-3.5" />
              <input
                type="text"
                value={majorSearch}
                onChange={(e) => setMajorSearch(e.target.value)}
                placeholder={t.searchMajors}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pe-3 ps-9 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 lg:py-1.5 lg:ps-8 lg:text-xs"
              />
            </div>
          )}

          <div className="space-y-2">
            {filteredMajors.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 lg:text-xs">
                    {item.name[language]}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 lg:text-[11px]">
                    {item.degreeOrStage[language]}
                  </div>
                </div>
                {item.durationYears && (
                  <span className="shrink-0 rounded-md border border-slate-200/80 bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 lg:text-[11px]">
                    {item.durationYears} {t.durationYears}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Campus & Facilities */}
        {institution.facilities.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 lg:text-sm">
              {t.facilities}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {institution.facilities.map((fac, idx) => (
                <span
                  key={idx}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 lg:text-xs"
                >
                  {fac[language]}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Contact Details */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100 lg:text-sm">
            <Phone className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <span>{t.contactDetails}</span>
          </h2>

          <div className="space-y-2.5 text-sm lg:text-xs">
            {/* Phone numbers */}
            {institution.contact.phones.length > 0 ? (
              institution.contact.phones.map((phone) => (
                <div
                  key={phone}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70"
                >
                  <a
                    href={`tel:${phone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-2 font-semibold text-slate-800 hover:text-teal-700 dark:text-slate-100 dark:hover:text-teal-400"
                    dir="ltr"
                  >
                    <Phone className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                    <span>{phone}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyPhone(phone)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    {copiedPhone === phone ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-700 dark:text-emerald-400">
                          {t.copied}
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>{t.copy}</span>
                      </>
                    )}
                  </button>
                </div>
              ))
            ) : (
              <div className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                {t.noDirectPhone}
              </div>
            )}

            {/* Email */}
            {institution.contact.email && (
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <a
                  href={`mailto:${institution.contact.email}`}
                  className="hover:text-teal-700 hover:underline dark:hover:text-teal-400"
                  dir="ltr"
                >
                  {institution.contact.email}
                </a>
              </div>
            )}

            {/* Website */}
            {institution.contact.website && (
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <a
                  href={institution.contact.website}
                  target="_blank"
                  rel="noreferrer"
                  className="truncate font-medium text-teal-700 hover:underline dark:text-teal-400"
                  dir="ltr"
                >
                  {institution.contact.website.replace(/^https?:\/\//, '')}
                </a>
              </div>
            )}

            {/* Address & Exact Coordinates Pin Link */}
            <div className="flex items-start justify-between gap-2 text-slate-600 dark:text-slate-300">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>{institution.contact.address[language]}</span>
              </div>
              <a
                href={getGoogleMapsCoordinatesUrl(institution)}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-[11px] font-medium text-teal-700 hover:underline dark:text-teal-400"
                dir="ltr"
              >
                {institution.coordinates.lat.toFixed(4)},{' '}
                {institution.coordinates.lng.toFixed(4)}
              </a>
            </div>

            {/* Office Hours */}
            {institution.contact.officeHours && (
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>{institution.contact.officeHours[language]}</span>
              </div>
            )}
          </div>
        </section>

        {/* Student Rating (1–5 ★) + Optional Short Comment */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100 lg:text-sm">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span>{t.studentReviews}</span>
              {institution.reviewCount > 0 && (
                <span className="text-sm font-semibold text-amber-700 dark:text-amber-300 lg:text-xs">
                  ({institution.rating.toFixed(1)} • {institution.reviewCount})
                </span>
              )}
            </h2>

            {dbConnected && (
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 lg:px-2 lg:py-1 lg:text-[11px]"
                title={t.refreshReviews}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 lg:h-3 lg:w-3 ${refreshing ? 'animate-spin' : ''}`}
                />
                <span>{t.refreshReviews}</span>
              </button>
            )}
          </div>

          {!dbConnected ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/80 p-3 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300 lg:text-xs">
              {t.dbNotConnectedNotice}
            </div>
          ) : (
            <div className="space-y-3">
              <form
                onSubmit={handleSubmit}
                className="space-y-2.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-200 lg:text-xs">
                    {userRating !== null
                      ? `${t.yourRatingSaved}: ${userRating} ★`
                      : t.rateThisCampus}
                  </span>

                  <div
                    className="flex items-center gap-1.5 lg:gap-1"
                    onMouseLeave={() => setHoveredStar(0)}
                    role="group"
                    aria-label={t.rateThisCampus}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        disabled={submitting || userRating !== null}
                        onMouseEnter={() => {
                          if (userRating === null) setHoveredStar(star);
                        }}
                        onClick={() => void handleStarClick(star)}
                        className="rounded-md p-1 transition hover:scale-110 disabled:cursor-default disabled:hover:scale-100 lg:p-0.5"
                        aria-label={`${star} stars`}
                      >
                        <Star
                          className={`h-6 w-6 transition lg:h-5 lg:w-5 ${
                            star <= displayStars
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {!authUser && userRating === null && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-200/80 bg-white px-3 py-2 text-xs text-slate-600 dark:border-teal-900/70 dark:bg-slate-900 dark:text-slate-300">
                    <span>{t.gmailRequiredHint}</span>
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => void triggerGmailPopup()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      <span>{signingIn ? t.signingIn : t.signInWithGmail}</span>
                    </button>
                  </div>
                )}

                {authUser && (
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 lg:text-[11px]">
                    <span>
                      {t.signedInAs}{' '}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {authUser.displayName}
                      </strong>
                    </span>
                    <div className="flex items-center gap-2">
                      {(userRating !== null || myExistingReview) && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleDeleteMyReview()}
                          className="inline-flex items-center gap-1 font-medium text-rose-600 hover:underline dark:text-rose-400"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>{t.deleteReview}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="font-medium text-slate-500 hover:underline dark:text-slate-400"
                      >
                        {t.signOut}
                      </button>
                    </div>
                  </div>
                )}

                {authUser && userRating === null && (
                  <>
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      placeholder={t.commentPlaceholder}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 lg:px-2.5 lg:py-1.5 lg:text-xs"
                    />

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={40}
                        value={authorName}
                        onChange={(e) => setAuthorName(e.target.value)}
                        placeholder={authUser.displayName}
                        className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 lg:px-2.5 lg:py-1.5 lg:text-xs"
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50 lg:px-3 lg:py-1.5 lg:text-xs"
                      >
                        <Send className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                        <span>{submitting ? t.submittingReview : t.submitReview}</span>
                      </button>
                    </div>
                  </>
                )}

                {ratingStatus === 'success' && (
                  <span className="block text-xs font-medium text-emerald-700 dark:text-emerald-400 lg:text-[11px]">
                    {t.ratingPosted}
                  </span>
                )}
                {ratingStatus === 'deleted' && (
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 lg:text-[11px]">
                    {t.reviewDeleted}
                  </span>
                )}
                {ratingStatus === 'error' && (
                  <span className="block text-xs font-medium text-rose-600 dark:text-rose-400 lg:text-[11px]">
                    {ratingErrorMsg || t.ratingError}
                  </span>
                )}
              </form>

              {commentedReviews.length > 0 && (
                <div className="space-y-2">
                  {commentedReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 space-y-1 dark:border-slate-800 dark:bg-slate-800/40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 lg:text-xs">
                          {rev.authorName || t.anonymousStudent}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-sm font-bold text-amber-700 dark:text-amber-300 lg:text-xs">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400 lg:h-3 lg:w-3" />
                          {rev.rating}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 lg:text-xs">
                        {rev.comment}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
