import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  CalendarCheck2,
  Info,
  Search,
  Store,
} from 'lucide-react';
import { CombinedProvinceRow, EnterpriseRow, MarketRow } from '../types/data';
import { combineProvincialData } from '../utils/csvCleaner';
import { formatInteger, formatPercent } from '../utils/formatters';

interface ProvincialViewProps {
  enterprises: EnterpriseRow[];
  markets: MarketRow[];
}

type ProvincialMode = 'enterprises' | 'markets' | 'combined';
type SortField =
  | 'rank'
  | 'province'
  | 'enterprises'
  | 'enterpriseShare'
  | 'markets'
  | 'marketShare'
  | 'ratio';

interface ScatterPoint extends CombinedProvinceRow {
  xPlot: number;
  yPlot: number;
  isCapital: boolean;
  labelRole: 'capital' | 'standout_top' | 'standout_low' | 'none';
  labelAnchor: 'left' | 'right' | 'top';
}

export function ProvincialView({ enterprises, markets }: ProvincialViewProps) {
  const [mode, setMode] = useState<ProvincialMode>('enterprises');
  const [useLogScale, setUseLogScale] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('enterprises');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const combinedRows = useMemo(
    () => combineProvincialData(enterprises, markets),
    [enterprises, markets]
  );

  const totals = useMemo(() => {
    const totalEnt = combinedRows.reduce((s, r) => s + r.number_of_enterprises, 0);
    const totalMkt = combinedRows.reduce((s, r) => s + r.total_amount_of_market, 0);
    const topEntRow = [...combinedRows].sort(
      (a, b) => b.number_of_enterprises - a.number_of_enterprises
    )[0];
    const topMktRow = [...combinedRows].sort(
      (a, b) => b.total_amount_of_market - a.total_amount_of_market
    )[0];

    const entValues = combinedRows.map((r) => r.number_of_enterprises).sort((a, b) => a - b);
    const mktValues = combinedRows.map((r) => r.total_amount_of_market).sort((a, b) => a - b);
    const mid = Math.floor(combinedRows.length / 2);
    const medianEnt = entValues.length ? entValues[mid] : 0;
    const medianMkt = mktValues.length ? mktValues[mid] : 0;

    return {
      totalEnt,
      totalMkt,
      topEntRow,
      topMktRow,
      medianEnt,
      medianMkt,
    };
  }, [combinedRows]);

  const top10ChartData = useMemo(() => {
    const sorted = [...combinedRows].sort((a, b) => {
      if (mode === 'markets') return b.total_amount_of_market - a.total_amount_of_market;
      return b.number_of_enterprises - a.number_of_enterprises;
    });
    return sorted.slice(0, 10).map((row) => ({
      ...row,
      enterpriseLabel: `${formatInteger(row.number_of_enterprises)} (${formatPercent(row.enterpriseSharePct)})`,
      marketLabel: `${formatInteger(row.total_amount_of_market)} (${formatPercent(row.marketSharePct)})`,
    }));
  }, [combinedRows, mode]);

  const scatterData = useMemo<ScatterPoint[]>(() => {
    const lowestEnt = [...combinedRows].sort(
      (a, b) => a.number_of_enterprises - b.number_of_enterprises
    )[0]?.capital_province_en;

    const topMarketNonCapital = [...combinedRows]
      .filter((r) => !r.capital_province_en.toLowerCase().includes('phnom penh'))
      .sort((a, b) => b.total_amount_of_market - a.total_amount_of_market)[0]
      ?.capital_province_en;

    const topEntNonCapital = [...combinedRows]
      .filter((r) => !r.capital_province_en.toLowerCase().includes('phnom penh'))
      .sort((a, b) => b.number_of_enterprises - a.number_of_enterprises)[0]
      ?.capital_province_en;

    const thirdStandout = [...combinedRows]
      .filter(
        (r) =>
          !r.capital_province_en.toLowerCase().includes('phnom penh') &&
          r.capital_province_en !== topMarketNonCapital &&
          r.capital_province_en !== topEntNonCapital
      )
      .sort((a, b) => b.number_of_enterprises - a.number_of_enterprises)[0]
      ?.capital_province_en;

    return combinedRows.map((row) => {
      const isCapital = row.capital_province_en.toLowerCase().includes('phnom penh');
      let labelRole: ScatterPoint['labelRole'] = 'none';
      let labelAnchor: ScatterPoint['labelAnchor'] = 'top';

      if (isCapital) {
        labelRole = 'capital';
        labelAnchor = 'left';
      } else if (
        row.capital_province_en === topEntNonCapital ||
        row.capital_province_en === topMarketNonCapital ||
        row.capital_province_en === thirdStandout
      ) {
        labelRole = 'standout_top';
        labelAnchor = row.capital_province_en === thirdStandout ? 'right' : 'top';
      } else if (row.capital_province_en === lowestEnt) {
        labelRole = 'standout_low';
        labelAnchor = 'right';
      }

      return {
        ...row,
        xPlot: useLogScale ? Math.max(1, row.number_of_enterprises) : row.number_of_enterprises,
        yPlot: useLogScale ? Math.max(1, row.total_amount_of_market) : row.total_amount_of_market,
        isCapital,
        labelRole,
        labelAnchor,
      };
    });
  }, [combinedRows, useLogScale]);

  const filteredAndSortedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? combinedRows.filter(
          (r) =>
            r.capital_province_en.toLowerCase().includes(q) ||
            r.capital_province_kh.toLowerCase().includes(q)
        )
      : [...combinedRows];

    filtered.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'rank':
          cmp =
            mode === 'markets'
              ? a.marketRank - b.marketRank
              : a.enterpriseRank - b.enterpriseRank;
          break;
        case 'province':
          cmp = a.capital_province_en.localeCompare(b.capital_province_en);
          break;
        case 'enterprises':
        case 'enterpriseShare':
          cmp = a.number_of_enterprises - b.number_of_enterprises;
          break;
        case 'markets':
        case 'marketShare':
          cmp = a.total_amount_of_market - b.total_amount_of_market;
          break;
        case 'ratio':
          cmp = (a.enterprisesPerMarket ?? 0) - (b.enterprisesPerMarket ?? 0);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return filtered;
  }, [combinedRows, searchQuery, sortField, sortDir, mode]);

  const handleModeChange = (nextMode: ProvincialMode) => {
    setMode(nextMode);
    if (nextMode === 'markets') {
      setSortField('markets');
      setSortDir('desc');
    } else if (nextMode === 'enterprises') {
      setSortField('enterprises');
      setSortDir('desc');
    }
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'province' || field === 'rank' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-slate-400 inline ml-1" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#0F2942] inline ml-1" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#0F2942] inline ml-1" aria-hidden="true" />
    );
  };

  return (
    <div className="space-y-6">
      {/* Polished Segmented Control Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#0F2942]">
            2024 Cross-Sectional Provincial Explorer ({combinedRows.length} Jurisdictions)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Compare enterprise registration and municipal market distribution across all 25 provinces
          </p>
        </div>

        <div
          className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 self-start md:self-auto"
          role="tablist"
          aria-label="Provincial dataset view mode"
        >
          {(
            [
              { id: 'enterprises', label: 'Enterprises 2024' },
              { id: 'markets', label: 'Markets 2024' },
              { id: 'combined', label: 'Combined Comparison' },
            ] as Array<{ id: ProvincialMode; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mode === tab.id}
              onClick={() => handleModeChange(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                mode === tab.id
                  ? 'bg-[#0F2942] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#0F2942]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* 4 Crisp Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-sm transition-shadow">
          <div className={`h-[3px] ${mode === 'markets' ? 'bg-[#0D9488]' : 'bg-[#0F2942]'}`} />
          <div className="p-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500">
                {mode === 'markets'
                  ? 'National Total Markets'
                  : mode === 'enterprises'
                  ? 'National Total Enterprises'
                  : 'National Totals (Ent. / Mkt.)'}
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#0F2942] mt-1.5">
                {mode === 'markets'
                  ? formatInteger(totals.totalMkt)
                  : mode === 'enterprises'
                  ? formatInteger(totals.totalEnt)
                  : `${formatInteger(totals.totalEnt)} / ${formatInteger(totals.totalMkt)}`}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                {totals.totalMkt > 0
                  ? `${(totals.totalEnt / totals.totalMkt).toFixed(1)} enterprises per market`
                  : '25 jurisdictions'}
              </p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-[#0F2942] flex items-center justify-center shrink-0">
              {mode === 'markets' ? (
                <Store className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Building2 className="w-4 h-4" aria-hidden="true" />
              )}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-sm transition-shadow">
          <div className="h-[3px] bg-[#0D9488]" />
          <div className="p-4">
            <p className="text-xs font-medium text-slate-500">Top Province Share %</p>
            <p className="text-xl font-bold font-mono tabular-nums text-[#0F2942] mt-1.5">
              {mode === 'markets'
                ? formatPercent(totals.topMktRow?.marketSharePct ?? 0)
                : formatPercent(totals.topEntRow?.enterpriseSharePct ?? 0)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 truncate">
              {mode === 'markets'
                ? `${totals.topMktRow?.capital_province_en ?? '—'} (${formatInteger(totals.topMktRow?.total_amount_of_market ?? 0)} markets)`
                : `${totals.topEntRow?.capital_province_en ?? '—'} (${formatInteger(totals.topEntRow?.number_of_enterprises ?? 0)} ent.)`}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-sm transition-shadow">
          <div className="h-[3px] bg-[#1E3A8A]" />
          <div className="p-4">
            <p className="text-xs font-medium text-slate-500">Median Across 25 Provinces</p>
            <p className="text-xl font-bold font-mono tabular-nums text-[#0F2942] mt-1.5">
              {mode === 'markets'
                ? formatInteger(totals.medianMkt)
                : mode === 'enterprises'
                ? formatInteger(totals.medianEnt)
                : `${formatInteger(totals.medianEnt)} / ${formatInteger(totals.medianMkt)}`}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {mode === 'markets'
                ? 'Median markets per province'
                : mode === 'enterprises'
                ? 'Median enterprises per province'
                : 'Enterprises / Markets median'}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-sm transition-shadow">
          <div className="h-[3px] bg-emerald-600" />
          <div className="p-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500">Active Scope</p>
              <p className="text-xl font-bold font-display text-[#0F2942] mt-1.5">
                2024 Snapshot
              </p>
              <p className="text-[11px] text-emerald-700 font-medium mt-1">
                {combinedRows.length}/25 provinces validated
              </p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <CalendarCheck2 className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Visual Analysis: Top 10 Ranked Bar + Enterprises vs Markets Scatter */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Ranked Top 10 Horizontal Bar Chart with Direct Count & Share Labels */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 hover:shadow-sm transition-shadow flex flex-col">
          <div className="pb-4 border-b border-slate-100">
            <h3 className="text-[15px] font-semibold text-[#0F2942]">
              {mode === 'enterprises'
                ? 'Top 10 Provinces by Registered Enterprises (2024)'
                : mode === 'markets'
                ? 'Top 10 Provinces by Total Markets (2024)'
                : 'Top 10 Provinces: Share of National Enterprises vs. Markets (%)'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {mode === 'combined'
                ? 'Normalized percentage shares enabling direct cross-indicator comparison'
                : 'Exact provincial count and national share percentage labeled directly on each bar'}
            </p>
          </div>

          <div className="h-[360px] w-full mt-3 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={top10ChartData}
                layout="vertical"
                margin={{
                  top: 6,
                  right: mode === 'combined' ? 24 : 112,
                  left: 8,
                  bottom: 6,
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: '#64748b', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                  tickFormatter={(v) =>
                    mode === 'combined' ? `${v}%` : formatInteger(Number(v))
                  }
                />
                <YAxis
                  type="category"
                  dataKey="capital_province_en"
                  width={124}
                  tick={{ fill: '#0f172a', fontSize: 12, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload as CombinedProvinceRow;
                    return (
                      <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-md text-xs space-y-1.5 min-w-[230px]">
                        <div className="pb-1.5 border-b border-slate-100">
                          <div className="font-semibold text-[#0F2942]">
                            {item.capital_province_en}
                          </div>
                          <div className="font-khmer text-[11px] text-slate-500">
                            {item.capital_province_kh}
                          </div>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Enterprises</span>
                          <span className="font-mono tabular-nums font-semibold text-[#0F2942]">
                            {formatInteger(item.number_of_enterprises)} (
                            {formatPercent(item.enterpriseSharePct)})
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Markets</span>
                          <span className="font-mono tabular-nums font-semibold text-[#0D9488]">
                            {formatInteger(item.total_amount_of_market)} (
                            {formatPercent(item.marketSharePct)})
                          </span>
                        </div>
                      </div>
                    );
                  }}
                />
                {mode === 'combined' ? (
                  <>
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                    <Bar
                      dataKey="enterpriseSharePct"
                      name="Enterprise Share %"
                      fill="#0F2942"
                      radius={[0, 3, 3, 0]}
                      maxBarSize={12}
                    />
                    <Bar
                      dataKey="marketSharePct"
                      name="Market Share %"
                      fill="#0D9488"
                      radius={[0, 3, 3, 0]}
                      maxBarSize={12}
                    />
                  </>
                ) : (
                  <Bar
                    dataKey={
                      mode === 'markets' ? 'total_amount_of_market' : 'number_of_enterprises'
                    }
                    radius={[0, 4, 4, 0]}
                    maxBarSize={22}
                  >
                    {top10ChartData.map((entry, idx) => (
                      <Cell
                        key={entry.capital_province_en}
                        fill={
                          mode === 'markets'
                            ? idx === 0
                              ? '#0F766E'
                              : '#0D9488'
                            : idx === 0
                            ? '#0F2942'
                            : '#1E3A8A'
                        }
                      />
                    ))}
                    <LabelList
                      dataKey={mode === 'markets' ? 'marketLabel' : 'enterpriseLabel'}
                      position="right"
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

        {/* Right: Enterprises vs Markets Scatter Plot with Linear / Log Scale Toggle & Smart Labels */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 hover:shadow-sm transition-shadow flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-[15px] font-semibold text-[#0F2942]">
                Enterprises vs. Markets by Province (2024)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                All 25 provinces · Use Log Scale to inspect the 24 provinces clearly without Phnom Penh compression
              </p>
            </div>

            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md border border-slate-200 shrink-0">
              <button
                type="button"
                onClick={() => setUseLogScale(false)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                  !useLogScale
                    ? 'bg-white text-[#0F2942] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Linear Scale
              </button>
              <button
                type="button"
                onClick={() => setUseLogScale(true)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                  useLogScale
                    ? 'bg-[#0F2942] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Log Scale
              </button>
            </div>
          </div>

          <div className="h-[300px] w-full mt-3 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 22, right: 26, bottom: 24, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  dataKey="xPlot"
                  name="Enterprises"
                  scale={useLogScale ? 'log' : 'auto'}
                  domain={useLogScale ? ['auto', 'auto'] : [0, 'auto']}
                  tick={{ fill: '#64748b', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                  tickFormatter={(v) => formatInteger(Number(v))}
                  label={{
                    value: useLogScale
                      ? 'Registered Enterprises (Log Scale)'
                      : 'Registered Enterprises (2024)',
                    position: 'insideBottom',
                    offset: -14,
                    fill: '#475569',
                    fontSize: 11,
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="yPlot"
                  name="Markets"
                  scale={useLogScale ? 'log' : 'auto'}
                  domain={useLogScale ? ['auto', 'auto'] : [0, 'auto']}
                  tick={{ fill: '#64748b', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                  tickFormatter={(v) => formatInteger(Number(v))}
                  label={{
                    value: useLogScale ? 'Markets (Log)' : 'Markets',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#475569',
                    fontSize: 11,
                  }}
                />
                <ZAxis range={[70, 70]} />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload as CombinedProvinceRow;
                    return (
                      <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-md text-xs space-y-1.5 min-w-[230px]">
                        <div className="pb-1.5 border-b border-slate-100">
                          <div className="font-semibold text-[#0F2942]">
                            {item.capital_province_en}
                          </div>
                          <div className="font-khmer text-[11px] text-slate-500">
                            {item.capital_province_kh}
                          </div>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Enterprises (2024)</span>
                          <span className="font-mono tabular-nums font-semibold text-[#0F2942]">
                            {formatInteger(item.number_of_enterprises)} (#{item.enterpriseRank})
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">Markets (2024)</span>
                          <span className="font-mono tabular-nums font-semibold text-[#0D9488]">
                            {formatInteger(item.total_amount_of_market)} (#{item.marketRank})
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 pt-1 border-t border-slate-100">
                          <span className="text-slate-500">Enterprises / Market</span>
                          <span className="font-mono tabular-nums text-slate-700">
                            {item.enterprisesPerMarket !== null
                              ? item.enterprisesPerMarket.toFixed(1)
                              : '—'}
                          </span>
                        </div>
                      </div>
                    );
                  }}
                />
                <Scatter
                  name="Provinces"
                  data={scatterData}
                  shape={(props: unknown) => {
                    const p = props as { cx?: number; cy?: number; payload?: ScatterPoint };
                    const cx = p.cx ?? 0;
                    const cy = p.cy ?? 0;
                    const item = p.payload;
                    if (!item) return <g />;

                    const fill = item.isCapital ? '#D97706' : '#0D9488';
                    const radius = item.isCapital ? 6.5 : 5;
                    const showLabel =
                      item.isCapital ||
                      (useLogScale && item.labelRole !== 'none') ||
                      (!useLogScale && item.labelRole === 'standout_top');

                    let dx = 0;
                    let dy = -10;
                    let textAnchor: 'start' | 'middle' | 'end' = 'middle';
                    if (item.labelAnchor === 'left') {
                      dx = -10;
                      dy = 4;
                      textAnchor = 'end';
                    } else if (item.labelAnchor === 'right') {
                      dx = 9;
                      dy = 4;
                      textAnchor = 'start';
                    }

                    return (
                      <g>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={radius}
                          fill={fill}
                          fillOpacity={0.88}
                          stroke="#ffffff"
                          strokeWidth={1.5}
                        />
                        {showLabel && (
                          <text
                            x={cx + dx}
                            y={cy + dy}
                            textAnchor={textAnchor}
                            fill={item.isCapital ? '#92400E' : '#334155'}
                            fontSize={10.5}
                            fontWeight={item.isCapital ? 700 : 600}
                            style={{ pointerEvents: 'none' }}
                          >
                            {item.capital_province_en}
                          </text>
                        )}
                      </g>
                    );
                  }}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>

          {/* Subtle Amber Info Callout */}
          <div className="mt-3 bg-amber-50/75 border border-amber-200/80 rounded-md px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] text-amber-900 leading-relaxed">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Cross-Dataset Reporting Caveat:</strong> Comparing Enterprises (2024) against Markets (2024) assumes compatible 2024 provincial reporting coverage across both Cambodia DataEF surveys. Toggle <strong>Log Scale</strong> above to separate the 24 provinces from Phnom Penh (amber).
            </span>
          </div>
        </div>
      </section>

      {/* Full 25-Province Searchable & Sortable Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden hover:shadow-sm transition-shadow">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold text-[#0F2942]">
              Complete Provincial Directory (2024 · {filteredAndSortedRows.length} of{' '}
              {combinedRows.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              English official name with Khmer subtitle · Right-aligned integers and national share proportion bars
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search province (EN or Khmer)..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20 focus:border-[#0F2942]"
            />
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
                    onClick={() => handleSort('province')}
                    className="inline-flex items-center hover:text-[#0F2942] cursor-pointer"
                  >
                    Capital / Province {renderSortIcon('province')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('enterprises')}
                    className="inline-flex items-center justify-end hover:text-[#0F2942] cursor-pointer"
                  >
                    Enterprises {renderSortIcon('enterprises')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('enterpriseShare')}
                    className="inline-flex items-center justify-end hover:text-[#0F2942] cursor-pointer"
                  >
                    % of National Total {renderSortIcon('enterpriseShare')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('markets')}
                    className="inline-flex items-center justify-end hover:text-[#0F2942] cursor-pointer"
                  >
                    Markets {renderSortIcon('markets')}
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('marketShare')}
                    className="inline-flex items-center justify-end hover:text-[#0F2942] cursor-pointer"
                  >
                    % of National Markets {renderSortIcon('marketShare')}
                  </button>
                </th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('ratio')}
                    className="inline-flex items-center justify-end hover:text-[#0F2942] cursor-pointer"
                  >
                    Ent / Mkt {renderSortIcon('ratio')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {filteredAndSortedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                    No provinces match &ldquo;{searchQuery}&rdquo;.
                  </td>
                </tr>
              ) : (
                filteredAndSortedRows.map((row) => {
                  const displayRank = mode === 'markets' ? row.marketRank : row.enterpriseRank;
                  return (
                    <tr
                      key={row.capital_province_en}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center justify-center min-w-[26px] px-1.5 py-0.5 rounded-full font-mono tabular-nums text-[11px] font-semibold ${
                            displayRank <= 3
                              ? 'bg-[#0F2942] text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          #{displayRank}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900 leading-snug">
                          {row.capital_province_en}
                        </div>
                        <div className="font-khmer text-xs text-slate-500">
                          {row.capital_province_kh}
                        </div>
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums ${
                          mode === 'enterprises' || mode === 'combined'
                            ? 'font-semibold text-[#0F2942]'
                            : 'text-slate-700'
                        }`}
                      >
                        {formatInteger(row.number_of_enterprises)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-700">
                        <div className="inline-flex items-center justify-end gap-2.5">
                          <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden hidden sm:block">
                            <div
                              className="h-full bg-[#0F2942] rounded-full"
                              style={{
                                width: `${Math.min(100, Math.max(2, row.enterpriseSharePct * 2))}%`,
                              }}
                            />
                          </div>
                          <span className="w-11 text-right">
                            {formatPercent(row.enterpriseSharePct)}
                          </span>
                        </div>
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums ${
                          mode === 'markets' || mode === 'combined'
                            ? 'font-semibold text-[#0D9488]'
                            : 'text-slate-700'
                        }`}
                      >
                        {formatInteger(row.total_amount_of_market)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-700">
                        <div className="inline-flex items-center justify-end gap-2.5">
                          <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden hidden sm:block">
                            <div
                              className="h-full bg-[#0D9488] rounded-full"
                              style={{
                                width: `${Math.min(100, Math.max(2, row.marketSharePct * 3))}%`,
                              }}
                            />
                          </div>
                          <span className="w-11 text-right">
                            {formatPercent(row.marketSharePct)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600">
                        {row.enterprisesPerMarket !== null
                          ? row.enterprisesPerMarket.toFixed(1)
                          : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-xs text-[#0F2942]">
                <td className="py-3 px-4" colSpan={2}>
                  National Total ({combinedRows.length} Jurisdictions)
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {formatInteger(totals.totalEnt)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">100.0%</td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0D9488]">
                  {formatInteger(totals.totalMkt)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">100.0%</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">
                  {totals.totalMkt > 0 ? (totals.totalEnt / totals.totalMkt).toFixed(1) : '—'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
}
