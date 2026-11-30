import React, {useEffect, useRef} from 'react';
import {AlertTriangle} from 'lucide-react';
import {
  ACTIVE_SEVERITY_ORDER,
  LeakSeverity,
  SEVERITY_LABELS,
  SEVERITY_ORDER,
} from '../types/leak';

export function getVisibleSeverityKeys(isAdmin: boolean): LeakSeverity[] {
  return isAdmin ? SEVERITY_ORDER : ACTIVE_SEVERITY_ORDER;
}

export function isAllSeveritiesSelected(
  selectedSeverities: LeakSeverity[],
  isAdmin: boolean
): boolean {
  const keys = getVisibleSeverityKeys(isAdmin);
  return keys.every((k) => selectedSeverities.includes(k));
}

export function formatSelectedSeveritiesLabel(
  selectedSeverities: LeakSeverity[],
  isAdmin: boolean
): string {
  const keys = getVisibleSeverityKeys(isAdmin);
  const active = keys.filter((k) => selectedSeverities.includes(k));
  if (active.length === keys.length) return 'ทั้งหมด';
  if (active.length === 0) return 'ไม่ได้เลือกรายการ';
  return active.map((k) => SEVERITY_LABELS[k]).join(', ');
}

interface SeverityCheckboxFilterProps {
  selectedSeverities: LeakSeverity[];
  isAdmin?: boolean;
  onChange: (next: LeakSeverity[]) => void;
  forceLight?: boolean;
  size?: 'sm' | 'md';
}

export const SeverityCheckboxFilter: React.FC<SeverityCheckboxFilterProps> = ({
  selectedSeverities,
  isAdmin = true,
  onChange,
  forceLight = false,
  size = 'md',
}) => {
  const allCheckboxRef = useRef<HTMLInputElement>(null);
  const visibleKeys = getVisibleSeverityKeys(isAdmin);
  const selectedVisibleCount = visibleKeys.filter((k) =>
    selectedSeverities.includes(k)
  ).length;
  const allSelected = selectedVisibleCount === visibleKeys.length;
  const isPartial =
    selectedVisibleCount > 0 && selectedVisibleCount < visibleKeys.length;

  useEffect(() => {
    if (allCheckboxRef.current) {
      allCheckboxRef.current.indeterminate = isPartial;
    }
  }, [isPartial]);

  const handleToggleAll = () => {
    if (allSelected) {
      onChange([]);
    } else {
      onChange([...SEVERITY_ORDER]);
    }
  };

  const handleToggleItem = (key: LeakSeverity) => {
    const exists = selectedSeverities.includes(key);
    const nextSet = new Set(selectedSeverities);
    if (exists) {
      nextSet.delete(key);
    } else {
      nextSet.add(key);
    }
    const ordered = SEVERITY_ORDER.filter((k) => nextSet.has(k));
    onChange(ordered);
  };

  const containerCls = forceLight
    ? 'flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit max-w-full border border-slate-200'
    : 'flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-xl w-fit max-w-full border border-slate-200/70 dark:border-slate-700/70';

  const padCls = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs';

  const getItemCls = (checked: boolean) => {
    if (forceLight) {
      return checked
        ? 'bg-white text-slate-900 border-slate-300 shadow-xs font-semibold'
        : 'bg-transparent text-slate-500 border-transparent hover:bg-white/70 hover:text-slate-800 font-medium';
    }
    return checked
      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white border-slate-200 dark:border-slate-600 shadow-xs font-semibold'
      : 'bg-transparent text-slate-600 dark:text-slate-400 border-transparent hover:bg-white/60 dark:hover:bg-slate-700/50 hover:text-slate-900 dark:hover:text-slate-200 font-medium';
  };

  return (
    <div
      className={containerCls}
      role="group"
      aria-label="ติ๊กเลือกระดับความเร่งด่วน"
    >
      <label
        className={`${padCls} rounded-lg border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer select-none ${getItemCls(
          allSelected
        )}`}
      >
        <input
          ref={allCheckboxRef}
          type="checkbox"
          checked={allSelected}
          onChange={handleToggleAll}
          className="w-3.5 h-3.5 rounded accent-[#0A4DA2] dark:accent-sky-400 cursor-pointer shrink-0"
        />
        <span>ทั้งหมด</span>
      </label>

      {visibleKeys.map((key) => {
        const checked = selectedSeverities.includes(key);
        return (
          <label
            key={key}
            className={`${padCls} rounded-lg border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer select-none ${getItemCls(
              checked
            )}`}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => handleToggleItem(key)}
              className="w-3.5 h-3.5 rounded accent-[#0A4DA2] dark:accent-sky-400 cursor-pointer shrink-0"
            />
            {key === 'low' && (
              <span className="w-2 h-2 rounded-full bg-yellow-500 shrink-0" />
            )}
            {key === 'moderate' && (
              <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
            )}
            {key === 'critical' && (
              <AlertTriangle
                className={`w-3.5 h-3.5 shrink-0 ${
                  forceLight
                    ? 'text-red-600'
                    : 'text-red-600 dark:text-red-400'
                }`}
              />
            )}
            {key === 'resolved' && (
              <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
            )}
            <span>{SEVERITY_LABELS[key]}</span>
          </label>
        );
      })}
    </div>
  );
};
