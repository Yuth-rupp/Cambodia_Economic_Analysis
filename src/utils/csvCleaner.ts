import Papa from 'papaparse';
import {
  CleanedDatasetBundle,
  CombinedProvinceRow,
  ConversionExample,
  DatasetAuditSummary,
  EnterpriseRow,
  MarketRow,
  TradeArithmeticCheck,
  TradeArithmeticSummary,
  TradeRow,
} from '../types/data';
import {
  EXPECTED_FILENAMES,
  generateSampleEnterprisesCsv,
  generateSampleMarketsCsv,
  generateSampleTradeCsv,
} from '../data/sampleData';

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function normalizeHeader(header: string): string {
  return header.replace(/^\uFEFF/, '').trim().toLowerCase();
}

function isCompletelyBlankRow(row: Record<string, unknown>): boolean {
  const values = Object.values(row);
  if (values.length === 0) return true;
  return values.every((v) => v === null || v === undefined || String(v).trim() === '');
}

function parseNumeric(raw: unknown): { value: number; hadConversion: boolean; rawStr: string } {
  const rawStr = raw === null || raw === undefined ? '' : String(raw).trim();
  if (rawStr === '' || rawStr.toLowerCase() === 'null' || rawStr.toLowerCase() === 'na' || rawStr === '-') {
    return { value: 0, hadConversion: rawStr !== '0', rawStr };
  }
  const sanitized = rawStr.replace(/,/g, '').replace(/\s+/g, '');
  const parsed = Number(sanitized);
  if (!Number.isFinite(parsed)) {
    return { value: 0, hadConversion: true, rawStr };
  }
  return {
    value: parsed,
    hadConversion: sanitized !== String(parsed) || rawStr.includes(',') || rawStr.includes('.'),
    rawStr,
  };
}

function parseIntegerStrict(raw: unknown): { value: number; converted: boolean; rawStr: string } {
  const rawStr = raw === null || raw === undefined ? '' : String(raw).trim();
  const sanitized = rawStr.replace(/,/g, '').replace(/\s+/g, '');
  const parsed = Number(sanitized);
  if (!Number.isFinite(parsed)) {
    return { value: 0, converted: true, rawStr };
  }
  const intVal = Math.round(parsed);
  // Count as a type conversion whenever raw CSV string wasn't already a clean integer string (e.g. "1234.0", "1,234", or string-to-int)
  const converted = !/^-?\d+$/.test(rawStr) || typeof raw === 'string';
  return { value: intVal, converted, rawStr };
}

function parseMonthNumber(raw: unknown): number {
  const str = String(raw ?? '').trim().toLowerCase();
  const num = Number(str);
  if (Number.isFinite(num) && num >= 1 && num <= 12) return Math.round(num);
  return MONTH_NAME_MAP[str] ?? 0;
}

function normalizeVersion(raw: unknown, year: number): string {
  const text = String(raw ?? '').trim();
  if (!text) {
    return year === 2021 || year === 2024 ? 'Final' : 'Provisional';
  }
  const lower = text.toLowerCase();
  if (lower === 'final') return 'Final';
  if (lower.startsWith('prov')) return 'Provisional';
  return text;
}

function parseRawCsv(csvText: string): { headers: string[]; rows: Record<string, string>[] } {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: false, // Keep blank rows so we explicitly count and log their removal!
    transformHeader: (h) => normalizeHeader(h),
  });

  const headers = (parsed.meta.fields ?? []).map((f) => normalizeHeader(f)).filter(Boolean);
  // Remove the final phantom empty line produced only by a trailing newline if it has 0 keys
  const rows = parsed.data.filter((row, idx) => {
    if (idx === parsed.data.length - 1) {
      const keys = Object.keys(row);
      if (keys.length === 1 && row[keys[0]] === '' && headers.length > 1) {
        return false;
      }
    }
    return true;
  });

  return { headers, rows };
}

