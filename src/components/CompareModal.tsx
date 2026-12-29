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
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onSelectInstitution: (inst: Institution) => void;
}

export function CompareModal({
  language,
  isOpen,
  onClose,
  items,
  onRemoveItem,
  onClearAll,
  onSelectInstitution,
}: CompareModalProps) {
  if (!isOpen) return null;
  const t = UI_TEXT[language];

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs dark:bg-black/65"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <GitCompareArrows className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {t.compareTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.clearCompare}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label={t.close}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="edu-scroll flex-1 overflow-auto p-5">
          {items.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              {t.compareEmpty}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="w-36 p-3 text-start font-semibold text-slate-500 dark:text-slate-400" />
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
                            className="text-start text-sm font-bold text-slate-900 hover:text-teal-700 dark:text-slate-100 dark:hover:text-teal-400"
                          >
                            {inst.name[language]}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(inst.id)}
                            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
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
                          {inst.fees.annualRangeUsd ||
                            (inst.fees.annualRangeSyp
                              ? localizeFeeRange(inst.fees.annualRangeSyp, language)
                              : inst.fees.summary[language])}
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
