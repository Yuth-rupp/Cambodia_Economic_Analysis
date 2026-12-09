import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Filter,
  RotateCcw,
  Search,
} from 'lucide-react';
import { CurrencyCode, TradeRow } from '../types/data';
import { VersionBadge } from '../components/VersionBadge';
import {
  formatAxisTick,
  formatCompactCurrency,
  formatExactCurrency,
  formatMonthYear,
  formatPercent,
  formatPeriodShort,
  formatRatio,
} from '../utils/formatters';

interface InternationalTradeViewProps {
  rows: TradeRow[];
}

type PartnerChartMode = 'expImp' | 'volume' | 'balance';
type SortColumn = 'rank' | 'partner' | 'exports' | 'imports' | 'balance' | 'volume' | 'ratio';

interface MonthlySeriesPoint {
  periodKey: string;
  year: number;
  month: number;
  version: string;
  isProvisional: boolean;
  exports: number;
  imports: number;
  balance: number;
  volume: number;
  exportFinal: number | null;
  exportProv: number | null;
  importFinal: number | null;
  importProv: number | null;
}

interface PartnerSummaryRow {
  partnerEn: string;
  partnerKm: string;
  isOtherCountries: boolean;
  exports: number;
  imports: number;
  balance: number;
  volume: number;
  coverageRatio: number;
  sharePct: number;
  computedRank: number;
  monthsPresent: number;
}

