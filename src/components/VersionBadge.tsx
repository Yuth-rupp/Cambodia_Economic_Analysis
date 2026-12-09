import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { DataVersion } from '../types/data';

interface VersionBadgeProps {
  version: DataVersion;
  size?: 'sm' | 'md';
  showIcon?: boolean;
}

export function VersionBadge({ version, size = 'sm', showIcon = true }: VersionBadgeProps) {
  const isProvisional = version.toLowerCase().startsWith('prov');
  const label = isProvisional ? 'Provisional' : version || 'Final';

  const baseClasses =
    size === 'sm'
      ? 'inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap shrink-0'
      : 'inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded border whitespace-nowrap shrink-0';

  if (isProvisional) {
    return (
      <span
        className={`${baseClasses} bg-amber-50 text-amber-800 border-amber-300/80`}
        title="Provisional customs release — subject to revision"
      >
        {showIcon && <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" aria-hidden="true" />}
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span
      className={`${baseClasses} bg-emerald-50 text-emerald-800 border-emerald-200`}
      title="Finalized official statistical release"
    >
      {showIcon && <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}