export function cleanEnterprisesCsv(
  csvText: string,
  activeFilename: string,
  sourceType: 'sample' | 'uploaded'
): { rows: EnterpriseRow[]; audit: DatasetAuditSummary } {
  const { headers, rows: rawRows } = parseRawCsv(csvText);
  const required = ['capital_province_en', 'capital_province_kh', 'number_of_enterprises'];
  const missing = required.filter((col) => !headers.includes(col));

  const warnings: string[] = [];
  const errors: string[] = [];

  if (missing.length > 0) {
    errors.push(`Missing required columns: ${missing.join(', ')}`);
  }

  const blankRowNumbers: number[] = [];
  const cleanedRows: EnterpriseRow[] = [];
  const seenProvinces = new Set<string>();
  let duplicateRowsFlagged = 0;
  let typeConversionsApplied = 0;
  const conversionExamples: ConversionExample[] = [];

  rawRows.forEach((raw, idx) => {
    const csvRowNum = idx + 2; // 1-based + header row
    if (isCompletelyBlankRow(raw)) {
      blankRowNumbers.push(csvRowNum);
      return;
    }

    const provinceEn = String(raw['capital_province_en'] ?? '').trim();
    const provinceKh = String(raw['capital_province_kh'] ?? '').trim();
    if (!provinceEn && !provinceKh) {
      blankRowNumbers.push(csvRowNum);
      return;
    }

    const provinceKey = provinceEn.toLowerCase();
    if (seenProvinces.has(provinceKey)) {
      duplicateRowsFlagged += 1;
      warnings.push(`Duplicate province entry detected at row ${csvRowNum}: ${provinceEn}`);
    } else {
      seenProvinces.add(provinceKey);
    }

    const { value: enterprisesInt, converted, rawStr } = parseIntegerStrict(raw['number_of_enterprises']);
    if (converted) {
      typeConversionsApplied += 1;
      if (conversionExamples.length < 4) {
        conversionExamples.push({
          rowNumber: csvRowNum,
          column: 'number_of_enterprises',
          rawValue: `"${rawStr}"`,
          cleanedValue: String(enterprisesInt),
        });
      }
    }

    cleanedRows.push({
      capital_province_en: provinceEn,
      capital_province_kh: provinceKh,
      number_of_enterprises: enterprisesInt,
      sourceRowIndex: csvRowNum,
    });
  });

  const distinctProvinces = seenProvinces.size;
  const provincesValid = distinctProvinces === 25;
  if (!provincesValid && errors.length === 0) {
    warnings.push(`Expected 25 unique Cambodian provinces/capital, found ${distinctProvinces}.`);
  }

  const audit: DatasetAuditSummary = {
    key: 'enterprises',
    label: 'Enterprises & Companies (2024)',
    expectedFilename: EXPECTED_FILENAMES.enterprises,
    activeFilename,
    sourceType,
    loadedAt: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    rawRowCount: rawRows.length,
    blankRowsRemoved: blankRowNumbers.length,
    blankRowNumbers,
    duplicateRowsFlagged,
    validRowCount: cleanedRows.length,
    typeConversionsApplied,
    conversionExamples,
    distinctProvinces,
    expectedProvinces: 25,
    provincesValid,
    warnings,
    errors,
  };

  return { rows: cleanedRows, audit };
}

export function cleanMarketsCsv(
  csvText: string,
  activeFilename: string,
  sourceType: 'sample' | 'uploaded'
): { rows: MarketRow[]; audit: DatasetAuditSummary } {
  const { headers, rows: rawRows } = parseRawCsv(csvText);
  const required = ['capital_province_en', 'capital_province_kh', 'total_amount_of_market'];
  const missing = required.filter((col) => !headers.includes(col));

  const warnings: string[] = [];
  const errors: string[] = [];

  if (missing.length > 0) {
    errors.push(`Missing required columns: ${missing.join(', ')}`);
  }

  const blankRowNumbers: number[] = [];
  const cleanedRows: MarketRow[] = [];
  const seenProvinces = new Set<string>();
  let duplicateRowsFlagged = 0;
  let typeConversionsApplied = 0;
  const conversionExamples: ConversionExample[] = [];

  rawRows.forEach((raw, idx) => {
    const csvRowNum = idx + 2;
    if (isCompletelyBlankRow(raw)) {
      blankRowNumbers.push(csvRowNum);
      return;
    }

    const provinceEn = String(raw['capital_province_en'] ?? '').trim();
    const provinceKh = String(raw['capital_province_kh'] ?? '').trim();
    if (!provinceEn && !provinceKh) {
      blankRowNumbers.push(csvRowNum);
      return;
    }

    const provinceKey = provinceEn.toLowerCase();
    if (seenProvinces.has(provinceKey)) {
      duplicateRowsFlagged += 1;
      warnings.push(`Duplicate province entry detected at row ${csvRowNum}: ${provinceEn}`);
    } else {
      seenProvinces.add(provinceKey);
    }

    const { value: marketsInt, converted, rawStr } = parseIntegerStrict(raw['total_amount_of_market']);
    if (converted) {
      typeConversionsApplied += 1;
      if (conversionExamples.length < 4) {
        conversionExamples.push({
          rowNumber: csvRowNum,
          column: 'total_amount_of_market',
          rawValue: `"${rawStr}"`,
          cleanedValue: String(marketsInt),
        });
      }
    }

    cleanedRows.push({
      capital_province_en: provinceEn,
      capital_province_kh: provinceKh,
      total_amount_of_market: marketsInt,
      sourceRowIndex: csvRowNum,
    });
  });

  const distinctProvinces = seenProvinces.size;
  const provincesValid = distinctProvinces === 25;
  if (!provincesValid && errors.length === 0) {
    warnings.push(`Expected 25 unique Cambodian provinces/capital, found ${distinctProvinces}.`);
  }

  const audit: DatasetAuditSummary = {
    key: 'markets',
    label: 'Markets Inventory (2024)',
    expectedFilename: EXPECTED_FILENAMES.markets,
    activeFilename,
    sourceType,
    loadedAt: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    rawRowCount: rawRows.length,
    blankRowsRemoved: blankRowNumbers.length,
    blankRowNumbers,
    duplicateRowsFlagged,
    validRowCount: cleanedRows.length,
    typeConversionsApplied,
    conversionExamples,
    distinctProvinces,
    expectedProvinces: 25,
    provincesValid,
    warnings,
    errors,
  };

  return { rows: cleanedRows, audit };
}

