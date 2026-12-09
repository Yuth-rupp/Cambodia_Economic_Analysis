import { CheckCircle2, Database, Menu, Upload } from 'lucide-react';
import { CleanedDatasetBundle, NavTab } from '../types/data';

interface TopBarProps {
  activeTab: NavTab;
  datasets: CleanedDatasetBundle;
  onOpenUploadModal: () => void;
  onOpenMobileNav: () => void;
}

const VIEW_TITLES: Record<NavTab, string> = {
  overview: 'Executive Overview',
  trade: 'International Trade (2021–2025)',
  provincial: 'Provincial Business & Markets (2024)',
  audit: 'Data Quality & Validation Audit',
};

export function TopBar({
  activeTab,
  datasets,
  onOpenUploadModal,
  onOpenMobileNav,
}: TopBarProps) {
  const uploadedCount = [
    datasets.enterprises.audit.sourceType,
    datasets.markets.audit.sourceType,
    datasets.trade.audit.sourceType,
  ].filter((t) => t === 'uploaded').length;

  const isAllUploaded = uploadedCount === 3;
  const isPartialUploaded = uploadedCount > 0 && uploadedCount < 3;

  const totalBlankDropped =
    datasets.enterprises.audit.blankRowsRemoved +
    datasets.markets.audit.blankRowsRemoved +
    datasets.trade.audit.blankRowsRemoved;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-[#0F2942] hover:bg-slate-100 rounded-md shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0 flex items-center gap-3">
          <h1 className="font-display font-semibold text-base sm:text-lg text-[#0F2942] truncate">
            {VIEW_TITLES[activeTab]}
          </h1>

          {/* Dataset Status Pill Badge */}
          <div className="hidden md:inline-flex items-center gap-2 shrink-0">
            {isAllUploaded ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>Uploaded CSVs Active (3/3)</span>
              </span>
            ) : isPartialUploaded ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>Uploaded CSVs Active ({uploadedCount}/3)</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
                <Database className="w-3 h-3 text-slate-500 shrink-0" aria-hidden="true" />
                <span>Sample Reference Mode (3/3)</span>
              </span>
            )}

            {totalBlankDropped > 0 && (
              <span className="hidden xl:inline text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap">
                {totalBlankDropped} blank rows cleaned
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenUploadModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-[13px] font-medium text-white bg-[#0F2942] hover:bg-[#193d5e] rounded-md shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Upload / Replace CSVs</span>
        </button>
      </div>
    </header>
  );
}
