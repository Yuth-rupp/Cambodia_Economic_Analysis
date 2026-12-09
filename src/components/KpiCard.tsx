import { ReactNode } from 'react';
import { DataVersion } from '../types/data';
import { VersionBadge } from './VersionBadge';

export type KpiAccent = 'navy' | 'teal' | 'emerald' | 'coral';

interface KpiCardProps {
  label: string;
  value: string;
  sublabel?: string;
  secondaryDetail?: string;
  tone?: 'default' | 'surplus' | 'deficit' | 'warning';
  accent?: KpiAccent;
  icon?: ReactNode;
  versionBadge?: DataVersion;
  footerAction?: ReactNode;
}

const ACCENT_BAR_CLASS: Record<KpiAccent, string> = {
  navy: 'bg-[#0F2942]',
  teal: 'bg-[#0D9488]',
  emerald: 'bg-emerald-600',
  coral: 'bg-rose-600',
};

const ICON_BADGE_CLASS: Record<KpiAccent, string> = {
  navy: 'bg-[#0F2942]/8 text-[#0F2942]',
  teal: 'bg-teal-50 text-teal-700',
  emerald: 'bg-emerald-50 text-emerald-700',
  coral: 'bg-rose-50 text-rose-700',
};

export function KpiCard({
  label,
  value,
  sublabel,
  secondaryDetail,
  tone = 'default',
  accent = 'navy',
  icon,
  versionBadge,
  footerAction,
}: KpiCardProps) {
  const valueColorClass =
    tone === 'surplus'
      ? 'text-emerald-700'
      : tone === 'deficit'
      ? 'text-rose-600'
      : tone === 'warning'
      ? 'text-amber-700'
      : 'text-[#0F2942]';

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-sm transition-shadow flex flex-col justify-between">
      {/* Thin 3px semantic top accent bar */}
      <div className={`h-[3px] w-full ${ACCENT_BAR_CLASS[accent]}`} aria-hidden="true" />

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <p className="text-[13px] font-medium text-slate-600 leading-snug">{label}</p>
            {versionBadge && (
              <div>
                <VersionBadge version={versionBadge} size="sm" />
              </div>
            )}
          </div>
          {icon && (
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${ICON_BADGE_CLASS[accent]}`}
              aria-hidden="true"
            >
              {icon}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <p
            className={`text-2xl xl:text-[28px] font-bold tracking-tight font-mono tabular-nums leading-none ${valueColorClass}`}
          >
            {value}
          </p>
          {sublabel && (
            <p className="text-xs text-slate-500 leading-relaxed pt-1">{sublabel}</p>
          )}
        </div>

        {(secondaryDetail || footerAction) && (
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
            {secondaryDetail && (
              <span className="truncate font-mono tabular-nums text-[11px]">
                {secondaryDetail}
              </span>
            )}
            {footerAction}
          </div>
        )}
      </div>
    </div>
  );
}