export function cleanTradeCsv(
  csvText: string,
  activeFilename: string,
  sourceType: 'sample' | 'uploaded'
): { rows: TradeRow[]; audit: DatasetAuditSummary; arithmetic: TradeArithmeticSummary } {
  const { headers, rows: rawRows } = parseRawCsv(csvText);
  const required = [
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
  ];
  const missing = required.filter((col) => !headers.includes(col));

  const warnings: string[] = [];
  const errors: string[] = [];
  if (missing.length > 0) {
    errors.push(`Missing required columns: ${missing.join(', ')}`);
  }

  const blankRowNumbers: number[] = [];
  const cleanedRows: TradeRow[] = [];
  const arithmeticRows: TradeArithmeticCheck[] = [];
  const monthCounts = new Map<string, number>();
  const yearSet = new Set<number>();
  const versionByYear: Record<number, { version: string; rowCount: number }> = {};

  let typeConversionsApplied = 0;
  const conversionExamples: ConversionExample[] = [];
  let otherCountriesRows = 0;
  let otherCountriesRankedLast = true;

  let exactBalanceMatches = 0;
  let exactVolumeMatches = 0;
  let exactBothMatches = 0;
  let roundingDiffRows = 0;
  let materialMismatchRows = 0;
  let maxBalanceDiffUsd = 0;
  let maxVolumeDiffUsd = 0;
  let khrExactBothMatches = 0;

  rawRows.forEach((raw, idx) => {
    const csvRowNum = idx + 2;
    if (isCompletelyBlankRow(raw)) {
      blankRowNumbers.push(csvRowNum);
      return;
    }

    const refYear = Math.round(parseNumeric(raw['ref_year']).value);
    const refMonth = parseMonthNumber(raw['ref_month']);
    const partnerEn = String(raw['partner_country_en'] ?? '').trim();
    const partnerKm = String(raw['partner_country_km'] ?? '').trim();

    if (!refYear || !refMonth || !partnerEn) {
      blankRowNumbers.push(csvRowNum);
      return;
    }

    const expUsd = parseNumeric(raw['export_usd']).value;
    const impUsd = parseNumeric(raw['import_usd']).value;
    const expKhr = parseNumeric(raw['export_khr']).value;
    const impKhr = parseNumeric(raw['import_khr']).value;
    const balUsd = parseNumeric(raw['trade_balance_usd']).value;
    const balKhr = parseNumeric(raw['trade_balance_khr']).value;
    const volUsd = parseNumeric(raw['trade_volume_usd']).value;
    const volKhr = parseNumeric(raw['trade_volume_khr']).value;
    const expImpRatio = parseNumeric(raw['exp_imp_ratio']).value;
    const expImpPct = parseNumeric(raw['exp_imp_percent']).value;
    const rankRes = parseIntegerStrict(raw['rank']);
    const rank = rankRes.value;
    const version = normalizeVersion(raw['version'], refYear);

    // Track numeric casts on first few rows for audit log visibility
    typeConversionsApplied += 1;
    if (conversionExamples.length < 3) {
      conversionExamples.push({
        rowNumber: csvRowNum,
        column: 'export_usd / rank',
        rawValue: `"${String(raw['export_usd'] ?? '').trim()}" / "${rankRes.rawStr}"`,
        cleanedValue: `${expUsd.toFixed(2)} / ${rank}`,
      });
    }

    const periodKey = `${refYear}-${String(refMonth).padStart(2, '0')}`;
    const isOther = partnerEn.toLowerCase().includes('other countr');
    if (isOther) {
      otherCountriesRows += 1;
      if (rank !== 21) {
        otherCountriesRankedLast = false;
      }
    }

    const isProvisional = version.toLowerCase().startsWith('prov');

    yearSet.add(refYear);
    monthCounts.set(periodKey, (monthCounts.get(periodKey) ?? 0) + 1);

    if (!versionByYear[refYear]) {
      versionByYear[refYear] = { version, rowCount: 0 };
    }
    versionByYear[refYear].rowCount += 1;

    cleanedRows.push({
      ref_year: refYear,
      ref_month: refMonth,
      periodKey,
      partner_country_en: partnerEn,
      partner_country_km: partnerKm,
      export_usd: expUsd,
      import_usd: impUsd,
      export_khr: expKhr,
      import_khr: impKhr,
      trade_balance_usd: balUsd,
      trade_balance_khr: balKhr,
      trade_volume_usd: volUsd,
      trade_volume_khr: volKhr,
      exp_imp_ratio: expImpRatio,
      exp_imp_percent: expImpPct,
      rank,
      version,
      isOtherCountries: isOther,
      isProvisional,
      sourceRowIndex: csvRowNum,
    });

    // Arithmetic checks
    const expectedBalanceUsd = Number((expUsd - impUsd).toFixed(4));
    const balanceDiffUsd = Number((balUsd - expectedBalanceUsd).toFixed(4));
    const expectedVolumeUsd = Number((expUsd + impUsd).toFixed(4));
    const volumeDiffUsd = Number((volUsd - expectedVolumeUsd).toFixed(4));

    const balanceDiffKhr = Number((balKhr - (expKhr - impKhr)).toFixed(2));
    const volumeDiffKhr = Number((volKhr - (expKhr + impKhr)).toFixed(2));

    const absBalUsd = Math.abs(balanceDiffUsd);
    const absVolUsd = Math.abs(volumeDiffUsd);
    const maxAbsDiffUsd = Math.max(absBalUsd, absVolUsd);

    if (absBalUsd > maxBalanceDiffUsd) maxBalanceDiffUsd = absBalUsd;
    if (absVolUsd > maxVolumeDiffUsd) maxVolumeDiffUsd = absVolUsd;

    const balExact = absBalUsd < 0.005;
    const volExact = absVolUsd < 0.005;
    const isExactUsd = balExact && volExact;
    const isRoundingOnlyUsd = !isExactUsd && maxAbsDiffUsd <= 1.0;
    const hasMismatchUsd = maxAbsDiffUsd > 1.0;

    if (balExact) exactBalanceMatches += 1;
    if (volExact) exactVolumeMatches += 1;
    if (isExactUsd) exactBothMatches += 1;
    if (isRoundingOnlyUsd) roundingDiffRows += 1;
    if (hasMismatchUsd) materialMismatchRows += 1;
    if (Math.abs(balanceDiffKhr) < 1 && Math.abs(volumeDiffKhr) < 1) {
      khrExactBothMatches += 1;
    }

    arithmeticRows.push({
      sourceRowIndex: csvRowNum,
      ref_year: refYear,
      ref_month: refMonth,
      periodKey,
      partner_country_en: partnerEn,
      version,
      export_usd: expUsd,
      import_usd: impUsd,
      reportedBalanceUsd: balUsd,
      expectedBalanceUsd,
      balanceDiffUsd,
      reportedVolumeUsd: volUsd,
      expectedVolumeUsd,
      volumeDiffUsd,
      balanceDiffKhr,
      volumeDiffKhr,
      maxAbsDiffUsd,
      isExactUsd,
      isRoundingOnlyUsd,
      hasMismatchUsd,
    });
  });

  const monthsNot21Rows: Array<{ periodKey: string; rowCount: number }> = [];
  let monthsWith21Rows = 0;
  monthCounts.forEach((count, periodKey) => {
    if (count === 21) {
      monthsWith21Rows += 1;
    } else {
      monthsNot21Rows.push({ periodKey, rowCount: count });
    }
  });

  if (monthsNot21Rows.length > 0 && errors.length === 0) {
    warnings.push(
      `${monthsNot21Rows.length} month(s) do not have the expected 21 partner rows (Top 20 + Other countries).`
    );
  }
  if (!otherCountriesRankedLast && otherCountriesRows > 0) {
    warnings.push('"Other countries" is not consistently assigned Rank 21 across all months.');
  }
  if (roundingDiffRows > 0) {
    warnings.push(
      `${roundingDiffRows} trade row(s) contain minor rounding differences (≤ $1.00) between reported and calculated balance/volume.`
    );
  }
  if (materialMismatchRows > 0) {
    warnings.push(
      `${materialMismatchRows} trade row(s) exceed $1.00 arithmetic discrepancy between reported and calculated balance/volume.`
    );
  }

  const distinctYears = Array.from(yearSet).sort((a, b) => a - b);

  const audit: DatasetAuditSummary = {
    key: 'trade',
    label: 'International Trade (2021–2025)',
    expectedFilename: EXPECTED_FILENAMES.trade,
    activeFilename,
    sourceType,
    loadedAt: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    rawRowCount: rawRows.length,
    blankRowsRemoved: blankRowNumbers.length,
    blankRowNumbers,
    duplicateRowsFlagged: 0,
    validRowCount: cleanedRows.length,
    typeConversionsApplied,
    conversionExamples,
    distinctMonths: monthCounts.size,
    distinctYears,
    monthsWith21Rows,
    monthsNot21Rows,
    otherCountriesRows,
    otherCountriesRankedLast,
    versionByYear,
    warnings,
    errors,
  };

  const arithmetic: TradeArithmeticSummary = {
    totalRowsChecked: arithmeticRows.length,
    exactBalanceMatches,
    exactVolumeMatches,
    exactBothMatches,
    roundingDiffRows,
    materialMismatchRows,
    maxBalanceDiffUsd,
    maxVolumeDiffUsd,
    khrExactBothMatches,
    rows: arithmeticRows,
  };

  return { rows: cleanedRows, audit, arithmetic };
}

