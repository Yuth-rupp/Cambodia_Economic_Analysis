import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
} from 'lucide-react';
import { CleanedDatasetBundle, DatasetAuditSummary, DatasetKey } from '../types/data';
import { VersionBadge } from '../components/VersionBadge';
import {
  downloadTextFile,
  escapeCsvField,
  formatExactCurrency,
  formatInteger,
} from '../utils/formatters';

interface DataQualityAuditViewProps {
  datasets: CleanedDatasetBundle;
}

type ArithmeticFilter = 'flagged' | 'all' | 'exact';

const PAGE_SIZE = 25;

export function DataQualityAuditView({ datasets }: DataQualityAuditViewProps) {
  const { enterprises, markets, trade } = datasets;
  const arithmetic = trade.arithmetic;

  const hasAnyFlagged =
    arithmetic.roundingDiffRows > 0 || arithmetic.materialMismatchRows > 0;

  const [arithFilter, setArithFilter] = useState<ArithmeticFilter>(
    hasAnyFlagged ? 'flagged' : 'all'
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  const auditCards: DatasetAuditSummary[] = [
    enterprises.audit,
    markets.audit,
    trade.audit,
  ];

  const filteredArithRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return arithmetic.rows.filter((r) => {
      if (arithFilter === 'flagged' && r.isExactUsd) return false;
      if (arithFilter === 'exact' && !r.isExactUsd) return false;
      if (q) {
        return (
          r.partner_country_en.toLowerCase().includes(q) ||
          r.periodKey.includes(q) ||
          String(r.sourceRowIndex).includes(q)
        );
      }
      return true;
    });
  }, [arithmetic.rows, arithFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredArithRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(
    () => filteredArithRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredArithRows, safePage]
  );

  const handleExportCleanedDataset = (key: DatasetKey) => {
    if (key === 'enterprises') {
      const header = 'capital_province_en,capital_province_kh,number_of_enterprises';
      const lines = enterprises.rows.map((r) =>
        [
          escapeCsvField(r.capital_province_en),
          escapeCsvField(r.capital_province_kh),
          r.number_of_enterprises,
        ].join(',')
      );
      downloadTextFile(
        'cleaned_enterprises_2024.csv',
        [header, ...lines].join('\n')
      );
      return;
    }

    if (key === 'markets') {
      const header = 'capital_province_en,capital_province_kh,total_amount_of_market';
      const lines = markets.rows.map((r) =>
        [
          escapeCsvField(r.capital_province_en),
          escapeCsvField(r.capital_province_kh),
          r.total_amount_of_market,
        ].join(',')
      );
      downloadTextFile(
        'cleaned_markets_2024.csv',
        [header, ...lines].join('\n')
      );
      return;
    }

    const header = [
      'ref_year',
      'ref_month',
      'partner_country_en',
      'partner_country_km',
      'export_usd',
      'import_usd',
      'export_khr',
      'import_khr',
      'trade_balance_usd',
      'trade_balance_khr',
      'trade_volume_usd',
      'trade_volume_khr',
      'exp_imp_ratio',
      'exp_imp_percent',
      'rank',
      'version',
    ].join(',');

    const lines = trade.rows.map((r) =>
      [
        r.ref_year,
        r.ref_month,
        escapeCsvField(r.partner_country_en),
        escapeCsvField(r.partner_country_km),
        r.export_usd.toFixed(2),
        r.import_usd.toFixed(2),
        Math.round(r.export_khr),
        Math.round(r.import_khr),
        r.trade_balance_usd.toFixed(2),
        Math.round(r.trade_balance_khr),
        r.trade_volume_usd.toFixed(2),
        Math.round(r.trade_volume_khr),
        r.exp_imp_ratio,
        r.exp_imp_percent,
        r.rank,
        escapeCsvField(r.version),
      ].join(',')
    );

    downloadTextFile(
      'cleaned_cambodia_trade_2021_2025.csv',
      [header, ...lines].join('\n')
    );
  };

  const handleExportAuditCsv = () => {
    const header = [
      'csv_row',
      'period',
      'version',
      'partner_country_en',
      'export_usd',
      'import_usd',
      'reported_balance_usd',
      'expected_balance_usd',
      'balance_diff_usd',
      'reported_volume_usd',
      'expected_volume_usd',
      'volume_diff_usd',
      'status',
    ].join(',');

    const lines = filteredArithRows.map((r) => {
      const status = r.isExactUsd
        ? 'EXACT'
        : r.isRoundingOnlyUsd
        ? 'ROUNDING_DIFF'
        : 'MISMATCH';
      return [
        r.sourceRowIndex,
        r.periodKey,
        r.version,
        escapeCsvField(r.partner_country_en),
        r.export_usd.toFixed(2),
        r.import_usd.toFixed(2),
        r.reportedBalanceUsd.toFixed(2),
        r.expectedBalanceUsd.toFixed(2),
        r.balanceDiffUsd.toFixed(4),
        r.reportedVolumeUsd.toFixed(2),
        r.expectedVolumeUsd.toFixed(2),
        r.volumeDiffUsd.toFixed(4),
        status,
      ].join(',');
    });

    downloadTextFile(
      'cambodia_trade_arithmetic_audit.csv',
      [header, ...lines].join('\n')
    );
  };

  const versionEntries = useMemo(() => {
    const vMap = trade.audit.versionByYear ?? {};
    return Object.entries(vMap)
      .map(([yr, info]) => ({ year: Number(yr), ...info }))
      .sort((a, b) => a.year - b.year);
  }, [trade.audit.versionByYear]);

  return (
    <div className="space-y-6">
      {/* Top 3 Dataset Health Cards with Status Progress Bars & Export Cleaned CSV */}
      <section
        aria-label="Dataset cleaning audit cards"
        className="grid grid-cols-1 lg:grid-cols-3 gap-4"
      >
        {auditCards.map((audit) => {
          const hasErrors = audit.errors.length > 0;
          const hasWarnings = audit.warnings.length > 0;

          const isProvinceDataset = audit.distinctProvinces !== undefined;
          const progressCurrent = isProvinceDataset
            ? audit.distinctProvinces ?? 0
            : audit.monthsWith21Rows ?? 0;
          const progressTarget = isProvinceDataset
            ? audit.expectedProvinces ?? 25
            : Math.max(1, audit.distinctMonths ?? 60);
          const progressPct = Math.min(100, Math.round((progressCurrent / progressTarget) * 100));
          const progressLabel = isProvinceDataset
            ? `${progressCurrent} / ${progressTarget} Provinces Validated`
            : `${progressCurrent} / ${audit.distinctMonths ?? 0} Months Verified`;
          const isComplete = progressCurrent === progressTarget && !hasErrors;

          return (
            <div
              key={audit.key}
              className="bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-sm transition-shadow flex flex-col justify-between"
            >
              <div
                className={`h-[3px] ${
                  hasErrors
                    ? 'bg-rose-600'
                    : isComplete
                    ? 'bg-emerald-600'
                    : 'bg-amber-500'
                }`}
              />

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-[#0F2942] truncate">
                        {audit.label}
                      </h2>
                      <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                        {audit.activeFilename}
                      </p>
                    </div>
                    {hasErrors ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-full border bg-rose-50 text-rose-700 border-rose-200 shrink-0">
                        <AlertCircle className="w-3 h-3" aria-hidden="true" />
                        Error
                      </span>
                    ) : hasWarnings ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-full border bg-amber-50 text-amber-800 border-amber-200 shrink-0">
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                        Checked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-full border bg-emerald-50 text-emerald-800 border-emerald-200 shrink-0">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        Validated
                      </span>
                    )}
                  </div>

                  {/* Status Progress Bar */}
                  <div className="bg-slate-50 border border-slate-200/70 rounded-md p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{progressLabel}</span>
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          isComplete ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {progressPct}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          hasErrors
                            ? 'bg-rose-500'
                            : isComplete
                            ? 'bg-emerald-500'
                            : 'bg-amber-500'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Key Inspection Counters */}
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-1 text-xs">
                    <div>
                      <dt className="text-slate-500">Raw CSV Rows</dt>
                      <dd className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                        {formatInteger(audit.rawRowCount)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Valid Rows Loaded</dt>
                      <dd className="font-mono tabular-nums font-semibold text-emerald-700 mt-0.5">
                        {formatInteger(audit.validRowCount)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Blank Rows Removed</dt>
                      <dd className="font-mono tabular-nums font-semibold text-amber-700 mt-0.5">
                        {formatInteger(audit.blankRowsRemoved)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Type Conversions</dt>
                      <dd className="font-mono tabular-nums font-semibold text-[#0F2942] mt-0.5">
                        {formatInteger(audit.typeConversionsApplied)}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Card Footer: Metadata + Export Cleaned CSV Button */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  {audit.blankRowNumbers.length > 0 && (
                    <p className="text-[11px] text-slate-500 font-mono">
                      Dropped blank row(s): #{audit.blankRowNumbers.join(', #')}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400 truncate">
                      {audit.sourceType === 'uploaded' ? 'Uploaded CSV' : 'Sample Ref'} ·{' '}
                      {audit.loadedAt}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleExportCleanedDataset(audit.key)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-[#0F2942] bg-slate-100 hover:bg-[#0F2942] hover:text-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      <span>Export Cleaned CSV</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Automated Cleaning Log & Release Version Audit Tables */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Detailed Cleaning Assertions */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 hover:shadow-sm transition-shadow space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-[15px] font-semibold text-[#0F2942]">
              Automated Cleaning &amp; Schema Inspection Log
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Deterministic rules executed automatically on every CSV load
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 pr-3">Dataset</th>
                  <th className="py-2.5 px-3">Validation Rule</th>
                  <th className="py-2.5 px-3">Observed Result</th>
                  <th className="py-2.5 pl-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 pr-3 font-semibold text-slate-800 whitespace-nowrap">
                    Enterprises 2024
                  </td>
                  <td className="py-3 px-3 text-slate-600">
                    Blank row filter &amp; 25-province check
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-slate-700">
                    {enterprises.audit.blankRowsRemoved} blank dropped ·{' '}
                    {enterprises.audit.distinctProvinces}/25 unique
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                        enterprises.audit.provincesValid
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {enterprises.audit.provincesValid ? 'Pass' : 'Review'}
                    </span>
                  </td>
                </tr>

                <tr className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 pr-3 font-semibold text-slate-800 whitespace-nowrap">
                    Enterprises 2024
                  </td>
                  <td className="py-3 px-3 text-slate-600">
                    Integer cast (<code className="font-mono">number_of_enterprises</code>)
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-slate-700">
                    {enterprises.audit.conversionExamples[0]
                      ? `e.g. ${enterprises.audit.conversionExamples[0].rawValue} → ${enterprises.audit.conversionExamples[0].cleanedValue}`
                      : `${enterprises.audit.typeConversionsApplied} rows cast`}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-blue-50 text-blue-700 border-blue-200">
                      Applied
                    </span>
                  </td>
                </tr>

                <tr className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 pr-3 font-semibold text-slate-800 whitespace-nowrap">
                    Markets 2024
                  </td>
                  <td className="py-3 px-3 text-slate-600">
                    Blank row filter &amp; 25-province check
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-slate-700">
                    {markets.audit.blankRowsRemoved} blank dropped ·{' '}
                    {markets.audit.distinctProvinces}/25 unique
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                        markets.audit.provincesValid
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {markets.audit.provincesValid ? 'Pass' : 'Review'}
                    </span>
                  </td>
                </tr>

                <tr className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 pr-3 font-semibold text-slate-800 whitespace-nowrap">
                    Markets 2024
                  </td>
                  <td className="py-3 px-3 text-slate-600">
                    Integer cast (<code className="font-mono">total_amount_of_market</code>)
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-slate-700">
                    {markets.audit.conversionExamples[0]
                      ? `e.g. ${markets.audit.conversionExamples[0].rawValue} → ${markets.audit.conversionExamples[0].cleanedValue}`
                      : `${markets.audit.typeConversionsApplied} rows cast`}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-blue-50 text-blue-700 border-blue-200">
                      Applied
                    </span>
                  </td>
                </tr>

                <tr className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 pr-3 font-semibold text-slate-800 whitespace-nowrap">
                    Trade 2021–2025
                  </td>
                  <td className="py-3 px-3 text-slate-600">
                    21 rows/month (Top 20 + Other)
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-slate-700">
                    {trade.audit.monthsWith21Rows}/{trade.audit.distinctMonths} mos ·{' '}
                    {trade.audit.otherCountriesRows} &ldquo;Other&rdquo; rows
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                        (trade.audit.monthsNot21Rows?.length ?? 0) === 0
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {(trade.audit.monthsNot21Rows?.length ?? 0) === 0 ? 'Pass' : 'Warning'}
                    </span>
                  </td>
                </tr>

                <tr className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 pr-3 font-semibold text-slate-800 whitespace-nowrap">
                    Trade 2021–2025
                  </td>
                  <td className="py-3 px-3 text-slate-600">
                    &ldquo;Other countries&rdquo; ranked last (Rank 21)
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-slate-700">
                    {trade.audit.otherCountriesRankedLast
                      ? 'Consistent Rank 21'
                      : 'Rank deviation detected'}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                        trade.audit.otherCountriesRankedLast
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {trade.audit.otherCountriesRankedLast ? 'Pass' : 'Warning'}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Release Version Audit Table */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 hover:shadow-sm transition-shadow space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-[15px] font-semibold text-[#0F2942]">
              Trade Release Version Audit
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified <code className="font-mono">version</code> column distribution by reference year
            </p>
          </div>

          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 pr-3">Reference Year</th>
                <th className="py-2.5 px-3">Official Version</th>
                <th className="py-2.5 pl-3 text-right">Rows Loaded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {versionEntries.map((entry) => (
                <tr key={entry.year} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 pr-3 font-mono tabular-nums font-semibold text-slate-900">
                    {entry.year}
                  </td>
                  <td className="py-3 px-3">
                    <VersionBadge version={entry.version} size="sm" />
                  </td>
                  <td className="py-3 pl-3 text-right font-mono tabular-nums font-medium text-slate-700">
                    {formatInteger(entry.rowCount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="text-[11px] text-slate-500 leading-relaxed pt-2 border-t border-slate-100">
            Per GDCE governance, 2021 and 2024 are Final statistical releases while 2022, 2023, and 2025 are Provisional. All charts preserve this distinction visually.
          </p>
        </div>
      </section>

      {/* Trade CSV Arithmetic Verification Panel */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-sm transition-shadow">
        <div className="px-5 py-4 border-b border-slate-200 space-y-4">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F2942]">
                International Trade Arithmetic Verification
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Row-by-row check verifying{' '}
                <code className="font-mono text-slate-700">export_usd - import_usd === trade_balance_usd</code>{' '}
                and{' '}
                <code className="font-mono text-slate-700">export_usd + import_usd === trade_volume_usd</code>
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportAuditCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 self-start cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export Audit CSV</span>
            </button>
          </div>

          {/* Arithmetic KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
            <div className="bg-slate-50 border border-slate-200/80 rounded-md p-3">
              <div className="text-[11px] text-slate-500">Rows Audited</div>
              <div className="text-base font-bold font-mono tabular-nums text-[#0F2942] mt-0.5">
                {formatInteger(arithmetic.totalRowsChecked)}
              </div>
            </div>
            <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-md p-3">
              <div className="text-[11px] text-emerald-800">Exact Both (USD)</div>
              <div className="text-base font-bold font-mono tabular-nums text-emerald-800 mt-0.5">
                {formatInteger(arithmetic.exactBothMatches)}
              </div>
            </div>
            <div className="bg-amber-50/70 border border-amber-200/80 rounded-md p-3">
              <div className="text-[11px] text-amber-800">Rounding Δ (≤ $1)</div>
              <div className="text-base font-bold font-mono tabular-nums text-amber-800 mt-0.5">
                {formatInteger(arithmetic.roundingDiffRows)}
              </div>
            </div>
            <div
              className={`border rounded-md p-3 ${
                arithmetic.materialMismatchRows > 0
                  ? 'bg-rose-50/70 border-rose-200'
                  : 'bg-slate-50 border-slate-200/80'
              }`}
            >
              <div className="text-[11px] text-slate-600">Mismatch (&gt; $1)</div>
              <div
                className={`text-base font-bold font-mono tabular-nums mt-0.5 ${
                  arithmetic.materialMismatchRows > 0 ? 'text-rose-700' : 'text-slate-700'
                }`}
              >
                {formatInteger(arithmetic.materialMismatchRows)}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded-md p-3">
              <div className="text-[11px] text-slate-500">Max |Δ Balance|</div>
              <div className="text-base font-bold font-mono tabular-nums text-slate-800 mt-0.5">
                ${arithmetic.maxBalanceDiffUsd.toFixed(2)}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded-md p-3">
              <div className="text-[11px] text-slate-500">Max |Δ Volume|</div>
              <div className="text-base font-bold font-mono tabular-nums text-slate-800 mt-0.5">
                ${arithmetic.maxVolumeDiffUsd.toFixed(2)}
              </div>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md border border-slate-200 self-start">
              {(
                [
                  {
                    id: 'flagged',
                    label: `Flagged (${arithmetic.roundingDiffRows + arithmetic.materialMismatchRows})`,
                  },
                  { id: 'all', label: `All Rows (${arithmetic.totalRowsChecked})` },
                  { id: 'exact', label: `Exact Only (${arithmetic.exactBothMatches})` },
                ] as Array<{ id: ArithmeticFilter; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setArithFilter(tab.id);
                    setPage(1);
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    arithFilter === tab.id
                      ? 'bg-white text-[#0F2942] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Filter by partner, YYYY-MM, row..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20 focus:border-[#0F2942]"
              />
            </div>
          </div>
        </div>

        {/* Verification Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">CSV Row</th>
                <th className="py-3 px-3">Period</th>
                <th className="py-3 px-3">Version</th>
                <th className="py-3 px-3">Partner</th>
                <th className="py-3 px-3 text-right">Export (USD)</th>
                <th className="py-3 px-3 text-right">Import (USD)</th>
                <th className="py-3 px-3 text-right">Δ Balance</th>
                <th className="py-3 px-3 text-right">Δ Volume</th>
                <th className="py-3 px-4 text-right">Audit Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    {arithFilter === 'flagged' && !searchQuery
                      ? 'Zero arithmetic discrepancies found — 100% of rows match exact USD balance and volume identities.'
                      : 'No rows match the active filter.'}
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row) => {
                  const balDiffFlag = Math.abs(row.balanceDiffUsd) >= 0.005;
                  const volDiffFlag = Math.abs(row.volumeDiffUsd) >= 0.005;

                  return (
                    <tr
                      key={`${row.sourceRowIndex}-${row.periodKey}-${row.partner_country_en}`}
                      className={
                        row.hasMismatchUsd
                          ? 'bg-rose-50/40 hover:bg-rose-50/70'
                          : row.isRoundingOnlyUsd
                          ? 'bg-amber-50/40 hover:bg-amber-50/70'
                          : 'hover:bg-slate-50'
                      }
                    >
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-500">
                        #{row.sourceRowIndex}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-slate-800">
                        {row.periodKey}
                      </td>
                      <td className="py-3 px-3">
                        <VersionBadge version={row.version} size="sm" showIcon={false} />
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900">
                        {row.partner_country_en}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {formatExactCurrency(row.export_usd, 'USD')}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {formatExactCurrency(row.import_usd, 'USD')}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums ${
                          balDiffFlag ? 'font-semibold text-amber-800' : 'text-slate-500'
                        }`}
                        title={`Reported: ${row.reportedBalanceUsd.toFixed(2)} | Expected: ${row.expectedBalanceUsd.toFixed(2)}`}
                      >
                        {row.balanceDiffUsd >= 0 ? '+' : ''}
                        {row.balanceDiffUsd.toFixed(2)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums ${
                          volDiffFlag ? 'font-semibold text-amber-800' : 'text-slate-500'
                        }`}
                        title={`Reported: ${row.reportedVolumeUsd.toFixed(2)} | Expected: ${row.expectedVolumeUsd.toFixed(2)}`}
                      >
                        {row.volumeDiffUsd >= 0 ? '+' : ''}
                        {row.volumeDiffUsd.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {row.isExactUsd ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-emerald-50 text-emerald-700 border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            Exact
                          </span>
                        ) : row.isRoundingOnlyUsd ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-amber-50 text-amber-800 border-amber-200">
                            <AlertTriangle className="w-3 h-3 text-amber-600" aria-hidden="true" />
                            Rounding Δ
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-rose-50 text-rose-700 border-rose-200">
                            <AlertCircle className="w-3 h-3" aria-hidden="true" />
                            Mismatch
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {filteredArithRows.length > PAGE_SIZE && (
          <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
            <span className="font-mono tabular-nums">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filteredArithRows.length)} of{' '}
              {filteredArithRows.length.toLocaleString()} rows
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Prev</span>
              </button>
              <span className="px-2 font-mono tabular-nums">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
