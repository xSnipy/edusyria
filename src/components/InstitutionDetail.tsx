import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  GitCompareArrows,
  LocateFixed,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import { memo, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  FEE_TIER_LABELS,
  FUNDING_LABELS,
  GOVERNORATES,
  UI_TEXT,
  localizeFeeRange,
} from '../i18n/translations';
import type { AuthUser } from '../services/authService';
import {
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
import type { LegalTab } from './LegalModal';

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
  onOpenLegal: (tab: LegalTab) => void;
}

export const InstitutionDetail = memo(function InstitutionDetail({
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
  onOpenLegal,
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
  const [ratingStatus, setRatingStatus] = useState<
    'idle' | 'success' | 'deleted' | 'error'
  >('idle');
  const [ratingErrorMsg, setRatingErrorMsg] = useState('');

  const dbConnected = isDatabaseConfigured();

  const myExistingReview = useMemo(
    () =>
      authUser
        ? reviews.find((r) => r.authorUid === authUser.uid) ?? null
        : null,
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
      // Clipboard unavailable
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
      setRatingErrorMsg(err instanceof Error ? err.message : t.ratingError);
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
    .join(' · ');

  const displayStars = userRating ?? (hoveredStar || selectedStar);
  const commentedReviews = useMemo(
    () => reviews.filter((r) => Boolean(r.comment)),
    [reviews]
  );

  return (
    <div className="flex h-full flex-col bg-zinc-50/70 dark:bg-zinc-950">
      {/* Compact Single-Row Action Header */}
      <div className="flex shrink-0 items-center justify-between gap-1.5 border-b border-zinc-200/80 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950 sm:px-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
          title={t.backToList}
        >
          <BackIcon className="h-4 w-4" />
          <span className="hidden sm:inline">{t.backToList}</span>
          <span className="sm:hidden">{language === 'ar' ? 'رجوع' : 'Back'}</span>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onZoomToPin}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 sm:px-2.5"
            title={t.zoomOnMap}
          >
            <LocateFixed className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            <span className="hidden sm:inline">{t.zoomOnMap}</span>
            <span className="sm:hidden">{language === 'ar' ? 'خريطة' : 'Map'}</span>
          </button>

          <a
            href={getGoogleMapsDirectionsUrl(institution, language)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700"
            title={t.openInGoogleMaps}
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>{t.directions}</span>
          </a>

          <button
            type="button"
            onClick={() => onToggleCompare(institution.id)}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
              isCompared
                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-teal-600 dark:bg-teal-600'
                : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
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
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            title={isAdmin ? t.editCampus : t.suggestEdit}
            aria-label={isAdmin ? t.editCampus : t.suggestEdit}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(institution.id)}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
              isFavorite
                ? 'border-teal-600/40 bg-teal-50 text-teal-700 dark:border-teal-500/40 dark:bg-teal-950/60 dark:text-teal-300'
                : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50 hover:text-teal-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:hover:text-teal-400'
            }`}
            title={isFavorite ? t.saved : t.save}
            aria-label={isFavorite ? t.saved : t.save}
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

      {/* Scrollable Body — Clean Framed Cards on Soft Canvas */}
      <div className="edu-scroll flex-1 space-y-3 overflow-y-auto p-3.5 pb-8 sm:p-4 lg:pb-5">
        {/* Hero Card */}
        <section className="space-y-3 rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <div className="flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  isPrivate ? 'bg-sky-600' : 'bg-teal-600'
                }`}
              />
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                {FUNDING_LABELS[institution.fundingType][language]}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {t.founded} {institution.foundedYear}
              </span>
            </div>

            {institution.reviewCount > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 tabular-nums font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {institution.rating.toFixed(1)}
                <span className="font-normal text-zinc-500 dark:text-zinc-400">
                  ({institution.reviewCount})
                </span>
              </span>
            ) : (
              <span className="text-zinc-400 dark:text-zinc-500">
                {t.noReviewsYet}
              </span>
            )}
          </div>

          <div>
            <h1 className="text-xl font-bold leading-snug tracking-tight text-zinc-950 dark:text-white">
              {institution.name[language]}
            </h1>
            <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400 lg:text-xs">
              {language === 'en' ? institution.name.ar : institution.name.en}
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 dark:text-zinc-300 lg:text-xs">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
            <span>
              {institution.city[language]} ·{' '}
              {GOVERNORATES[institution.governorate][language]}
            </span>
          </div>

          <p className="text-[15px] leading-relaxed text-zinc-700 dark:text-zinc-300 lg:text-sm">
            {institution.briefing[language]}
          </p>

          {institution.highlights.length > 0 && (
            <ul className="space-y-1 border-s-2 border-teal-600/70 ps-3 text-sm text-zinc-600 dark:text-zinc-300 lg:text-xs">
              {institution.highlights.map((h, i) => (
                <li key={i}>{h[language]}</li>
              ))}
            </ul>
          )}

          {siblingCampuses.length > 0 && (
            <div className="border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <div className="mb-2 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                {t.otherCampuses}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {siblingCampuses.map((sibling) => (
                  <button
                    key={sibling.id}
                    type="button"
                    onClick={() => onSelectInstitution(sibling)}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:border-zinc-900 hover:bg-zinc-900 hover:text-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:border-teal-600 dark:hover:bg-teal-600 lg:text-[11px]"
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

        {/* Quick Specs */}
        <section className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-zinc-200/85 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)] dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              {t.languages}
            </div>
            <p className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100 lg:text-xs">
              {langLabels}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200/85 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)] dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              {t.feesOverview}
            </div>
            <p className="mt-1 text-sm font-semibold text-teal-700 dark:text-teal-400 lg:text-xs">
              {FEE_TIER_LABELS[institution.fees.tier][language]}
            </p>
          </div>
        </section>

        {/* Tuition & Fees */}
        <section className="space-y-2.5 rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-100">
              {t.feesOverview}
            </h2>
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {institution.fees.summary[language]}
            </span>
          </div>

          {(institution.fees.annualRangeSyp ||
            institution.fees.annualRangeUsd) && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {institution.fees.annualRangeSyp && (
                <div className="rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-800/70">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 lg:text-[11px]">
                    {t.feesSyp}
                  </div>
                  <div
                    className="mt-0.5 tabular-nums text-sm font-semibold text-zinc-900 dark:text-zinc-100 lg:text-xs"
                    dir="auto"
                  >
                    {localizeFeeRange(institution.fees.annualRangeSyp, language)}
                  </div>
                </div>
              )}
              {institution.fees.annualRangeUsd && (
                <div className="rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-800/70">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 lg:text-[11px]">
                    {t.feesUsd}
                  </div>
                  <div
                    className="mt-0.5 tabular-nums text-sm font-semibold text-zinc-900 dark:text-zinc-100 lg:text-xs"
                    dir="auto"
                  >
                    {localizeFeeRange(institution.fees.annualRangeUsd, language)}
                  </div>
                </div>
              )}
            </div>
          )}

          <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300 lg:text-xs">
            {institution.fees.notes[language]}
          </p>

          <p className="text-xs text-zinc-400 dark:text-zinc-500 lg:text-[11px]">
            {institution.dataStatus === 'official-info'
              ? t.dataNoteOfficial
              : t.dataNoteEstimated}{' '}
            ·{' '}
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="font-medium text-teal-700 hover:underline dark:text-teal-400"
            >
              {t.termsOfUse}
            </button>
          </p>
        </section>

        {/* Admission */}
        <section className="space-y-1.5 rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-100">
            {t.admissionReq}
          </h2>
          <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300 lg:text-xs">
            {institution.admissionNote[language]}
          </p>
        </section>

        {/* Majors & Faculties */}
        <section className="space-y-3 rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-100">
            {t.majorsOffered}{' '}
            <span className="tabular-nums font-normal text-zinc-400">
              ({institution.majorsOrTracks.length})
            </span>
          </h2>

          {institution.majorsOrTracks.length > 4 && (
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={majorSearch}
                onChange={(e) => setMajorSearch(e.target.value)}
                placeholder={t.searchMajors}
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-1.5 pe-3 ps-8 text-base text-zinc-900 placeholder:text-zinc-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 lg:text-xs"
              />
            </div>
          )}

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {filteredMajors.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 lg:text-xs">
                    {item.name[language]}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 lg:text-[11px]">
                    {item.degreeOrStage[language]}
                  </div>
                </div>
                {item.durationYears && (
                  <span className="shrink-0 rounded-md bg-zinc-100 px-2 py-0.5 tabular-nums text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300 lg:text-[11px]">
                    {item.durationYears} {t.durationYears}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Facilities */}
        {institution.facilities.length > 0 && (
          <section className="space-y-2 rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-100">
              {t.facilities}
            </h2>
            <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300 lg:text-xs">
              {institution.facilities.map((fac) => fac[language]).join(' · ')}
            </p>
          </section>
        )}

        {/* Contact Details */}
        <section className="space-y-2.5 rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-100">
            {t.contactDetails}
          </h2>

          <div className="space-y-2 text-sm lg:text-xs">
            {institution.contact.phones.length > 0 ? (
              institution.contact.phones.map((phone) => (
                <div
                  key={phone}
                  className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-800/70"
                >
                  <a
                    href={`tel:${phone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-2 font-semibold tabular-nums text-zinc-800 hover:text-teal-700 dark:text-zinc-100 dark:hover:text-teal-400"
                    dir="ltr"
                  >
                    <Phone className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                    <span>{phone}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyPhone(phone)}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 lg:text-[11px]"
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
              <p className="rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-500 dark:bg-zinc-800/70 dark:text-zinc-400">
                {t.noDirectPhone}
              </p>
            )}

            {institution.contact.email && (
              <div className="text-zinc-700 dark:text-zinc-300">
                <a
                  href={`mailto:${institution.contact.email}`}
                  className="hover:text-teal-700 hover:underline dark:hover:text-teal-400"
                  dir="ltr"
                >
                  {institution.contact.email}
                </a>
              </div>
            )}

            {institution.contact.website && (
              <div>
                <a
                  href={institution.contact.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-teal-700 hover:underline dark:text-teal-400"
                  dir="ltr"
                >
                  <span>
                    {institution.contact.website.replace(/^https?:\/\//, '')}
                  </span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 text-zinc-600 dark:text-zinc-300">
              <span>{institution.contact.address[language]}</span>
              <a
                href={getGoogleMapsDirectionsUrl(institution, language)}
                target="_blank"
                rel="noopener noreferrer"
                title={t.openInGoogleMaps}
                aria-label={t.openInGoogleMaps}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-teal-600 transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-teal-400 dark:hover:bg-zinc-800"
              >
                <MapPin className="h-3.5 w-3.5" />
              </a>
            </div>

            {institution.contact.officeHours && (
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                {institution.contact.officeHours[language]}
              </div>
            )}
          </div>
        </section>

        {/* Student Ratings & Comments */}
        <section className="space-y-3 rounded-xl border border-zinc-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-950 dark:text-zinc-100">
              <span>{t.studentReviews}</span>
              {institution.reviewCount > 0 && (
                <span className="tabular-nums text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  {institution.rating.toFixed(1)} · {institution.reviewCount}
                </span>
              )}
            </h2>

            {dbConnected && (
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 lg:text-[11px]"
                title={t.refreshReviews}
              >
                <RefreshCw
                  className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`}
                />
                <span>{t.refreshReviews}</span>
              </button>
            )}
          </div>

          {!dbConnected ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {t.dbNotConnectedNotice}
            </p>
          ) : (
            <div className="space-y-3">
              <form
                onSubmit={handleSubmit}
                className="space-y-2.5 rounded-xl bg-zinc-50 p-3 dark:bg-zinc-800/60"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200 lg:text-xs">
                    {userRating !== null
                      ? `${t.yourRatingSaved}: ${userRating} ★`
                      : t.rateThisCampus}
                  </span>

                  <div
                    className="flex items-center gap-1"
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
                              : 'text-zinc-300 dark:text-zinc-600'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {authUser && (
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400 lg:text-[11px]">
                    <span>
                      {t.signedInAs}{' '}
                      <strong className="text-zinc-800 dark:text-zinc-200">
                        {authUser.displayName}
                      </strong>
                    </span>
                    <div className="flex items-center gap-2.5">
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
                        className="font-medium text-zinc-500 hover:underline dark:text-zinc-400"
                      >
                        {t.signOut}
                      </button>
                    </div>
                  </div>
                )}

                {userRating === null && (
                  <>
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={commentInput}
                      onFocus={(e) => {
                        if (!authUser) {
                          e.currentTarget.blur();
                          void triggerGmailPopup();
                        }
                      }}
                      onChange={(e) => setCommentInput(e.target.value)}
                      placeholder={t.commentPlaceholder}
                      className="min-h-[60px] max-h-40 w-full resize-none rounded-lg border border-zinc-200 bg-white px-3 py-2 text-base text-zinc-900 placeholder:text-zinc-400 focus:border-teal-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 lg:min-h-[54px] lg:px-2.5 lg:py-1.5 lg:text-xs"
                    />

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={40}
                        value={authorName}
                        onFocus={(e) => {
                          if (!authUser) {
                            e.currentTarget.blur();
                            void triggerGmailPopup();
                          }
                        }}
                        onChange={(e) => setAuthorName(e.target.value)}
                        placeholder={authUser?.displayName || t.yourNameOptional}
                        className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-base text-zinc-900 placeholder:text-zinc-400 focus:border-teal-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 lg:px-2.5 lg:py-1.5 lg:text-xs"
                      />
                      <button
                        type="submit"
                        disabled={submitting || signingIn}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500 lg:px-3 lg:py-1.5 lg:text-xs"
                      >
                        <Send className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                        <span>
                          {signingIn
                            ? t.signingIn
                            : submitting
                              ? t.submittingReview
                              : t.submitReview}
                        </span>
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
                  <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-300 lg:text-[11px]">
                    {t.reviewDeleted}
                  </span>
                )}
                {ratingStatus === 'error' && (
                  <span className="block text-xs font-medium text-rose-600 dark:text-rose-400 lg:text-[11px]">
                    {ratingErrorMsg || t.ratingError}
                  </span>
                )}

                <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                  {t.reviewPrivacyHint}{' '}
                  <button
                    type="button"
                    onClick={() => onOpenLegal('privacy')}
                    className="font-medium text-teal-700 hover:underline dark:text-teal-400"
                  >
                    {t.privacyPolicy}
                  </button>
                </p>
              </form>

              {commentedReviews.length > 0 && (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {commentedReviews.map((rev) => (
                    <div key={rev.id} className="space-y-1 py-2.5 first:pt-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 lg:text-xs">
                          {rev.authorName || t.anonymousStudent}
                        </span>
                        <span className="inline-flex items-center gap-0.5 tabular-nums text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {rev.rating}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 lg:text-xs">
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
});
