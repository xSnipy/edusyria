import { GitCompareArrows, MapPin, Star, Trash2, X } from 'lucide-react';
import {
  FEE_TIER_LABELS,
  FUNDING_LABELS,
  GOVERNORATES,
  UI_TEXT,
  localizeFeeRange,
} from '../i18n/translations';
import type { Institution, Language } from '../types/institution';

interface CompareModalProps {
  language: Language;
  isOpen: boolean;
  onClose: () => void;
  items: Institution[];
  allInstitutions: Institution[];
  onAddItem: (id: string) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onSelectInstitution: (inst: Institution) => void;
}

const MAX_COMPARE_ITEMS = 4;

export function CompareModal({
  language,
  isOpen,
  onClose,
  items,
  allInstitutions,
  onAddItem,
  onRemoveItem,
  onClearAll,
  onSelectInstitution,
}: CompareModalProps) {
  if (!isOpen) return null;
  const t = UI_TEXT[language];
  const selectedSet = new Set(items.map((item) => item.id));
  const availableToAdd = allInstitutions.filter((inst) => !selectedSet.has(inst.id));

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-zinc-950/60 p-4 dark:bg-black/75"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl transform-gpu dark:border-zinc-800 dark:bg-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <GitCompareArrows className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
              {t.compareTitle}
            </h2>
            <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 tabular-nums text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {items.length}/{MAX_COMPARE_ITEMS}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {items.length < MAX_COMPARE_ITEMS && availableToAdd.length > 0 && (
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) onAddItem(e.target.value);
                }}
                aria-label={t.addUniToCompare}
                className="max-w-[230px] rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 focus:border-teal-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="">{t.addUniToCompare}</option>
                {availableToAdd.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name[language]}
                  </option>
                ))}
              </select>
            )}

            {items.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-rose-400 dark:hover:bg-rose-950/50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.clearCompare}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              aria-label={t.close}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="edu-scroll flex-1 overflow-auto p-5">
          {items.length === 0 ? (
            <div className="py-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
              {t.compareEmpty}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-start text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800">
                    <th className="w-36 p-3 text-start font-medium text-zinc-500 dark:text-zinc-400" />
                    {items.map((inst) => (
                      <th
                        key={inst.id}
                        className="min-w-[200px] p-3 text-start align-top"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectInstitution(inst);
                              onClose();
                            }}
                            className="text-start text-sm font-semibold text-zinc-950 hover:text-teal-700 dark:text-zinc-100 dark:hover:text-teal-400"
                          >
                            {inst.name[language]}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(inst.id)}
                            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-rose-600 dark:hover:bg-zinc-800 dark:hover:text-rose-400"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  <tr>
                    <td className="p-3 font-semibold text-slate-500 dark:text-slate-400">
                      {t.location}
                    </td>
                    {items.map((inst) => (
                      <td key={inst.id} className="p-3 text-slate-800 dark:text-slate-200">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                          {GOVERNORATES[inst.governorate][language]} •{' '}
                          {inst.city[language]}
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-500 dark:text-slate-400">
                      {t.fundingType}
                    </td>
                    {items.map((inst) => (
                      <td
                        key={inst.id}
                        className="p-3 font-medium text-slate-800 dark:text-slate-200"
                      >
                        {FUNDING_LABELS[inst.fundingType][language]}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-500 dark:text-slate-400">
                      {t.ratingLabel}
                    </td>
                    {items.map((inst) => (
                      <td key={inst.id} className="p-3">
                        {inst.reviewCount > 0 ? (
                          <span className="inline-flex items-center gap-1 font-bold text-amber-800 dark:text-amber-300">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {inst.rating.toFixed(1)} ({inst.reviewCount})
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">
                            {t.noReviewsYet}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-500 dark:text-slate-400">
                      {t.feesOverview}
                    </td>
                    {items.map((inst) => (
                      <td key={inst.id} className="p-3 space-y-1">
                        <div className="font-semibold text-teal-800 dark:text-teal-300">
                          {FEE_TIER_LABELS[inst.fees.tier][language]}
                        </div>
                        <div className="text-slate-600 dark:text-slate-300" dir="auto">
                          {inst.fees.annualRangeSyp
                            ? localizeFeeRange(inst.fees.annualRangeSyp, language)
                            : inst.fees.annualRangeUsd
                              ? localizeFeeRange(inst.fees.annualRangeUsd, language)
                              : inst.fees.summary[language]}
                        </div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-500 dark:text-slate-400">
                      {t.founded}
                    </td>
                    {items.map((inst) => (
                      <td key={inst.id} className="p-3 text-slate-800 dark:text-slate-200">
                        {inst.foundedYear}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-500 dark:text-slate-400">
                      {t.majorsOffered}
                    </td>
                    {items.map((inst) => (
                      <td key={inst.id} className="p-3">
                        <div className="flex flex-wrap gap-1">
                          {inst.majorsOrTracks.slice(0, 5).map((m, idx) => (
                            <span
                              key={idx}
                              className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            >
                              {m.name[language]}
                            </span>
                          ))}
                        </div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-500 dark:text-slate-400">
                      {t.admissionReq}
                    </td>
                    {items.map((inst) => (
                      <td
                        key={inst.id}
                        className="p-3 leading-relaxed text-slate-600 dark:text-slate-300"
                      >
                        {inst.admissionNote[language]}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
