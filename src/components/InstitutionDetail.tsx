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
  Mail,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Star,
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
import {
  getGoogleMapsCoordinatesUrl,
  getGoogleMapsDirectionsUrl,
  getSiblingCampuses,
} from '../services/institutionService';
import {
  ReviewValidationError,
  fetchInstitutionReviews,
  isDatabaseConfigured,
  submitInstitutionReview,
} from '../services/reviewService';
import type { Institution, Language } from '../types/institution';
import type { StudentReview } from '../types/review';

interface InstitutionDetailProps {
  language: Language;
  institution: Institution;
  onBack: () => void;
  onZoomToPin: () => void;
  onSelectInstitution: (inst: Institution) => void;
  onReviewSubmitted: () => void;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  isCompared: boolean;
  onToggleCompare: (id: string) => void;
}

export function InstitutionDetail({
  language,
  institution,
  onBack,
  onZoomToPin,
  onSelectInstitution,
  onReviewSubmitted,
  isFavorite,
  onToggleFavorite,
  isCompared,
  onToggleCompare,
}: InstitutionDetailProps) {
  const t = UI_TEXT[language];
  const [majorSearch, setMajorSearch] = useState('');
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [authorName, setAuthorName] = useState('');
  const [majorName, setMajorName] = useState('');
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewStatus, setReviewStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [reviewErrorMsg, setReviewErrorMsg] = useState('');
  const [reviewStarFilter, setReviewStarFilter] = useState<'all' | '5' | '4' | '3' | 'low'>('all');
  const [reviewSort, setReviewSort] = useState<'newest' | 'highest' | 'lowest'>('newest');
  const dbConnected = isDatabaseConfigured();
  const [reviews, setReviews] = useState<StudentReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(dbConnected);

  const visibleReviews = useMemo(() => {
    const filtered = reviews.filter((r) => {
      if (reviewStarFilter === 'all') return true;
      if (reviewStarFilter === 'low') return r.rating <= 2;
      return r.rating === Number(reviewStarFilter);
    });
    return [...filtered].sort((a, b) => {
      if (reviewSort === 'highest') return b.rating - a.rating;
      if (reviewSort === 'lowest') return a.rating - b.rating;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [reviews, reviewStarFilter, reviewSort]);

  const handleRefreshReviews = async () => {
    if (!dbConnected || loadingReviews) return;
    setLoadingReviews(true);
    try {
      const list = await fetchInstitutionReviews(institution.id, true);
      setReviews(list);
      onReviewSubmitted();
    } catch {
      // keep existing cached reviews
    } finally {
      setLoadingReviews(false);
    }
  };

  useEffect(() => {
    if (!dbConnected) return;
    let cancelled = false;
    fetchInstitutionReviews(institution.id)
      .then((list) => {
        if (!cancelled) setReviews(list);
      })
      .catch(() => {
        if (!cancelled) setReviews([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingReviews(false);
      });
    return () => {
      cancelled = true;
    };
  }, [institution.id, dbConnected]);

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!dbConnected || submitting) return;
    setSubmitting(true);
    setReviewStatus('idle');
    setReviewErrorMsg('');
    try {
      const created = await submitInstitutionReview({
        institutionId: institution.id,
        authorName,
        majorName,
        rating: ratingInput,
        comment: commentInput,
      });
      setReviews((prev) => [created, ...prev]);
      setAuthorName('');
      setMajorName('');
      setCommentInput('');
      setRatingInput(5);
      setReviewStatus('success');
      onReviewSubmitted();
    } catch (err) {
      setReviewStatus('error');
      if (err instanceof ReviewValidationError) {
        const map: Record<string, string> = {
          'links-blocked': t.reviewErrLinks,
          'spam-pattern': t.reviewErrSpam,
          profanity: t.reviewErrProfanity,
          'cooldown-global': t.reviewErrCooldownGlobal,
          'cooldown-campus': t.reviewErrCooldownCampus,
        };
        setReviewErrorMsg(map[err.reason] ?? t.reviewError);
      } else {
        setReviewErrorMsg(t.reviewError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const BackIcon = language === 'ar' ? ArrowRight : ArrowLeft;
  const isPrivate = institution.fundingType === 'private';
  const siblingCampuses = useMemo(
    () => getSiblingCampuses(institution),
    [institution]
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

  const langLabels = institution.languages
    .map((code) =>
      code === 'ar' ? t.langAr : code === 'en' ? t.langEn : t.langFr
    )
    .join(' • ');

  return (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900">
      {/* Sticky Top Action Bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <BackIcon className="h-4 w-4" />
          <span>{t.backToList}</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onZoomToPin}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/60"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            <span>{t.zoomOnMap}</span>
          </button>

          <a
            href={getGoogleMapsDirectionsUrl(institution, language)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            title={t.openInGoogleMaps}
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>{t.directions}</span>
          </a>

          <button
            type="button"
            onClick={() => onToggleCompare(institution.id)}
            className={`inline-flex items-center justify-center rounded-lg border p-1.5 transition ${
              isCompared
                ? 'border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
            title={isCompared ? t.inCompare : t.addToCompare}
            aria-label={isCompared ? t.inCompare : t.addToCompare}
          >
            <GitCompareArrows className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(institution.id)}
            className={`inline-flex items-center justify-center rounded-lg border p-1.5 transition ${
              isFavorite
                ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-400'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
            title={isFavorite ? t.saved : t.save}
            aria-label={isFavorite ? t.saved : t.save}
          >
            <Heart
              className={`h-3.5 w-3.5 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="edu-scroll flex-1 overflow-y-auto p-4 pb-24 sm:p-5 sm:pb-24 lg:pb-5 space-y-5">
        {/* Hero Card */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                isPrivate
                  ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                  : 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
              }`}
            >
              {FUNDING_LABELS[institution.fundingType][language]}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {t.founded} {institution.foundedYear}
            </span>
          </div>

          <div>
            <h1 className="text-xl font-bold leading-snug text-slate-900 dark:text-slate-50">
              {institution.name[language]}
            </h1>
            <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              {language === 'en' ? institution.name.ar : institution.name.en}
            </p>
          </div>

          {/* Rating & City Strip */}
          <div className="flex flex-wrap items-center gap-3 pt-0.5">
            {institution.reviewCount > 0 ? (
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span>{institution.rating.toFixed(1)}</span>
                <span className="font-normal text-amber-700/80 dark:text-amber-300/80">
                  ({institution.reviewCount.toLocaleString()} {t.reviews})
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <Star className="h-3.5 w-3.5 text-slate-400" />
                <span>{t.noReviewsYet}</span>
              </div>
            )}

            <div className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              <MapPin className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <span>
                {institution.city[language]} •{' '}
                {GOVERNORATES[institution.governorate][language]}
              </span>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {institution.briefing[language]}
          </p>

          {/* Key Highlights */}
          {institution.highlights.length > 0 && (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-1.5 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Sparkles className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                <span>{t.highlights}</span>
              </div>
              <ul className="space-y-1">
                {institution.highlights.map((h, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500" />
                    <span>{h[language]}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Other Campuses / Colleges of the same University */}
          {siblingCampuses.length > 0 && (
            <div className="rounded-xl border border-teal-200/70 bg-teal-50/40 p-3 space-y-2 dark:border-teal-900/70 dark:bg-teal-950/30">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-900 dark:text-teal-300">
                <Building2 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                <span>{t.otherCampuses}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {siblingCampuses.map((sibling) => (
                  <button
                    key={sibling.id}
                    type="button"
                    onClick={() => onSelectInstitution(sibling)}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-800 transition hover:border-teal-600 hover:bg-teal-600 hover:text-white dark:border-teal-800 dark:bg-slate-900 dark:text-teal-300 dark:hover:bg-teal-600 dark:hover:text-white"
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
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              <Globe className="h-3.5 w-3.5" />
              <span>{t.languages}</span>
            </div>
            <p className="mt-1 text-xs font-semibold text-slate-800 dark:text-slate-100">
              {langLabels}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              <Wallet className="h-3.5 w-3.5" />
              <span>{t.feesOverview}</span>
            </div>
            <p className="mt-1 text-xs font-semibold text-teal-800 dark:text-teal-300">
              {FEE_TIER_LABELS[institution.fees.tier][language]}
            </p>
          </div>
        </section>

        {/* Tuition & Fees Breakdown */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              <Wallet className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <span>{t.feesOverview}</span>
            </h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {institution.fees.summary[language]}
            </span>
          </div>

          {(institution.fees.annualRangeSyp ||
            institution.fees.annualRangeUsd) && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {institution.fees.annualRangeSyp && (
                <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t.feesSyp}
                  </div>
                  <div
                    className="mt-0.5 text-xs font-bold text-slate-900 dark:text-slate-100"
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
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t.feesUsd}
                  </div>
                  <div
                    className="mt-0.5 text-xs font-bold text-slate-900 dark:text-slate-100"
                    dir="ltr"
                  >
                    {institution.fees.annualRangeUsd}
                  </div>
                </div>
              )}
            </div>
          )}

          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {institution.fees.notes[language]}
          </p>

          <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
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
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <GraduationCap className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <span>{t.admissionReq}</span>
          </h2>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            {institution.admissionNote[language]}
          </p>
        </section>

        {/* Majors Offered */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              <BookOpen className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <span>
                {t.majorsOffered} ({institution.majorsOrTracks.length})
              </span>
            </h2>
          </div>

          {institution.majorsOrTracks.length > 4 && (
            <div className="relative">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
              <input
                type="text"
                value={majorSearch}
                onChange={(e) => setMajorSearch(e.target.value)}
                placeholder={t.searchMajors}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pe-3 ps-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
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
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {item.name[language]}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {item.degreeOrStage[language]}
                  </div>
                </div>
                {item.durationYears && (
                  <span className="shrink-0 rounded-md border border-slate-200/80 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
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
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t.facilities}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {institution.facilities.map((fac, idx) => (
                <span
                  key={idx}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {fac[language]}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Contact Details */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Phone className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <span>{t.contactDetails}</span>
          </h2>

          <div className="space-y-2.5 text-xs">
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

        {/* Real Student Reviews */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              <MessageSquare className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <span>
                {t.studentReviews} ({reviews.length || institution.reviewCount})
              </span>
            </h2>
            {dbConnected && (
              <button
                type="button"
                onClick={handleRefreshReviews}
                disabled={loadingReviews}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                title={t.refreshReviews}
              >
                <RefreshCw
                  className={`h-3 w-3 ${loadingReviews ? 'animate-spin' : ''}`}
                />
                <span>{t.refreshReviews}</span>
              </button>
            )}
          </div>

          {!dbConnected ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
              {t.dbNotConnectedNotice}
            </div>
          ) : (
            <>
              <form
                onSubmit={handleReviewSubmit}
                className="space-y-2.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t.writeReview}
                  </span>
                  <div className="flex items-center gap-1" role="group" aria-label="Rating">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingInput(star)}
                        className="p-0.5"
                        aria-label={`${star} stars`}
                      >
                        <Star
                          className={`h-4 w-4 transition ${
                            star <= ratingInput
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder={t.yourName}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={majorName}
                    onChange={(e) => setMajorName(e.target.value)}
                    placeholder={t.yourMajor}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <textarea
                  required
                  minLength={5}
                  maxLength={800}
                  rows={2}
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder={t.yourComment}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />

                <div className="flex items-center justify-between gap-2">
                  {reviewStatus === 'success' && (
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      {t.reviewPosted}
                    </span>
                  )}
                  {reviewStatus === 'error' && (
                    <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                      {reviewErrorMsg || t.reviewError}
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="ms-auto inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
                  >
                    <Send className="h-3 w-3" />
                    <span>{submitting ? t.submittingReview : t.submitReview}</span>
                  </button>
                </div>
              </form>

              {loadingReviews ? (
                <p className="text-xs text-slate-400">Loading reviews...</p>
              ) : reviews.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.noReviewsYet}
                </p>
              ) : (
                <>
                  {/* Review Rating Filter & Sort */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-1">
                      {(
                        [
                          { id: 'all', label: t.reviewFilterAll },
                          { id: '5', label: '5★' },
                          { id: '4', label: '4★' },
                          { id: '3', label: '3★' },
                          { id: 'low', label: '1–2★' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setReviewStarFilter(opt.id)}
                          className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                            reviewStarFilter === opt.id
                              ? 'bg-slate-900 text-white dark:bg-teal-600'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <select
                      value={reviewSort}
                      onChange={(e) =>
                        setReviewSort(
                          e.target.value as 'newest' | 'highest' | 'lowest'
                        )
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <option value="newest">{t.reviewSortNewest}</option>
                      <option value="highest">{t.reviewSortHighest}</option>
                      <option value="lowest">{t.reviewSortLowest}</option>
                    </select>
                  </div>

                  {visibleReviews.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t.noMatchingReviews}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {visibleReviews.map((rev) => (
                        <div
                          key={rev.id}
                          className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 space-y-1 dark:border-slate-800 dark:bg-slate-800/40"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {rev.authorName}
                              {rev.majorName && (
                                <span className="ms-1.5 font-normal text-slate-500 dark:text-slate-400">
                                  • {rev.majorName}
                                </span>
                              )}
                            </div>
                            <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              {rev.rating}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            {rev.comment}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
