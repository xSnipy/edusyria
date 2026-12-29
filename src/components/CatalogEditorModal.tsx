import {
  Check,
  CloudUpload,
  Inbox,
  LogIn,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  FEE_TIER_LABELS,
  GOVERNORATES,
  UI_TEXT,
} from '../i18n/translations';
import type { AuthUser } from '../services/authService';
import {
  deleteEditSuggestion,
  fetchEditSuggestions,
  saveCatalogToFirestore,
  submitEditSuggestion,
} from '../services/catalogService';
import type {
  FeeTier,
  FundingType,
  GovernorateId,
  Institution,
  Language,
} from '../types/institution';
import type { EditableSuggestionField, EditSuggestion } from '../types/review';

interface CatalogEditorModalProps {
  language: Language;
  mode: 'suggest' | 'admin';
  isOpen: boolean;
  onClose: () => void;
  catalogItems: Institution[];
  catalogSource: 'firestore' | 'seed';
  initialInstitutionId: string | null;
  authUser: AuthUser | null;
  onSignIn: () => Promise<AuthUser | null>;
  onCatalogUpdated: (nextItems: Institution[]) => void;
}

export function CatalogEditorModal({
  language,
  mode,
  isOpen,
  onClose,
  catalogItems,
  catalogSource,
  initialInstitutionId,
  authUser,
  onSignIn,
  onCatalogUpdated,
}: CatalogEditorModalProps) {
  const t = UI_TEXT[language];

  // Community Suggestion Form State
  const [suggestField, setSuggestField] =
    useState<EditableSuggestionField>('briefing_ar');
  const [suggestValue, setSuggestValue] = useState('');
  const [suggestNote, setSuggestNote] = useState('');
  const [suggestBusy, setSuggestBusy] = useState(false);
  const [suggestStatus, setSuggestStatus] = useState<'idle' | 'ok' | 'err'>('idle');
  const [suggestErr, setSuggestErr] = useState('');

  // Admin Panel State
  const [adminTab, setAdminTab] = useState<'editor' | 'suggestions'>('editor');
  const [selectedEditId, setSelectedEditId] = useState<string>(
    () => initialInstitutionId ?? catalogItems[0]?.id ?? ''
  );
  const [draft, setDraft] = useState<Institution | null>(() => {
    const id = initialInstitutionId ?? catalogItems[0]?.id ?? '';
    const found = catalogItems.find((i) => i.id === id) ?? null;
    return found ? structuredClone(found) : null;
  });
  const [savingCatalog, setSavingCatalog] = useState(false);
  const [adminMsg, setAdminMsg] = useState('');
  const [adminErr, setAdminErr] = useState('');
  const [suggestions, setSuggestions] = useState<EditSuggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  const targetInst =
    catalogItems.find((i) => i.id === (initialInstitutionId ?? selectedEditId)) ??
    catalogItems[0] ??
    null;

  const handleSelectCampusForEdit = (id: string) => {
    setSelectedEditId(id);
    const found = catalogItems.find((i) => i.id === id) ?? null;
    setDraft(found ? structuredClone(found) : null);
    setAdminMsg('');
    setAdminErr('');
  };

  const handleOpenSuggestionsTab = async () => {
    setAdminTab('suggestions');
    if (!authUser) return;
    setLoadingSuggestions(true);
    setAdminErr('');
    try {
      const list = await fetchEditSuggestions();
      setSuggestions(list);
    } catch (err) {
      setAdminErr(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoadingSuggestions(false);
    }
  };

  if (!isOpen) return null;

  const handleSubmitSuggestion = async (e: FormEvent) => {
    e.preventDefault();
    if (!targetInst) return;
    setSuggestBusy(true);
    setSuggestStatus('idle');
    setSuggestErr('');
    try {
      const user = authUser ?? (await onSignIn());
      if (!user) {
        setSuggestBusy(false);
        return;
      }
      await submitEditSuggestion(
        {
          institutionId: targetInst.id,
          institutionName: targetInst.name[language],
          field: suggestField,
          suggestedValue: suggestValue,
          note: suggestNote,
        },
        user
      );
      setSuggestValue('');
      setSuggestNote('');
      setSuggestStatus('ok');
    } catch (err) {
      setSuggestStatus('err');
      setSuggestErr(err instanceof Error ? err.message : 'Could not send');
    } finally {
      setSuggestBusy(false);
    }
  };

  const handlePublishCatalog = async () => {
    if (!authUser || savingCatalog) return;
    setSavingCatalog(true);
    setAdminMsg('');
    setAdminErr('');
    try {
      await saveCatalogToFirestore(catalogItems, authUser.email);
      onCatalogUpdated(catalogItems);
      setAdminMsg(t.savedToFirestore);
    } catch (err) {
      setAdminErr(err instanceof Error ? err.message : 'Failed to publish');
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleSaveDraftCampus = async (e: FormEvent) => {
    e.preventDefault();
    if (!authUser || !draft || savingCatalog) return;
    setSavingCatalog(true);
    setAdminMsg('');
    setAdminErr('');
    try {
      const exists = catalogItems.some((item) => item.id === draft.id);
      const nextItems = exists
        ? catalogItems.map((item) => (item.id === draft.id ? draft : item))
        : [draft, ...catalogItems];
      await saveCatalogToFirestore(nextItems, authUser.email);
      onCatalogUpdated(nextItems);
      setAdminMsg(t.savedToFirestore);
    } catch (err) {
      setAdminErr(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleCreateBlankCampus = () => {
    const slug = `uni-custom-${Date.now().toString().slice(-6)}`;
    const blank: Institution = {
      id: slug,
      slug,
      category: 'university',
      fundingType: 'private',
      name: { en: 'New University', ar: 'جامعة جديدة' },
      city: { en: 'Damascus', ar: 'دمشق' },
      governorate: 'damascus',
      coordinates: { lat: 33.5138, lng: 36.2765 },
      rating: 0,
      reviewCount: 0,
      foundedYear: 2025,
      briefing: { en: 'Description in English...', ar: 'نبذة عن الجامعة...' },
      highlights: [],
      languages: ['ar', 'en'],
      fees: {
        tier: 'medium',
        summary: { en: 'Private tuition', ar: 'أقساط سنوية' },
        annualRangeUsd: '$1,500 – $3,000',
        notes: { en: '', ar: '' },
      },
      admissionNote: { en: '', ar: '' },
      majorsOrTracks: [
        {
          name: { en: 'Computer Engineering', ar: 'الهندسة المعلوماتية' },
          degreeOrStage: { en: 'Bachelor', ar: 'إجازة جامعية' },
          durationYears: 5,
        },
      ],
      facilities: [],
      contact: {
        phones: [],
        address: { en: 'Damascus, Syria', ar: 'دمشق، سوريا' },
      },
      dataStatus: 'official-info',
    };
    setDraft(blank);
  };

  const handleDismissSuggestion = async (id: string) => {
    try {
      await deleteEditSuggestion(id);
      setSuggestions((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setAdminErr(err instanceof Error ? err.message : 'Failed to remove');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Pencil className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {mode === 'admin' ? t.adminPanel : t.suggestEditTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label={t.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* SUGGEST MODE */}
        {mode === 'suggest' && targetInst && (
          <form
            onSubmit={handleSubmitSuggestion}
            className="edu-scroll flex-1 space-y-4 overflow-y-auto p-5"
          >
            <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 dark:bg-slate-800/70 dark:text-slate-100">
              {targetInst.name[language]}
            </div>

            {!authUser && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/70 p-3 text-xs text-teal-900 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200">
                <span>{t.gmailRequiredHint}</span>
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 font-semibold text-white hover:bg-teal-700"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {t.signInWithGmail}
                </button>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.suggestFieldLabel}
              </label>
              <select
                value={suggestField}
                onChange={(e) =>
                  setSuggestField(e.target.value as EditableSuggestionField)
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="briefing_ar">{t.fieldBriefingAr}</option>
                <option value="briefing_en">{t.fieldBriefingEn}</option>
                <option value="fees">{t.fieldFees}</option>
                <option value="admission">{t.fieldAdmission}</option>
                <option value="contact">{t.fieldContact}</option>
                <option value="majors">{t.fieldMajors}</option>
                <option value="other">{t.fieldOther}</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.suggestValueLabel}
              </label>
              <textarea
                rows={4}
                required
                maxLength={600}
                value={suggestValue}
                onChange={(e) => setSuggestValue(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.suggestNoteLabel}
              </label>
              <input
                type="text"
                maxLength={300}
                value={suggestNote}
                onChange={(e) => setSuggestNote(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            {suggestStatus === 'ok' && (
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {t.suggestionSent}
              </p>
            )}
            {suggestStatus === 'err' && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {suggestErr}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {t.close}
              </button>
              <button
                type="submit"
                disabled={suggestBusy}
                className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                {suggestBusy ? t.saving : t.submitSuggestion}
              </button>
            </div>
          </form>
        )}

        {/* ADMIN MODE */}
        {mode === 'admin' && (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Catalog Source Status & Publish Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {catalogSource === 'firestore'
                  ? t.catalogLiveFirestore
                  : t.catalogUsingSeed}
              </div>
              <button
                type="button"
                onClick={() => void handlePublishCatalog()}
                disabled={savingCatalog}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                <CloudUpload className="h-3.5 w-3.5" />
                <span>{savingCatalog ? t.saving : t.publishCatalog}</span>
              </button>
            </div>

            {/* Admin Sub-tabs */}
            <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-2 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setAdminTab('editor')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  adminTab === 'editor'
                    ? 'bg-slate-900 text-white dark:bg-teal-600'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {t.editCampus}
              </button>
              <button
                type="button"
                onClick={() => void handleOpenSuggestionsTab()}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  adminTab === 'suggestions'
                    ? 'bg-slate-900 text-white dark:bg-teal-600'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Inbox className="h-3.5 w-3.5" />
                <span>{t.pendingSuggestions}</span>
              </button>
              {adminMsg && (
                <span className="ms-auto inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <Check className="h-3.5 w-3.5" />
                  {adminMsg}
                </span>
              )}
              {adminErr && (
                <span className="ms-auto text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {adminErr}
                </span>
              )}
            </div>

            {/* Editor Tab */}
            {adminTab === 'editor' && (
              <form
                onSubmit={handleSaveDraftCampus}
                className="edu-scroll flex-1 space-y-4 overflow-y-auto p-5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedEditId}
                    onChange={(e) => handleSelectCampusForEdit(e.target.value)}
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {catalogItems.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name[language]} ({c.id})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleCreateBlankCampus}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>+ New</span>
                  </button>
                </div>

                {draft && (
                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Name (EN)
                        </span>
                        <input
                          type="text"
                          value={draft.name.en}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              name: { ...draft.name, en: e.target.value },
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Name (AR)
                        </span>
                        <input
                          type="text"
                          dir="rtl"
                          value={draft.name.ar}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              name: { ...draft.name, ar: e.target.value },
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Type
                        </span>
                        <select
                          value={draft.fundingType}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              fundingType: e.target.value as FundingType,
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value="public">Public</option>
                          <option value="private">Private</option>
                          <option value="virtual">Virtual</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Governorate
                        </span>
                        <select
                          value={draft.governorate}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              governorate: e.target.value as GovernorateId,
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                        >
                          {(Object.keys(GOVERNORATES) as GovernorateId[]).map((g) => (
                            <option key={g} value={g}>
                              {GOVERNORATES[g][language]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Fee Tier
                        </span>
                        <select
                          value={draft.fees.tier}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              fees: {
                                ...draft.fees,
                                tier: e.target.value as FeeTier,
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                        >
                          {(Object.keys(FEE_TIER_LABELS) as FeeTier[]).map((tier) => (
                            <option key={tier} value={tier}>
                              {FEE_TIER_LABELS[tier][language]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Founded
                        </span>
                        <input
                          type="number"
                          value={draft.foundedYear}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              foundedYear: Number(e.target.value) || 2000,
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Briefing (EN)
                        </span>
                        <textarea
                          rows={3}
                          value={draft.briefing.en}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              briefing: { ...draft.briefing, en: e.target.value },
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Briefing (AR)
                        </span>
                        <textarea
                          rows={3}
                          dir="rtl"
                          value={draft.briefing.ar}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              briefing: { ...draft.briefing, ar: e.target.value },
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Phones (comma separated)
                        </span>
                        <input
                          type="text"
                          value={draft.contact.phones.join(', ')}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              contact: {
                                ...draft.contact,
                                phones: e.target.value
                                  .split(',')
                                  .map((p) => p.trim())
                                  .filter(Boolean),
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Website
                        </span>
                        <input
                          type="text"
                          value={draft.contact.website ?? ''}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              contact: {
                                ...draft.contact,
                                website: e.target.value.trim() || undefined,
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Tuition Notes (EN)
                        </span>
                        <textarea
                          rows={2}
                          value={draft.fees.notes.en}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              fees: {
                                ...draft.fees,
                                notes: { ...draft.fees.notes, en: e.target.value },
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Tuition Notes (AR)
                        </span>
                        <textarea
                          rows={2}
                          dir="rtl"
                          value={draft.fees.notes.ar}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              fees: {
                                ...draft.fees,
                                notes: { ...draft.fees.notes, ar: e.target.value },
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Admission Note (EN)
                        </span>
                        <textarea
                          rows={2}
                          value={draft.admissionNote.en}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              admissionNote: {
                                ...draft.admissionNote,
                                en: e.target.value,
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Admission Note (AR)
                        </span>
                        <textarea
                          rows={2}
                          dir="rtl"
                          value={draft.admissionNote.ar}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              admissionNote: {
                                ...draft.admissionNote,
                                ar: e.target.value,
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                        />
                      </label>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={onClose}
                        className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {t.close}
                      </button>
                      <button
                        type="submit"
                        disabled={savingCatalog}
                        className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                      >
                        {savingCatalog ? t.saving : t.saveCampus}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            )}

            {/* Suggestions Queue Tab */}
            {adminTab === 'suggestions' && (
              <div className="edu-scroll flex-1 space-y-3 overflow-y-auto p-5">
                {loadingSuggestions ? (
                  <p className="text-xs text-slate-500">Loading...</p>
                ) : suggestions.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.noSuggestions}</p>
                ) : (
                  suggestions.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl border border-slate-200 p-3.5 space-y-2 dark:border-slate-800"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {s.institutionName} •{' '}
                          <span className="text-teal-700 dark:text-teal-400">
                            {s.field}
                          </span>
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {s.authorName} ({s.authorEmail})
                        </span>
                      </div>
                      <p className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-800 dark:bg-slate-800/70 dark:text-slate-200">
                        {s.suggestedValue}
                      </p>
                      {s.note && (
                        <p className="text-[11px] text-slate-500">{s.note}</p>
                      )}
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectCampusForEdit(s.institutionId);
                            setAdminTab('editor');
                          }}
                          className="rounded-lg bg-teal-600 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-700"
                        >
                          {t.applyEdit}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDismissSuggestion(s.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>{t.dismiss}</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
