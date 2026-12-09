import {
  BarChart3,
  Building2,
  ClipboardCheck,
  LayoutDashboard,
  X,
} from 'lucide-react';
import { CleanedDatasetBundle, NavTab } from '../types/data';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  datasets: CleanedDatasetBundle;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  meta: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    id: 'overview',
    label: 'Executive Overview',
    meta: 'KPIs & Scope',
    icon: LayoutDashboard,
  },
  {
    id: 'trade',
    label: 'International Trade',
    meta: '2021–2025 Monthly',
    icon: BarChart3,
  },
  {
    id: 'provincial',
    label: 'Provincial Business',
    meta: '2024 · 25 Provinces',
    icon: Building2,
  },
  {
    id: 'audit',
    label: 'Data Quality Audit',
    meta: 'Cleaning & Math',
    icon: ClipboardCheck,
  },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  datasets,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const totalIssues =
    datasets.enterprises.audit.errors.length +
    datasets.markets.audit.errors.length +
    datasets.trade.audit.errors.length;

  const totalWarnings =
    datasets.enterprises.audit.warnings.length +
    datasets.markets.audit.warnings.length +
    datasets.trade.audit.warnings.length;

  const datasetLedger = [
    {
      name: 'Enterprises 2024',
      audit: datasets.enterprises.audit,
      metric: `${datasets.enterprises.rows.length} prov.`,
    },
    {
      name: 'Markets 2024',
      audit: datasets.markets.audit,
      metric: `${datasets.markets.rows.length} prov.`,
    },
    {
      name: 'Trade 2021–2025',
      audit: datasets.trade.audit,
      metric: `${datasets.trade.rows.length.toLocaleString()} rows`,
    },
  ];

  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      {/* Brand Lockup */}
      <div className="px-5 py-5 border-b border-slate-200 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#0F2942] text-white flex items-center justify-center font-display font-bold text-xs tracking-tight shrink-0 shadow-xs">
              KH
            </div>
            <div className="min-w-0">
              <span className="font-display font-bold text-[15px] text-[#0F2942] leading-tight block truncate">
                Cambodia Analytics
              </span>
              <span className="text-[11px] text-slate-500 leading-tight block mt-0.5 truncate">
                Economic &amp; Trade · Project 01
              </span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-800 rounded hover:bg-slate-100"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Views */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 rounded-md text-left transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#0F2942]/[0.07] text-[#0F2942]'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-[#0F2942]'
              }`}
            >
              {/* Sleek Left Accent Bar on Active Item */}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#0D9488]"
                />
              )}

              <div
                className={`w-7 h-7 rounded flex items-center justify-center shrink-0 transition-colors ${
                  isActive
                    ? 'bg-[#0F2942] text-white'
                    : 'bg-slate-100 text-slate-500 group-hover:text-[#0F2942]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              </div>

              <div className="min-w-0 flex-1">
                <div
                  className={`text-[13px] leading-tight truncate ${
                    isActive ? 'font-semibold text-[#0F2942]' : 'font-medium text-slate-700'
                  }`}
                >
                  {item.label}
                </div>
                <div className="text-[11px] mt-0.5 truncate text-slate-500">
                  {item.meta}
                </div>
              </div>

              {item.id === 'audit' && (totalIssues > 0 || totalWarnings > 0) && (
                <span
                  className={`text-[11px] font-mono tabular-nums font-medium px-1.5 py-0.5 rounded-full shrink-0 ${
                    totalIssues > 0
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {totalIssues > 0 ? totalIssues : totalWarnings}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active Datasets Ledger */}
      <div className="px-4 py-4 border-t border-slate-200 bg-slate-50/80 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Loaded Datasets
          </p>
          <span className="text-[11px] font-mono tabular-nums text-slate-500">
            {datasetLedger.filter((d) => d.audit.sourceType === 'uploaded').length}/3 CSV
          </span>
        </div>

        <div className="space-y-2 text-xs">
          {datasetLedger.map((ds) => {
            const isUploaded = ds.audit.sourceType === 'uploaded';
            return (
              <div
                key={ds.name}
                className="flex items-center justify-between gap-2 text-slate-700"
                title={`${ds.audit.activeFilename} (${isUploaded ? 'Uploaded CSV' : 'Sample Reference'})`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isUploaded ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium text-[12px] text-slate-700">
                    {ds.name}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                  {ds.metric}
                </span>
              </div>
            );
          })}
        </div>

        <div className="pt-2.5 border-t border-slate-200/80 text-[11px] text-slate-500 leading-relaxed">
          Source: Cambodia DataEF · GDCE
          <br />
          Trade excludes non-monetary gold
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