export function InternationalTradeView({ rows }: InternationalTradeViewProps) {
  const availableYears = useMemo(() => {
    const map = new Map<number, { version: string; isProvisional: boolean }>();
    for (const r of rows) {
      if (!map.has(r.ref_year)) {
        map.set(r.ref_year, { version: r.version, isProvisional: r.isProvisional });
      }
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a - b)
      .map(([year, meta]) => ({ year, ...meta }));
  }, [rows]);

  const [selectedYears, setSelectedYears] = useState<number[]>(() =>
    availableYears.map((y) => y.year)
  );
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [selectedPartner, setSelectedPartner] = useState<string>('ALL');
  const [includeOtherCountries, setIncludeOtherCountries] = useState<boolean>(true);
  const [chartMode, setChartMode] = useState<PartnerChartMode>('expImp');
  const [tableSearch, setTableSearch] = useState<string>('');
  const [sortCol, setSortCol] = useState<SortColumn>('rank');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const activeYears = useMemo(() => {
    const validSet = new Set(availableYears.map((y) => y.year));
    const kept = selectedYears.filter((y) => validSet.has(y));
    return kept.length > 0 ? kept : availableYears.map((y) => y.year);
  }, [availableYears, selectedYears]);

  const finalOnlyYears = useMemo(
    () => availableYears.filter((y) => !y.isProvisional).map((y) => y.year),
    [availableYears]
  );

  const isAllYearsSelected = activeYears.length === availableYears.length;
  const isFinalOnlySelected =
    finalOnlyYears.length > 0 &&
    activeYears.length === finalOnlyYears.length &&
    finalOnlyYears.every((y) => activeYears.includes(y));

  const includeProvisional = useMemo(
    () => availableYears.some((y) => y.isProvisional && activeYears.includes(y.year)),
    [availableYears, activeYears]
  );

  const partnerOptions = useMemo(() => {
    const map = new Map<string, { km: string; totalVol: number; isOther: boolean }>();
    for (const r of rows) {
      const existing = map.get(r.partner_country_en);
      if (existing) {
        existing.totalVol += r.trade_volume_usd;
      } else {
        map.set(r.partner_country_en, {
          km: r.partner_country_km,
          totalVol: r.trade_volume_usd,
          isOther: r.isOtherCountries,
        });
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => {
        if (a[1].isOther) return 1;
        if (b[1].isOther) return -1;
        return b[1].totalVol - a[1].totalVol;
      })
      .map(([en, meta]) => ({ en, km: meta.km, isOther: meta.isOther }));
  }, [rows]);

  const toggleYear = (year: number) => {
    setSelectedYears((prev) => {
      const current = prev.length > 0 ? prev : availableYears.map((y) => y.year);
      if (current.includes(year)) {
        if (current.length === 1) return current;
        return current.filter((y) => y !== year);
      }
      return [...current, year].sort((a, b) => a - b);
    });
  };

  const selectAllYears = () => setSelectedYears(availableYears.map((y) => y.year));

  const selectFinalOnly = () => {
    if (finalOnlyYears.length > 0) setSelectedYears(finalOnlyYears);
  };

  const toggleProvisionalYears = () => {
    if (includeProvisional) {
      selectFinalOnly();
    } else {
      selectAllYears();
    }
  };

  const yearAndOtherFilteredRows = useMemo(() => {
    const yrSet = new Set(activeYears);
    return rows.filter((r) => {
      if (!yrSet.has(r.ref_year)) return false;
      if (!includeOtherCountries && r.isOtherCountries) return false;
      return true;
    });
  }, [rows, activeYears, includeOtherCountries]);

  const filteredRows = useMemo(() => {
    if (selectedPartner === 'ALL') return yearAndOtherFilteredRows;
    return yearAndOtherFilteredRows.filter((r) => r.partner_country_en === selectedPartner);
  }, [yearAndOtherFilteredRows, selectedPartner]);

  const totals = useMemo(() => {
    let exports = 0;
    let imports = 0;
    let balance = 0;
    let volume = 0;
    let hasProvisional = false;

    for (const r of filteredRows) {
      if (currency === 'USD') {
        exports += r.export_usd;
        imports += r.import_usd;
        balance += r.trade_balance_usd;
        volume += r.trade_volume_usd;
      } else {
        exports += r.export_khr;
        imports += r.import_khr;
        balance += r.trade_balance_khr;
        volume += r.trade_volume_khr;
      }
      if (r.isProvisional) hasProvisional = true;
    }

    return {
      exports,
      imports,
      balance,
      volume,
      coverageRatio: imports > 0 ? exports / imports : 0,
      hasProvisional,
    };
  }, [filteredRows, currency]);

  const { monthlySeries, provisionalBands } = useMemo(() => {
    const map = new Map<
      string,
      {
        year: number;
        month: number;
        version: string;
        isProvisional: boolean;
        exports: number;
        imports: number;
        balance: number;
        volume: number;
      }
    >();

    for (const r of filteredRows) {
      const cur = map.get(r.periodKey) ?? {
        year: r.ref_year,
        month: r.ref_month,
        version: r.version,
        isProvisional: r.isProvisional,
        exports: 0,
        imports: 0,
        balance: 0,
        volume: 0,
      };
      if (currency === 'USD') {
        cur.exports += r.export_usd;
        cur.imports += r.import_usd;
        cur.balance += r.trade_balance_usd;
        cur.volume += r.trade_volume_usd;
      } else {
        cur.exports += r.export_khr;
        cur.imports += r.import_khr;
        cur.balance += r.trade_balance_khr;
        cur.volume += r.trade_volume_khr;
      }
      map.set(r.periodKey, cur);
    }

    const sorted = Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([periodKey, val]) => ({ periodKey, ...val }));

    const series: MonthlySeriesPoint[] = sorted.map((pt, i) => {
      const prev = i > 0 ? sorted[i - 1] : null;
      const next = i < sorted.length - 1 ? sorted[i + 1] : null;

      const touchesProvisional =
        pt.isProvisional ||
        (prev && prev.isProvisional && !pt.isProvisional) ||
        (next && next.isProvisional && !pt.isProvisional);

      return {
        ...pt,
        exportFinal: !pt.isProvisional ? pt.exports : null,
        exportProv: touchesProvisional ? pt.exports : null,
        importFinal: !pt.isProvisional ? pt.imports : null,
        importProv: touchesProvisional ? pt.imports : null,
      };
    });

    const bands: Array<{ start: string; end: string; label: string }> = [];
    let bandStart: number | null = null;
    for (let i = 0; i < series.length; i++) {
      if (series[i].isProvisional && bandStart === null) {
        bandStart = i;
      }
      const isLast = i === series.length - 1;
      if (bandStart !== null && (!series[i].isProvisional || isLast)) {
        const endIdx = series[i].isProvisional ? i : i - 1;
        const startYr = series[bandStart].year;
        const endYr = series[endIdx].year;
        bands.push({
          start: series[bandStart].periodKey,
          end: series[endIdx].periodKey,
          label: startYr === endYr ? `${startYr} Provisional` : `${startYr}–${endYr} Provisional`,
        });
        bandStart = null;
      }
    }

    return { monthlySeries: series, provisionalBands: bands };
  }, [filteredRows, currency]);

  const partnerSummaries = useMemo<PartnerSummaryRow[]>(() => {
    const map = new Map<
      string,
      {
        km: string;
        isOtherCountries: boolean;
        exports: number;
        imports: number;
        balance: number;
        volume: number;
        months: Set<string>;
      }
    >();

    let grandVolume = 0;

    for (const r of yearAndOtherFilteredRows) {
      const exp = currency === 'USD' ? r.export_usd : r.export_khr;
      const imp = currency === 'USD' ? r.import_usd : r.import_khr;
      const bal = currency === 'USD' ? r.trade_balance_usd : r.trade_balance_khr;
      const vol = currency === 'USD' ? r.trade_volume_usd : r.trade_volume_khr;
      grandVolume += vol;

      const cur = map.get(r.partner_country_en) ?? {
        km: r.partner_country_km,
        isOtherCountries: r.isOtherCountries,
        exports: 0,
        imports: 0,
        balance: 0,
        volume: 0,
        months: new Set<string>(),
      };
      cur.exports += exp;
      cur.imports += imp;
      cur.balance += bal;
      cur.volume += vol;
      cur.months.add(r.periodKey);
      map.set(r.partner_country_en, cur);
    }

    const list = Array.from(map.entries()).map(([partnerEn, agg]) => ({
      partnerEn,
      partnerKm: agg.km,
      isOtherCountries: agg.isOtherCountries,
      exports: agg.exports,
      imports: agg.imports,
      balance: agg.balance,
      volume: agg.volume,
      coverageRatio: agg.imports > 0 ? agg.exports / agg.imports : 0,
      sharePct: grandVolume > 0 ? (agg.volume / grandVolume) * 100 : 0,
      computedRank: 0,
      monthsPresent: agg.months.size,
    }));

    list.sort((a, b) => {
      if (a.isOtherCountries && !b.isOtherCountries) return 1;
      if (!a.isOtherCountries && b.isOtherCountries) return -1;
      return b.volume - a.volume;
    });

    list.forEach((item, idx) => {
      item.computedRank = idx + 1;
    });

    return list;
  }, [yearAndOtherFilteredRows, currency]);

  // Top 10 named partners + visually separated "Other countries" at the bottom when included
  const topPartnersChartData = useMemo(() => {
    const named = partnerSummaries.filter((p) => !p.isOtherCountries);
    const otherRow = partnerSummaries.find((p) => p.isOtherCountries);

    const sortedNamed = [...named].sort((a, b) => {
      if (chartMode === 'balance') return Math.abs(b.balance) - Math.abs(a.balance);
      return b.volume - a.volume;
    });

    const topNamed = sortedNamed.slice(0, includeOtherCountries && otherRow ? 9 : 10);
    return includeOtherCountries && otherRow ? [...topNamed, otherRow] : topNamed;
  }, [partnerSummaries, chartMode, includeOtherCountries]);

  const maxPartnerVolume = useMemo(
    () => Math.max(1, ...partnerSummaries.map((p) => p.volume)),
    [partnerSummaries]
  );

  const filteredAndSortedTableRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    const copy = q
      ? partnerSummaries.filter(
          (r) =>
            r.partnerEn.toLowerCase().includes(q) ||
            r.partnerKm.toLowerCase().includes(q)
        )
      : [...partnerSummaries];

    copy.sort((a, b) => {
      let cmp = 0;
      switch (sortCol) {
        case 'rank':
          cmp = a.computedRank - b.computedRank;
          break;
        case 'partner':
          cmp = a.partnerEn.localeCompare(b.partnerEn);
          break;
        case 'exports':
          cmp = a.exports - b.exports;
          break;
        case 'imports':
          cmp = a.imports - b.imports;
          break;
        case 'balance':
          cmp = a.balance - b.balance;
          break;
        case 'volume':
          cmp = a.volume - b.volume;
          break;
        case 'ratio':
          cmp = a.coverageRatio - b.coverageRatio;
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [partnerSummaries, tableSearch, sortCol, sortDir]);

  const handleSort = (col: SortColumn) => {
    if (sortCol === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir(col === 'rank' || col === 'partner' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (col: SortColumn) => {
    if (sortCol !== col) {
      return <ArrowUpDown className="w-3 h-3 text-slate-400 inline ml-1" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#0F2942] inline ml-1" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#0F2942] inline ml-1" aria-hidden="true" />
    );
  };

  const resetFilters = () => {
    selectAllYears();
    setSelectedPartner('ALL');
    setIncludeOtherCountries(true);
    setCurrency('USD');
    setTableSearch('');
  };

  const isFiltered =
    !isAllYearsSelected ||
    selectedPartner !== 'ALL' ||
    !includeOtherCountries ||
    currency !== 'USD';

  return (
    <div className="space-y-6">
      {/* Overhauled Filter Bar */}
      <section
        aria-label="Trade data filters"
        className="bg-white border border-slate-200 rounded-lg p-4 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Unmistakable Year Multi-Select Pills + Quick Shortcuts */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 mr-1">
              <Filter className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              Years:
            </span>

            {availableYears.map((item) => {
              const active = activeYears.includes(item.year);
              return (
                <button
                  key={item.year}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleYear(item.year)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-full border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0F2942] border-[#0F2942] text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100 hover:text-slate-600'
                  }`}
                >
                  {active && <Check className="w-3 h-3 text-teal-300 shrink-0" aria-hidden="true" />}
                  <span className="font-mono tabular-nums font-semibold">{item.year}</span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      item.isProvisional
                        ? active
                          ? 'bg-amber-400'
                          : 'bg-amber-300/70'
                        : active
                        ? 'bg-emerald-400'
                        : 'bg-emerald-300/70'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={`text-[10px] ${
                      active
                        ? item.isProvisional
                          ? 'text-amber-200'
                          : 'text-emerald-200'
                        : 'text-slate-400'
                    }`}
                  >
                    {item.isProvisional ? 'Prov.' : 'Final'}
                  </span>
                </button>
              );
            })}

            {/* Quick One-Click Shortcuts */}
            <div className="inline-flex items-center gap-1 pl-2 ml-1 border-l border-slate-200">
              <button
                type="button"
                onClick={selectAllYears}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  isAllYearsSelected
                    ? 'bg-slate-200/80 text-[#0F2942]'
                    : 'text-slate-500 hover:text-[#0F2942] hover:bg-slate-100'
                }`}
              >
                All Years
              </button>
              <button
                type="button"
                onClick={selectFinalOnly}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  isFinalOnlySelected
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'text-slate-500 hover:text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                Final Only
              </button>
            </div>
          </div>

          {/* Currency Segmented Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-medium text-slate-500">Currency:</span>
            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md border border-slate-200">
              {(['USD', 'KHR'] as CurrencyCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={`px-3 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    currency === code
                      ? 'bg-white text-[#0F2942] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {code === 'USD' ? 'USD ($)' : 'KHR (៛)'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Second Row: Partner Select + Toggles + Reset Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <label htmlFor="partner-select" className="text-xs font-medium text-slate-600">
                Partner:
              </label>
              <select
                id="partner-select"
                value={selectedPartner}
                onChange={(e) => setSelectedPartner(e.target.value)}
                className="text-xs bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20 focus:border-[#0F2942]"
              >
                <option value="ALL">All Trading Partners</option>
                {partnerOptions.map((p) => (
                  <option key={p.en} value={p.en}>
                    {p.en} ({p.km})
                  </option>
                ))}
              </select>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeOtherCountries}
                onChange={(e) => {
                  setIncludeOtherCountries(e.target.checked);
                  if (!e.target.checked && selectedPartner.toLowerCase().includes('other')) {
                    setSelectedPartner('ALL');
                  }
                }}
                className="rounded border-slate-300 text-[#0F2942] focus:ring-[#0F2942]"
              />
              <span>Include &ldquo;Other countries&rdquo;</span>
            </label>

            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeProvisional}
                onChange={toggleProvisionalYears}
                className="rounded border-slate-300 text-amber-600 focus:ring-amber-600"
              />
              <span>Include Provisional years</span>
            </label>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            disabled={!isFiltered}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2942] hover:text-[#0D9488] disabled:text-slate-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Filters</span>
          </button>
        </div>
      </section>

      {/* Filtered Slice Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-sm transition-shadow">
          <div className="h-[3px] bg-[#0D9488]" />
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">Total Exports ({currency})</span>
              <VersionBadge
                version={totals.hasProvisional ? 'Provisional' : 'Final'}
                size="sm"
                showIcon={false}
              />
            </div>
            <p className="text-xl font-bold font-mono tabular-nums text-[#0D9488] mt-2">
              {formatCompactCurrency(totals.exports, currency)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {selectedPartner === 'ALL'
                ? `${monthlySeries.length} monthly periods`
                : `Exports to ${selectedPartner}`}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-sm transition-shadow">
          <div className="h-[3px] bg-[#1E3A8A]" />
          <div className="p-4">
            <span className="text-xs font-medium text-slate-500">Total Imports ({currency})</span>
            <p className="text-xl font-bold font-mono tabular-nums text-[#1E3A8A] mt-2">
              {formatCompactCurrency(totals.imports, currency)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {selectedPartner === 'ALL'
                ? includeOtherCountries
                  ? 'Top 20 + Other countries'
                  : 'Top 20 partners only'
                : `Imports from ${selectedPartner}`}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-sm transition-shadow">
          <div
            className={`h-[3px] ${totals.balance >= 0 ? 'bg-emerald-600' : 'bg-rose-600'}`}
          />
          <div className="p-4">
            <span className="text-xs font-medium text-slate-500">
              Net Trade Balance ({currency})
            </span>
            <p
              className={`text-xl font-bold font-mono tabular-nums mt-2 ${
                totals.balance >= 0 ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {formatCompactCurrency(totals.balance, currency, { signed: true })}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {totals.balance >= 0 ? 'Net trade surplus' : 'Net trade deficit'}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-sm transition-shadow">
          <div className="h-[3px] bg-[#0F2942]" />
          <div className="p-4">
            <span className="text-xs font-medium text-slate-500">
              Volume &amp; Coverage Ratio
            </span>
            <p className="text-xl font-bold font-mono tabular-nums text-[#0F2942] mt-2">
              {formatCompactCurrency(totals.volume, currency)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
              Exp/Imp: {formatRatio(totals.coverageRatio)} ({formatPercent(totals.coverageRatio * 100)})
            </p>
          </div>
        </div>
      </section>

      {/* Monthly Exports, Imports & Trade Balance Chart */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 hover:shadow-sm transition-shadow">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-[15px] font-semibold text-[#0F2942]">
              Monthly Exports, Imports &amp; Trade Balance ({currency})
              {selectedPartner !== 'ALL' ? ` — ${selectedPartner}` : ''}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Exports in Teal (#0D9488) vs. Imports in Deep Navy (#1E3A8A) · Solid lines for Final (2021, 2024); dashed lines &amp; amber bands for Provisional (2022–2023, 2025)
            </p>
          </div>
          {selectedPartner !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedPartner('ALL')}
              className="text-xs font-semibold text-[#0F2942] hover:text-[#0D9488] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear Partner Filter
            </button>
          )}
        </div>

        {/* High-Contrast Legend */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 pt-3 pb-2">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[2.5px] bg-[#0D9488]" />
            Exports (Final)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#0D9488]" />
            Exports (Provisional)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-[2.5px] bg-[#1E3A8A]" />
            Imports (Final)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#1E3A8A]" />
            Imports (Provisional)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-500/70" />
            Surplus Bar
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-rose-500/70" />
            Deficit Bar
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-[2px] bg-amber-100 border border-amber-300" />
            Provisional Period
          </span>
        </div>

        <div className="h-84 w-full mt-2">
          {monthlySeries.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-500">
              No monthly trade observations match the active filter combination.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={monthlySeries}
                margin={{ top: 20, right: 16, left: 6, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />

                {provisionalBands.map((band) => (
                  <ReferenceArea
                    key={`${band.start}-${band.end}`}
                    x1={band.start}
                    x2={band.end}
                    fill="#FEF3C7"
                    fillOpacity={0.5}
                    label={{
                      value: band.label,
                      position: 'insideTop',
                      fill: '#B45309',
                      fontSize: 10,
                      fontWeight: 600,
                    }}
                  />
                ))}

                <XAxis
                  dataKey="periodKey"
                  tickFormatter={formatPeriodShort}
                  tick={{ fill: '#475569', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  tickFormatter={(v) => formatAxisTick(v, currency)}
                  tick={{ fill: '#64748b', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={70}
                />
                <ReferenceLine y={0} stroke="#64748b" strokeWidth={1.2} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const pt = payload[0].payload as MonthlySeriesPoint;
                    const ratio = pt.imports > 0 ? pt.exports / pt.imports : 0;
                    return (
                      <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-md text-xs space-y-1.5 min-w-[240px]">
                        <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-100">
                          <span className="font-display font-semibold text-sm text-[#0F2942]">
                            {formatMonthYear(pt.year, pt.month)}
                          </span>
                          <VersionBadge version={pt.version} size="sm" />
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="inline-flex items-center gap-1.5 text-slate-600">
                            <span className="w-2 h-2 rounded-xs bg-[#0D9488]" />
                            Exports
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-[#0D9488]">
                            {formatCompactCurrency(pt.exports, currency)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="inline-flex items-center gap-1.5 text-slate-600">
                            <span className="w-2 h-2 rounded-xs bg-[#1E3A8A]" />
                            Imports
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-[#1E3A8A]">
                            {formatCompactCurrency(pt.imports, currency)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 pt-1.5 border-t border-slate-100">
                          <span className="text-slate-600 font-medium">Net Balance</span>
                          <span
                            className={`font-mono tabular-nums font-bold ${
                              pt.balance >= 0 ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {formatCompactCurrency(pt.balance, currency, { signed: true })}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Exp/Imp Coverage</span>
                          <span className="font-mono tabular-nums font-medium text-slate-700">
                            {formatRatio(ratio)} ({formatPercent(ratio * 100)})
                          </span>
                        </div>
                      </div>
                    );
                  }}
                />

                <Bar dataKey="balance" name="Trade Balance" maxBarSize={12} radius={[2, 2, 0, 0]}>
                  {monthlySeries.map((entry) => (
                    <Cell
                      key={`bal-${entry.periodKey}`}
                      fill={entry.balance >= 0 ? '#10B981' : '#F43F5E'}
                      fillOpacity={entry.isProvisional ? 0.45 : 0.72}
                    />
                  ))}
                </Bar>

                <Line
                  type="monotone"
                  dataKey="exportFinal"
                  stroke="#0D9488"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 4.5, fill: '#0D9488', stroke: '#ffffff', strokeWidth: 2 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="exportProv"
                  stroke="#0D9488"
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                  dot={false}
                  activeDot={{ r: 4.5, fill: '#0D9488', stroke: '#ffffff', strokeWidth: 2 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />

                <Line
                  type="monotone"
                  dataKey="importFinal"
                  stroke="#1E3A8A"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 4.5, fill: '#1E3A8A', stroke: '#ffffff', strokeWidth: 2 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="importProv"
                  stroke="#1E3A8A"
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                  dot={false}
                  activeDot={{ r: 4.5, fill: '#1E3A8A', stroke: '#ffffff', strokeWidth: 2 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* Top Trading Partners: Exports vs Imports Comparison + Sortable Summary Table */}
      <section className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 hover:shadow-sm transition-shadow">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F2942]">
                Top Trading Partners Comparison ({currency})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Aggregated across {activeYears.join(', ')} · &ldquo;Other countries&rdquo; separated at bottom in slate when enabled
              </p>
            </div>

            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md border border-slate-200 shrink-0">
              {(
                [
                  { id: 'expImp', label: 'Exports vs. Imports' },
                  { id: 'volume', label: 'Total Volume' },
                  { id: 'balance', label: 'Net Balance' },
                ] as Array<{ id: PartnerChartMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setChartMode(m.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    chartMode === m.id
                      ? 'bg-white text-[#0F2942] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {chartMode === 'expImp' && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 pt-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#0D9488]" />
                Exports
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#1E3A8A]" />
                Imports
              </span>
              {includeOtherCountries && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-slate-400" />
                  Other Countries (Residual Bucket)
                </span>
              )}
            </div>
          )}

          <div className="h-[410px] w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topPartnersChartData}
                layout="vertical"
                margin={{ top: 6, right: 76, left: 10, bottom: 6 }}
                barGap={2}
                barCategoryGap="22%"
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => formatAxisTick(v, currency)}
                  tick={{ fill: '#64748b', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="partnerEn"
                  width={132}
                  tick={({ x, y, payload }) => {
                    const isOther = String(payload.value).toLowerCase().includes('other countr');
                    return (
                      <text
                        x={Number(x) - 6}
                        y={Number(y) + 4}
                        textAnchor="end"
                        fill={isOther ? '#64748b' : '#0f172a'}
                        fontSize={12}
                        fontWeight={isOther ? 500 : 600}
                        fontStyle={isOther ? 'italic' : 'normal'}
                      >
                        {payload.value}
                      </text>
                    );
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                {chartMode === 'balance' && <ReferenceLine x={0} stroke="#64748b" />}
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload as PartnerSummaryRow;
                    return (
                      <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-md text-xs space-y-1.5 min-w-[235px]">
                        <div className="pb-1.5 border-b border-slate-100">
                          <div className="font-semibold text-[#0F2942]">{item.partnerEn}</div>
                          <div className="font-khmer text-[11px] text-slate-500">
                            {item.partnerKm}
                          </div>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Exports</span>
                          <span className="font-mono tabular-nums font-semibold text-[#0D9488]">
                            {formatCompactCurrency(item.exports, currency)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Imports</span>
                          <span className="font-mono tabular-nums font-semibold text-[#1E3A8A]">
                            {formatCompactCurrency(item.imports, currency)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Net Balance</span>
                          <span
                            className={`font-mono tabular-nums font-bold ${
                              item.balance >= 0 ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {formatCompactCurrency(item.balance, currency, { signed: true })}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 pt-1 border-t border-slate-100">
                          <span className="text-slate-500">Volume Share</span>
                          <span className="font-mono tabular-nums text-slate-700">
                            {formatPercent(item.sharePct)} · {formatRatio(item.coverageRatio)}
                          </span>
                        </div>
                      </div>
                    );
                  }}
                />

                {chartMode === 'expImp' ? (
                  <>
                    <Bar dataKey="exports" name="Exports" radius={[0, 3, 3, 0]} maxBarSize={13}>
                      {topPartnersChartData.map((entry) => (
                        <Cell
                          key={`exp-bar-${entry.partnerEn}`}
                          fill={entry.isOtherCountries ? '#94A3B8' : '#0D9488'}
                        />
                      ))}
                      <LabelList
                        dataKey="exports"
                        position="right"
                        formatter={(val) => formatCompactCurrency(Number(val), currency, { decimals: 1 })}
                        style={{
                          fill: '#0F766E',
                          fontSize: 10,
                          fontFamily: 'IBM Plex Mono',
                          fontWeight: 500,
                        }}
                      />
                    </Bar>
                    <Bar dataKey="imports" name="Imports" radius={[0, 3, 3, 0]} maxBarSize={13}>
                      {topPartnersChartData.map((entry) => (
                        <Cell
                          key={`imp-bar-${entry.partnerEn}`}
                          fill={entry.isOtherCountries ? '#64748B' : '#1E3A8A'}
                        />
                      ))}
                      <LabelList
                        dataKey="imports"
                        position="right"
                        formatter={(val) => formatCompactCurrency(Number(val), currency, { decimals: 1 })}
                        style={{
                          fill: '#1E3A8A',
                          fontSize: 10,
                          fontFamily: 'IBM Plex Mono',
                          fontWeight: 500,
                        }}
                      />
                    </Bar>
                  </>
                ) : chartMode === 'volume' ? (
                  <Bar dataKey="volume" name="Total Volume" radius={[0, 4, 4, 0]} maxBarSize={22}>
                    {topPartnersChartData.map((entry) => (
                      <Cell
                        key={`vol-bar-${entry.partnerEn}`}
                        fill={entry.isOtherCountries ? '#94A3B8' : '#0F2942'}
                      />
                    ))}
                    <LabelList
                      dataKey="volume"
                      position="right"
                      formatter={(val) => formatCompactCurrency(Number(val), currency)}
                      style={{
                        fill: '#334155',
                        fontSize: 11,
                        fontFamily: 'IBM Plex Mono',
                        fontWeight: 500,
                      }}
                    />
                  </Bar>
                ) : (
                  <Bar dataKey="balance" name="Net Balance" radius={[0, 4, 4, 0]} maxBarSize={22}>
                    {topPartnersChartData.map((entry) => (
                      <Cell
                        key={`bal-bar-${entry.partnerEn}`}
                        fill={
                          entry.isOtherCountries
                            ? '#94A3B8'
                            : entry.balance >= 0
                            ? '#059669'
                            : '#E11D48'
                        }
                      />
                    ))}
                    <LabelList
                      dataKey="balance"
                      position="right"
                      formatter={(val) =>
                        formatCompactCurrency(Number(val), currency, { signed: true, decimals: 1 })
                      }
                      style={{
                        fill: '#334155',
                        fontSize: 11,
                        fontFamily: 'IBM Plex Mono',
                        fontWeight: 500,
                      }}
                    />
                  </Bar>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Polished Sortable Partner Summary Table */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-sm transition-shadow">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F2942]">
                Partner Country Trade Summary ({filteredAndSortedTableRows.length} Partners)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any row to isolate its bilateral monthly trend above · Coverage Ratio = Exports / Imports
              </p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative w-full sm:w-60">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="Search partner (EN or Khmer)..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20 focus:border-[#0F2942]"
                />
              </div>
              {totals.hasProvisional && (
                <VersionBadge version="Provisional" size="sm" />
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4 w-16">
                    <button
                      type="button"
                      onClick={() => handleSort('rank')}
                      className="inline-flex items-center hover:text-[#0F2942] cursor-pointer"
                    >
                      Rank {renderSortIcon('rank')}
                    </button>
                  </th>
                  <th className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => handleSort('partner')}
                      className="inline-flex items-center hover:text-[#0F2942] cursor-pointer"
                    >
                      Partner Country {renderSortIcon('partner')}
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('exports')}
                      className="inline-flex items-center justify-end hover:text-[#0F2942] cursor-pointer"
                    >
                      Export ({currency}) {renderSortIcon('exports')}
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('imports')}
                      className="inline-flex items-center justify-end hover:text-[#0F2942] cursor-pointer"
                    >
                      Import ({currency}) {renderSortIcon('imports')}
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('balance')}
                      className="inline-flex items-center justify-end hover:text-[#0F2942] cursor-pointer"
                    >
                      Trade Balance {renderSortIcon('balance')}
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('volume')}
                      className="inline-flex items-center justify-end hover:text-[#0F2942] cursor-pointer"
                    >
                      Trade Volume {renderSortIcon('volume')}
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('ratio')}
                      className="inline-flex items-center justify-end hover:text-[#0F2942] cursor-pointer"
                    >
                      Coverage Ratio {renderSortIcon('ratio')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {filteredAndSortedTableRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                      No trading partners match &ldquo;{tableSearch}&rdquo;.
                    </td>
                  </tr>
                ) : (
                  filteredAndSortedTableRows.map((row) => {
                    const isSelected = selectedPartner === row.partnerEn;
                    const ratioBadgeClass =
                      row.coverageRatio >= 1.0
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : row.coverageRatio >= 0.5
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200';
                    const volBarPct = Math.max(3, (row.volume / maxPartnerVolume) * 100);

                    return (
                      <tr
                        key={row.partnerEn}
                        onClick={() =>
                          setSelectedPartner((prev) =>
                            prev === row.partnerEn ? 'ALL' : row.partnerEn
                          )
                        }
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-teal-50/60'
                            : row.isOtherCountries
                            ? 'bg-slate-50/80 hover:bg-slate-100/80'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center justify-center min-w-[26px] px-1.5 py-0.5 rounded-full font-mono tabular-nums text-[11px] font-semibold ${
                              row.isOtherCountries
                                ? 'bg-slate-200 text-slate-600'
                                : row.computedRank <= 3
                                ? 'bg-[#0F2942] text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            #{row.computedRank}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900 leading-snug">
                            {row.partnerEn}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <span className="font-khmer">{row.partnerKm}</span>
                            {row.isOtherCountries && (
                              <span className="text-[11px] text-slate-400">· Residual</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-[#0D9488]">
                          {formatCompactCurrency(row.exports, currency)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-[#1E3A8A]">
                          {formatCompactCurrency(row.imports, currency)}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums font-semibold ${
                            row.balance >= 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {formatCompactCurrency(row.balance, currency, { signed: true })}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="flex flex-col items-end gap-1">
                            <div className="font-mono tabular-nums text-slate-800 text-xs font-medium">
                              {formatCompactCurrency(row.volume, currency)}
                              <span className="text-slate-400 ml-1">
                                ({formatPercent(row.sharePct)})
                              </span>
                            </div>
                            <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  row.isOtherCountries ? 'bg-slate-400' : 'bg-[#0F2942]'
                                }`}
                                style={{ width: `${volBarPct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full border font-mono tabular-nums text-[11px] font-semibold ${ratioBadgeClass}`}
                          >
                            {formatRatio(row.coverageRatio)}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-xs text-[#0F2942]">
                  <td className="py-3 px-4" colSpan={2}>
                    Total (Active Filter Slice)
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0D9488]">
                    {formatExactCurrency(
                      partnerSummaries.reduce((s, r) => s + r.exports, 0),
                      currency,
                      { decimals: 0 }
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#1E3A8A]">
                    {formatExactCurrency(
                      partnerSummaries.reduce((s, r) => s + r.imports, 0),
                      currency,
                      { decimals: 0 }
                    )}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums ${
                      partnerSummaries.reduce((s, r) => s + r.balance, 0) >= 0
                        ? 'text-emerald-700'
                        : 'text-rose-600'
                    }`}
                  >
                    {formatCompactCurrency(
                      partnerSummaries.reduce((s, r) => s + r.balance, 0),
                      currency,
                      { signed: true }
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatCompactCurrency(
                      partnerSummaries.reduce((s, r) => s + r.volume, 0),
                      currency
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {formatRatio(
                      partnerSummaries.reduce((s, r) => s + r.imports, 0) > 0
                        ? partnerSummaries.reduce((s, r) => s + r.exports, 0) /
                            partnerSummaries.reduce((s, r) => s + r.imports, 0)
                        : 0
                    )}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>

      {/* GDCE Methodology Footnote */}
      <footer className="text-xs text-slate-500 pt-2 border-t border-slate-200 leading-relaxed">
        <strong>Methodology Footnote (GDCE / Cambodia DataEF):</strong> All international trade statistics exclude non-monetary gold. Each monthly observation contains 21 partner records (Top 20 partners ranked by monthly trade volume plus &ldquo;Other countries&rdquo; ranked 21st). Statistical releases for 2021 and 2024 are <strong>Final</strong>; 2022, 2023, and 2025 are <strong>Provisional</strong> and remain subject to customs revision.
      </footer>
    </div>
  );
}
