export type NavTab = 'overview' | 'trade' | 'provincial' | 'audit';

export type CurrencyCode = 'USD' | 'KHR';

export type DataVersion = 'Final' | 'Provisional' | string;

export type DatasetKey = 'enterprises' | 'markets' | 'trade';

export interface EnterpriseRow {
  capital_province_en: string;
  capital_province_kh: string;
  number_of_enterprises: number;
  sourceRowIndex: number;
}

export interface MarketRow {
  capital_province_en: string;
  capital_province_kh: string;
  total_amount_of_market: number;
  sourceRowIndex: number;
}

export interface TradeRow {
  ref_year: number;
  ref_month: number;
  periodKey: string; // YYYY-MM
  partner_country_en: string;
  partner_country_km: string;
  export_usd: number;
  import_usd: number;
  export_khr: number;
  import_khr: number;
  trade_balance_usd: number;
  trade_balance_khr: number;
  trade_volume_usd: number;
  trade_volume_khr: number;
  exp_imp_ratio: number;
  exp_imp_percent: number;
  rank: number;
  version: DataVersion;
  isOtherCountries: boolean;
  isProvisional: boolean;
  sourceRowIndex: number;
}

export interface ConversionExample {
  rowNumber: number;
  column: string;
  rawValue: string;
  cleanedValue: string;
}

export interface DatasetAuditSummary {
  key: DatasetKey;
  label: string;
  expectedFilename: string;
  activeFilename: string;
  sourceType: 'sample' | 'uploaded';
  loadedAt: string;
  rawRowCount: number;
  blankRowsRemoved: number;
  blankRowNumbers: number[];
  duplicateRowsFlagged: number;
  validRowCount: number;
  typeConversionsApplied: number;
  conversionExamples: ConversionExample[];
  distinctProvinces?: number;
  expectedProvinces?: number;
  provincesValid?: boolean;
  distinctMonths?: number;
  distinctYears?: number[];
  monthsWith21Rows?: number;
  monthsNot21Rows?: Array<{ periodKey: string; rowCount: number }>;
  otherCountriesRows?: number;
  otherCountriesRankedLast?: boolean;
  versionByYear?: Record<number, { version: string; rowCount: number }>;
  warnings: string[];
  errors: string[];
}

export interface TradeArithmeticCheck {
  sourceRowIndex: number;
  ref_year: number;
  ref_month: number;
  periodKey: string;
  partner_country_en: string;
  version: DataVersion;
  export_usd: number;
  import_usd: number;
  reportedBalanceUsd: number;
  expectedBalanceUsd: number;
  balanceDiffUsd: number;
  reportedVolumeUsd: number;
  expectedVolumeUsd: number;
  volumeDiffUsd: number;
  balanceDiffKhr: number;
  volumeDiffKhr: number;
  maxAbsDiffUsd: number;
  isExactUsd: boolean;
  isRoundingOnlyUsd: boolean;
  hasMismatchUsd: boolean;
}

export interface TradeArithmeticSummary {
  totalRowsChecked: number;
  exactBalanceMatches: number;
  exactVolumeMatches: number;
  exactBothMatches: number;
  roundingDiffRows: number;
  materialMismatchRows: number;
  maxBalanceDiffUsd: number;
  maxVolumeDiffUsd: number;
  khrExactBothMatches: number;
  rows: TradeArithmeticCheck[];
}

export interface CleanedDatasetBundle {
  enterprises: {
    rows: EnterpriseRow[];
    audit: DatasetAuditSummary;
  };
  markets: {
    rows: MarketRow[];
    audit: DatasetAuditSummary;
  };
  trade: {
    rows: TradeRow[];
    audit: DatasetAuditSummary;
    arithmetic: TradeArithmeticSummary;
  };
}

export interface CombinedProvinceRow {
  capital_province_en: string;
  capital_province_kh: string;
  number_of_enterprises: number;
  enterpriseSharePct: number;
  enterpriseRank: number;
  total_amount_of_market: number;
  marketSharePct: number;
  marketRank: number;
  enterprisesPerMarket: number | null;
}
