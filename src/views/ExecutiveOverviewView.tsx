import { useMemo } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Building2,
  Globe2,
  Info,
  Store,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { CleanedDatasetBundle, NavTab } from '../types/data';
import { KpiCard } from '../components/KpiCard';
import { VersionBadge } from '../components/VersionBadge';
import { combineProvincialData } from '../utils/csvCleaner';
import {
  formatAxisTick,
  formatCompactCurrency,
  formatInteger,
  formatPercent,
  formatRatio,
} from '../utils/formatters';

interface ExecutiveOverviewViewProps {
  datasets: CleanedDatasetBundle;
  onNavigate: (tab: NavTab) => void;
}

interface AnnualTradeRow {
  year: number;
  version: string;
  isProvisional: boolean;
  exportUsd: number;
  importUsd: number;
  balanceUsd: number;
  volumeUsd: number;
  coverageRatio: number;
  monthsCount: number;
}

export function ExecutiveOverviewView({
  datasets,
  onNavigate,
}: ExecutiveOverviewViewProps) {
  const { enterprises, markets, trade } = datasets;

  const totalEnterprises = useMemo(
    () => enterprises.rows.reduce((sum, r) => sum + r.number_of_enterprises, 0),
    [enterprises.rows]
  );

  const totalMarkets = useMemo(
    () => markets.rows.reduce((sum, r) => sum + r.total_amount_of_market, 0),
    [markets.rows]
  );

  const combinedProvinces = useMemo(
    () => combineProvincialData(enterprises.rows, markets.rows),
    [enterprises.rows, markets.rows]
  );

  const topProvince = combinedProvinces[0];

  const annualTrade = useMemo<AnnualTradeRow[]>(() => {
    const byYear = new Map<
      number,
      {
        exportUsd: number;
        importUsd: number;
        balanceUsd: number;
        volumeUsd: number;
        version: string;
        months: Set<number>;
      }
    >();

    for (const row of trade.rows) {
      const existing = byYear.get(row.ref_year) ?? {
        exportUsd: 0,
        importUsd: 0,
        balanceUsd: 0,
        volumeUsd: 0,
        version: row.version,
        months: new Set<number>(),
      };
      existing.exportUsd += row.export_usd;
      existing.importUsd += row.import_usd;
      existing.balanceUsd += row.trade_balance_usd;
      existing.volumeUsd += row.trade_volume_usd;
      existing.months.add(row.ref_month);
      byYear.set(row.ref_year, existing);
    }

    return Array.from(byYear.entries())
      .sort(([a], [b]) => a - b)
      .map(([year, agg]) => ({
        year,
        version: agg.version,
        isProvisional: agg.version.toLowerCase().startsWith('prov'),
        exportUsd: agg.exportUsd,
        importUsd: agg.importUsd,
        balanceUsd: agg.balanceUsd,
        volumeUsd: agg.volumeUsd,
        coverageRatio: agg.importUsd > 0 ? agg.exportUsd / agg.importUsd : 0,
        monthsCount: agg.months.size,
      }));
  }, [trade.rows]);

  const cumulativeVolumeUsd = useMemo(
    () => annualTrade.reduce((sum, y) => sum + y.volumeUsd, 0),
    [annualTrade]
  );

  const latestAnnual = annualTrade[annualTrade.length - 1];
  const latestFinalAnnual = useMemo(
    () => [...annualTrade].reverse().find((y) => !y.isProvisional),
    [annualTrade]
  );

  const finalYears = annualTrade.filter((y) => !y.isProvisional).map((y) => y.year);
  const provisionalYears = annualTrade.filter((y) => y.isProvisional).map((y) => y.year);

  const yearSpanLabel =
    annualTrade.length > 0
      ? `${annualTrade[0].year}–${annualTrade[annualTrade.length - 1].year}`
      : '2021–2025';

  const isLatestBalancePositive = (latestAnnual?.balanceUsd ?? 0) >= 0;

  return (
    <div className="space-y-6">
      {/* Top 4 Executive KPI Cards */}
      <section
        aria-label="Key performance indicators"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <KpiCard
          label="Total Enterprises (2024)"
          value={formatInteger(totalEnterprises)}
          accent="navy"
          icon={<Building2 className="w-4 h-4" />}
          sublabel={
            topProvince
              ? `${topProvince.capital_province_en} holds ${formatPercent(topProvince.enterpriseSharePct)} of national total`
              : '2024 cross-sectional registry'
          }
          secondaryDetail={`${enterprises.audit.distinctProvinces ?? 0}/25 provinces validated`}
          footerAction={
            <button
              type="button"
              onClick={() => onNavigate('provincial')}
              className="text-[#0F2942] font-semibold hover:text-[#0D9488] transition-colors inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <span>Inspect</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          }
        />

        <KpiCard
          label="Total Markets (2024)"
          value={formatInteger(totalMarkets)}
          accent="navy"
          icon={<Store className="w-4 h-4" />}
          sublabel={
            totalMarkets > 0
              ? `National avg: ${(totalEnterprises / totalMarkets).toFixed(1)} enterprises per market`
              : '2024 municipal market inventory'
          }
          secondaryDetail={`${markets.audit.distinctProvinces ?? 0}/25 provinces validated`}
          footerAction={
            <button
              type="button"
              onClick={() => onNavigate('provincial')}
              className="text-[#0F2942] font-semibold hover:text-[#0D9488] transition-colors inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <span>Compare</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          }
        />

        <KpiCard
          label={`Cumulative Trade Volume (${yearSpanLabel})`}
          value={formatCompactCurrency(cumulativeVolumeUsd, 'USD')}
          accent="teal"
          icon={<Globe2 className="w-4 h-4" />}
          sublabel={
            provisionalYears.length > 0
              ? `Includes Provisional years (${provisionalYears.join(', ')})`
              : 'All included years Finalized'
          }
          versionBadge={provisionalYears.length > 0 ? 'Provisional' : 'Final'}
          secondaryDetail={`${trade.audit.distinctMonths ?? 0} mos · Excl. non-monetary gold`}
          footerAction={
            <button
              type="button"
              onClick={() => onNavigate('trade')}
              className="text-teal-700 font-semibold hover:text-teal-900 transition-colors inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <span>Explore Trade</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          }
        />

        <KpiCard
          label={
            latestAnnual
              ? `Latest Annual Trade Balance (${latestAnnual.year})`
              : 'Latest Annual Trade Balance'
          }
          value={
            latestAnnual
              ? formatCompactCurrency(latestAnnual.balanceUsd, 'USD', { signed: true })
              : '—'
          }
          accent={isLatestBalancePositive ? 'emerald' : 'coral'}
          tone={
            latestAnnual
              ? isLatestBalancePositive
                ? 'surplus'
                : 'deficit'
              : 'default'
          }
          icon={
            isLatestBalancePositive ? (
              <TrendingUp className="w-4 h-4" />
            ) : (
              <TrendingDown className="w-4 h-4" />
            )
          }
          versionBadge={latestAnnual?.version}
          sublabel={
            latestAnnual
              ? `Exports ${formatCompactCurrency(latestAnnual.exportUsd, 'USD')} vs. Imports ${formatCompactCurrency(latestAnnual.importUsd, 'USD')}`
              : 'No trade data loaded'
          }
          secondaryDetail={
            latestFinalAnnual && latestFinalAnnual.year !== latestAnnual?.year
              ? `${latestFinalAnnual.year} Final: ${formatCompactCurrency(latestFinalAnnual.balanceUsd, 'USD', { signed: true })}`
              : `Coverage: ${formatRatio(latestAnnual?.coverageRatio ?? 0)}`
          }
          footerAction={
            <button
              type="button"
              onClick={() => onNavigate('trade')}
              className="text-[#0F2942] font-semibold hover:text-[#0D9488] transition-colors inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <span>Explore Trade</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          }
        />
      </section>

      {/* Methodology & Governance Banner (Crisp 2-Column Grid) */}
      <section
        aria-label="Methodology and scope notice"
        className="bg-white border border-slate-200 rounded-lg p-5 hover:shadow-sm transition-shadow"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Temporal Alignment & GDCE Non-Monetary Gold Scope */}
          <div className="lg:col-span-7 flex items-start gap-3">
            <div className="w-8 h-8 rounded-md bg-slate-100 text-[#0F2942] flex items-center justify-center shrink-0 mt-0.5">
              <Info className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-[#0F2942]">
                Dataset Scope &amp; Statistical Methodology
              </h2>
              <p className="text-[13px] text-slate-600 leading-relaxed">
                <strong className="font-semibold text-slate-800">Temporal Alignment:</strong>{' '}
                Enterprises and Markets are <strong>2024 cross-sectional snapshots</strong> across Cambodia&apos;s 25 capital and provincial divisions, whereas International Trade is a <strong>longitudinal monthly series (Jan 2021 – Dec 2025)</strong> with 21 partner rows per month (Top 20 partners + &ldquo;Other countries&rdquo;).
              </p>
              <p className="text-[13px] text-slate-600 leading-relaxed">
                <strong className="font-semibold text-slate-800">GDCE Scope:</strong>{' '}
                All merchandise trade values <strong>exclude non-monetary gold</strong>. Official release versions are strictly preserved across every visual, filter, and calculation.
              </p>
            </div>
          </div>

          {/* Right Column: Release Version Governance */}
          <div className="lg:col-span-5 pt-4 lg:pt-0 lg:pl-6 border-t lg:border-t-0 lg:border-l border-slate-200 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Release Version Governance
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5 text-xs">
              <div className="flex items-center justify-between gap-3 bg-emerald-50/50 border border-emerald-200/70 rounded-md px-3 py-2">
                <VersionBadge version="Final" size="sm" />
                <span className="font-mono tabular-nums font-semibold text-slate-800">
                  {finalYears.length > 0 ? finalYears.join(', ') : 'None'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 bg-amber-50/60 border border-amber-200/80 rounded-md px-3 py-2">
                <VersionBadge version="Provisional" size="sm" />
                <span className="font-mono tabular-nums font-semibold text-slate-800">
                  {provisionalYears.length > 0 ? provisionalYears.join(', ') : 'None'}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              Provisional years are visually distinguished with striped/dashed chart styling and amber markers.
            </p>
          </div>
        </div>
      </section>

      {/* Annual Trade Performance Arc & Annual Trade Ledger */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Annual Exports vs Imports vs Balance Chart */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 hover:shadow-sm transition-shadow flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F2942]">
                Annual Merchandise Trade Trajectory ({yearSpanLabel})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Exports (Teal) vs. Imports (Deep Navy) &amp; Net Trade Balance (Coral) · Striped amber-bordered bars denote Provisional releases
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('trade')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2942] hover:text-[#0D9488] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Monthly Explorer</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Colorblind-Safe Legend */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 pt-3 pb-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-[#0D9488]" />
              Exports (Final)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-[#0D9488]/30 border border-dashed border-amber-600" />
              Exports (Provisional)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-[#1E3A8A]" />
              Imports (Final)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-[#1E3A8A]/30 border border-dashed border-amber-600" />
              Imports (Provisional)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-0.5 bg-[#E11D48]" />
              Net Trade Balance
            </span>
          </div>

          <div className="h-76 w-full mt-2 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={annualTrade}
                margin={{ top: 14, right: 16, left: 6, bottom: 6 }}
              >
                <defs>
                  <pattern
                    id="provisionalTealStripe"
                    width="6"
                    height="6"
                    patternTransform="rotate(45 0 0)"
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width="6" height="6" fill="#CCFBF1" />
                    <line x1="0" y1="0" x2="0" y2="6" stroke="#0D9488" strokeWidth="2.5" strokeOpacity="0.65" />
                  </pattern>
                  <pattern
                    id="provisionalNavyStripe"
                    width="6"
                    height="6"
                    patternTransform="rotate(45 0 0)"
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width="6" height="6" fill="#DBEAFE" />
                    <line x1="0" y1="0" x2="0" y2="6" stroke="#1E3A8A" strokeWidth="2.5" strokeOpacity="0.65" />
                  </pattern>
                </defs>

                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="year"
                  tick={{ fill: '#334155', fontSize: 12, fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                  tickFormatter={(yr) => {
                    const row = annualTrade.find((r) => r.year === yr);
                    return row?.isProvisional ? `${yr} (P)` : String(yr);
                  }}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatAxisTick(v, 'USD')}
                  width={64}
                />
                <ReferenceLine y={0} stroke="#94a3b8" strokeWidth={1} />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload as AnnualTradeRow;
                    return (
                      <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-md text-xs space-y-1.5 min-w-[230px]">
                        <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-100">
                          <span className="font-display font-semibold text-sm text-[#0F2942]">
                            {item.year} ({item.monthsCount} mos)
                          </span>
                          <VersionBadge version={item.version} size="sm" />
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="inline-flex items-center gap-1.5 text-slate-600">
                            <span className="w-2 h-2 rounded-xs bg-[#0D9488]" />
                            Exports
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-slate-900">
                            {formatCompactCurrency(item.exportUsd, 'USD')}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="inline-flex items-center gap-1.5 text-slate-600">
                            <span className="w-2 h-2 rounded-xs bg-[#1E3A8A]" />
                            Imports
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-slate-900">
                            {formatCompactCurrency(item.importUsd, 'USD')}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 pt-1.5 border-t border-slate-100">
                          <span className="text-slate-600 font-medium">Net Trade Balance</span>
                          <span
                            className={`font-mono tabular-nums font-bold ${
                              item.balanceUsd >= 0 ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {formatCompactCurrency(item.balanceUsd, 'USD', { signed: true })}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Total Volume</span>
                          <span className="font-mono tabular-nums text-slate-700">
                            {formatCompactCurrency(item.volumeUsd, 'USD')}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Exp/Imp Coverage</span>
                          <span className="font-mono tabular-nums text-slate-700">
                            {formatRatio(item.coverageRatio)}
                          </span>
                        </div>
                      </div>
                    );
                  }}
                />

                <Bar dataKey="exportUsd" name="Exports" radius={[4, 4, 0, 0]} maxBarSize={32}>
                  {annualTrade.map((entry) => (
                    <Cell
                      key={`exp-${entry.year}`}
                      fill={entry.isProvisional ? 'url(#provisionalTealStripe)' : '#0D9488'}
                      stroke={entry.isProvisional ? '#D97706' : '#0D9488'}
                      strokeWidth={entry.isProvisional ? 1.5 : 0}
                      strokeDasharray={entry.isProvisional ? '4 2' : undefined}
                    />
                  ))}
                </Bar>

                <Bar dataKey="importUsd" name="Imports" radius={[4, 4, 0, 0]} maxBarSize={32}>
                  {annualTrade.map((entry) => (
                    <Cell
                      key={`imp-${entry.year}`}
                      fill={entry.isProvisional ? 'url(#provisionalNavyStripe)' : '#1E3A8A'}
                      stroke={entry.isProvisional ? '#D97706' : '#1E3A8A'}
                      strokeWidth={entry.isProvisional ? 1.5 : 0}
                      strokeDasharray={entry.isProvisional ? '4 2' : undefined}
                    />
                  ))}
                </Bar>

                <Line
                  type="monotone"
                  dataKey="balanceUsd"
                  name="Net Trade Balance"
                  stroke="#E11D48"
                  strokeWidth={2.5}
                  dot={{ r: 4.5, fill: '#E11D48', strokeWidth: 2, stroke: '#ffffff' }}
                  activeDot={{ r: 6, fill: '#E11D48', strokeWidth: 2, stroke: '#ffffff' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            (P) denotes Provisional GDCE release. All trade figures exclude non-monetary gold.
          </p>
        </div>

        {/* Right: Annual Trade Ledger Table */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 hover:shadow-sm transition-shadow flex flex-col justify-between">
          <div>
            <div className="pb-4 border-b border-slate-100">
              <h2 className="text-[15px] font-semibold text-[#0F2942]">
                Annual Trade Ledger (USD)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                All partners including &ldquo;Other countries&rdquo; · Excludes non-monetary gold
              </p>
            </div>

            <div className="overflow-x-auto mt-2">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                    <th className="py-2.5 pr-2">Year</th>
                    <th className="py-2.5 px-2">Version</th>
                    <th className="py-2.5 px-2 text-right">Volume</th>
                    <th className="py-2.5 px-2 text-right">Balance</th>
                    <th className="py-2.5 pl-2 text-right">Exp/Imp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {annualTrade.map((row) => {
                    const isDeficit = row.balanceUsd < -1e-9;
                    return (
                      <tr
                        key={row.year}
                        className={`transition-colors ${
                          row.isProvisional
                            ? 'bg-amber-50/25 hover:bg-amber-50/60'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 pr-2 font-mono tabular-nums font-semibold text-slate-900">
                          {row.year}
                        </td>
                        <td className="py-3 px-2">
                          <VersionBadge version={row.version} size="sm" showIcon={false} />
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-800">
                          {formatCompactCurrency(row.volumeUsd, 'USD')}
                        </td>
                        <td
                          className={`py-3 px-2 text-right font-mono tabular-nums font-semibold ${
                            isDeficit ? 'text-rose-600' : 'text-emerald-700'
                          }`}
                        >
                          {formatCompactCurrency(row.balanceUsd, 'USD', { signed: true })}
                        </td>
                        <td className="py-3 pl-2 text-right font-mono tabular-nums text-slate-600">
                          {formatRatio(row.coverageRatio)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Arithmetic checks:{' '}
              <strong className="font-mono tabular-nums text-slate-800">
                {trade.arithmetic.exactBothMatches.toLocaleString()}/
                {trade.arithmetic.totalRowsChecked.toLocaleString()} exact
              </strong>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="text-[#0F2942] font-semibold hover:text-[#0D9488] transition-colors inline-flex items-center gap-1 cursor-pointer"
            >
              <span>View Audit</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Top 5 Provincial Hubs Snapshot */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 hover:shadow-sm transition-shadow">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-[15px] font-semibold text-[#0F2942]">
              Top 5 Provincial Commercial Hubs (2024 Snapshot)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ranked by registered enterprises across Cambodia&apos;s 25 capital &amp; provincial jurisdictions
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('provincial')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2942] hover:text-[#0D9488] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Explore All 25 Provinces</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-x-auto mt-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 pr-3 w-14">Rank</th>
                <th className="py-2.5 px-3">Capital / Province</th>
                <th className="py-2.5 px-3 text-right">Enterprises (2024)</th>
                <th className="py-2.5 px-3 text-right">Ent. Share %</th>
                <th className="py-2.5 px-3 text-right">Markets (2024)</th>
                <th className="py-2.5 pl-3 text-right">Mkt. Share %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {combinedProvinces.slice(0, 5).map((prov) => (
                <tr key={prov.capital_province_en} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 pr-3">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 font-mono tabular-nums text-[11px] font-semibold text-slate-700">
                      {prov.enterpriseRank}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-semibold text-slate-900 leading-snug">
                      {prov.capital_province_en}
                    </div>
                    <div className="font-khmer text-xs text-slate-500">
                      {prov.capital_province_kh}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#0F2942]">
                    {formatInteger(prov.number_of_enterprises)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                    {formatPercent(prov.enterpriseSharePct)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-teal-700">
                    {formatInteger(prov.total_amount_of_market)}
                  </td>
                  <td className="py-3 pl-3 text-right font-mono tabular-nums text-slate-600">
                    {formatPercent(prov.marketSharePct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