export function buildSampleDatasetBundle(): CleanedDatasetBundle {
  const enterprises = cleanEnterprisesCsv(
    generateSampleEnterprisesCsv(),
    EXPECTED_FILENAMES.enterprises,
    'sample'
  );
  const markets = cleanMarketsCsv(
    generateSampleMarketsCsv(),
    EXPECTED_FILENAMES.markets,
    'sample'
  );
  const trade = cleanTradeCsv(
    generateSampleTradeCsv(),
    EXPECTED_FILENAMES.trade,
    'sample'
  );

  return { enterprises, markets, trade };
}

export function combineProvincialData(
  enterprises: EnterpriseRow[],
  markets: MarketRow[]
): CombinedProvinceRow[] {
  const totalEnterprises = enterprises.reduce((sum, r) => sum + r.number_of_enterprises, 0);
  const totalMarkets = markets.reduce((sum, r) => sum + r.total_amount_of_market, 0);

  const map = new Map<
    string,
    {
      en: string;
      kh: string;
      enterprises: number;
      markets: number;
    }
  >();

  for (const e of enterprises) {
    const key = e.capital_province_en.trim().toLowerCase();
    map.set(key, {
      en: e.capital_province_en,
      kh: e.capital_province_kh,
      enterprises: e.number_of_enterprises,
      markets: 0,
    });
  }

  for (const m of markets) {
    const key = m.capital_province_en.trim().toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.markets = m.total_amount_of_market;
      if (!existing.kh && m.capital_province_kh) existing.kh = m.capital_province_kh;
    } else {
      map.set(key, {
        en: m.capital_province_en,
        kh: m.capital_province_kh,
        enterprises: 0,
        markets: m.total_amount_of_market,
      });
    }
  }

  const combined = Array.from(map.values()).map((item) => ({
    capital_province_en: item.en,
    capital_province_kh: item.kh,
    number_of_enterprises: item.enterprises,
    enterpriseSharePct: totalEnterprises > 0 ? (item.enterprises / totalEnterprises) * 100 : 0,
    enterpriseRank: 0,
    total_amount_of_market: item.markets,
    marketSharePct: totalMarkets > 0 ? (item.markets / totalMarkets) * 100 : 0,
    marketRank: 0,
    enterprisesPerMarket: item.markets > 0 ? item.enterprises / item.markets : null,
  }));

  // Compute deterministic ranks
  const byEnt = [...combined].sort((a, b) => b.number_of_enterprises - a.number_of_enterprises);
  byEnt.forEach((row, i) => {
    row.enterpriseRank = i + 1;
  });

  const byMkt = [...combined].sort((a, b) => b.total_amount_of_market - a.total_amount_of_market);
  byMkt.forEach((row, i) => {
    row.marketRank = i + 1;
  });

  return combined.sort((a, b) => b.number_of_enterprises - a.number_of_enterprises);
}
