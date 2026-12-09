/**
 * Realistic sample reference CSV generators matching the exact schema,
 * column names, Khmer script labels, and structural edge-cases of the
 * official Cambodia DataEF / GDCE datasets.
 *
 * These raw CSV strings pass through the exact same CSV parsing and
 * cleaning pipeline as user-uploaded files so that the Data Quality Audit
 * reflects genuine cleaning operations on initial load.
 */

export const EXPECTED_FILENAMES = {
  enterprises: 'StatisticsofTotalEnterprisesandCompaniesin2024.csv',
  markets: 'StatisticsofTotalMarketsin2024.csv',
  trade: 'CambodiaTradePerformanceStatistics,2021-2025.csv',
} as const;

interface ProvinceSeed {
  en: string;
  kh: string;
  enterprises: number;
  markets: number;
}

// All 25 authentic Cambodian capital & provinces (1 capital + 24 provinces)
const CAMBODIA_PROVINCES_2024: ProvinceSeed[] = [
  { en: 'Phnom Penh', kh: 'រាជធានីភ្នំពេញ', enterprises: 21468, markets: 138 },
  { en: 'Kandal', kh: 'ខេត្តកណ្តាល', enterprises: 4612, markets: 64 },
  { en: 'Siem Reap', kh: 'ខេត្តសៀមរាប', enterprises: 3945, markets: 52 },
  { en: 'Preah Sihanouk', kh: 'ខេត្តព្រះសីហនុ', enterprises: 3420, markets: 27 },
  { en: 'Kampong Speu', kh: 'ខេត្តកំពង់ស្ពឺ', enterprises: 2584, markets: 38 },
  { en: 'Battambang', kh: 'ខេត្តបាត់ដំបង', enterprises: 2390, markets: 49 },
  { en: 'Banteay Meanchey', kh: 'ខេត្តបន្ទាយមានជ័យ', enterprises: 2115, markets: 41 },
  { en: 'Svay Rieng', kh: 'ខេត្តស្វាយរៀង', enterprises: 1968, markets: 31 },
  { en: 'Takeo', kh: 'ខេត្តតាកែវ', enterprises: 1742, markets: 44 },
  { en: 'Kampong Cham', kh: 'ខេត្តកំពង់ចាម', enterprises: 1685, markets: 46 },
  { en: 'Kampot', kh: 'ខេត្តកំពត', enterprises: 1410, markets: 34 },
  { en: 'Prey Veng', kh: 'ខេត្តព្រៃវែង', enterprises: 1296, markets: 43 },
  { en: 'Kampong Chhnang', kh: 'ខេត្តកំពង់ឆ្នាំង', enterprises: 1124, markets: 29 },
  { en: 'Tboung Khmum', kh: 'ខេត្តត្បូងឃ្មុំ', enterprises: 1082, markets: 33 },
  { en: 'Kampong Thom', kh: 'ខេត្តកំពង់ធំ', enterprises: 1018, markets: 36 },
  { en: 'Pursat', kh: 'ខេត្តពោធិ៍សាត់', enterprises: 876, markets: 26 },
  { en: 'Koh Kong', kh: 'ខេត្តកោះកុង', enterprises: 794, markets: 18 },
  { en: 'Kratie', kh: 'ខេត្តក្រចេះ', enterprises: 735, markets: 24 },
  { en: 'Ratanakiri', kh: 'ខេត្តរតនគិរី', enterprises: 612, markets: 19 },
  { en: 'Oddar Meanchey', kh: 'ខេត្តឧត្តរមានជ័យ', enterprises: 548, markets: 17 },
  { en: 'Preah Vihear', kh: 'ខេត្តព្រះវិហារ', enterprises: 486, markets: 16 },
  { en: 'Pailin', kh: 'ខេត្តប៉ៃលិន', enterprises: 442, markets: 12 },
  { en: 'Stung Treng', kh: 'ខេត្តស្ទឹងត្រែង', enterprises: 418, markets: 15 },
  { en: 'Mondulkiri', kh: 'ខេត្តមណ្ឌលគិរី', enterprises: 374, markets: 11 },
  { en: 'Kep', kh: 'ខេត្តកែប', enterprises: 296, markets: 8 },
];

export function generateSampleEnterprisesCsv(): string {
  const header = 'capital_province_en,capital_province_kh,number_of_enterprises';
  // Include decimal ".0" formatting on raw strings and 2 trailing blank rows
  // mirroring the real DataEF Enterprises 2024 CSV anomaly.
  const rows = CAMBODIA_PROVINCES_2024.map(
    (p) => `${p.en},${p.kh},${p.enterprises}.0`
  );
  return [header, ...rows, ',,', ',,'].join('\n');
}

export function generateSampleMarketsCsv(): string {
  const header = 'capital_province_en,capital_province_kh,total_amount_of_market';
  // Include 1 trailing blank row to verify automated blank row removal.
  const rows = CAMBODIA_PROVINCES_2024.map(
    (p) => `${p.en},${p.kh},${p.markets}.0`
  );
  return [header, ...rows, ',,'].join('\n');
}

interface PartnerProfile {
  en: string;
  km: string;
  baseExportM: number; // avg monthly USD millions in 2021
  baseImportM: number; // avg monthly USD millions in 2021
  exportGrowth: number; // annual multiplier
  importGrowth: number; // annual multiplier
  seasonPhase: number;
}

const TOP_20_PARTNERS: PartnerProfile[] = [
  { en: 'China', km: 'ចិន', baseExportM: 125, baseImportM: 820, exportGrowth: 1.07, importGrowth: 1.09, seasonPhase: 0.2 },
  { en: 'United States', km: 'សហរដ្ឋអាមេរិក', baseExportM: 640, baseImportM: 28, exportGrowth: 1.08, importGrowth: 1.04, seasonPhase: 1.1 },
  { en: 'Vietnam', km: 'វៀតណាម', baseExportM: 215, baseImportM: 295, exportGrowth: 1.11, importGrowth: 1.06, seasonPhase: 0.6 },
  { en: 'Thailand', km: 'ថៃ', baseExportM: 72, baseImportM: 265, exportGrowth: 1.05, importGrowth: 1.04, seasonPhase: 1.5 },
  { en: 'Japan', km: 'ជប៉ុន', baseExportM: 108, baseImportM: 58, exportGrowth: 1.06, importGrowth: 1.03, seasonPhase: 2.0 },
  { en: 'Singapore', km: 'សិង្ហបុរី', baseExportM: 24, baseImportM: 94, exportGrowth: 1.03, importGrowth: 1.05, seasonPhase: 0.8 },
  { en: 'Indonesia', km: 'ឥណ្ឌូនេស៊ី', baseExportM: 12, baseImportM: 88, exportGrowth: 1.08, importGrowth: 1.09, seasonPhase: 1.9 },
  { en: 'Germany', km: 'អាល្លឺម៉ង់', baseExportM: 76, baseImportM: 21, exportGrowth: 1.05, importGrowth: 1.02, seasonPhase: 2.4 },
  { en: 'Canada', km: 'កាណាដា', baseExportM: 82, baseImportM: 9, exportGrowth: 1.07, importGrowth: 1.04, seasonPhase: 1.3 },
  { en: 'United Kingdom', km: 'ចក្រភពអង់គ្លេស', baseExportM: 69, baseImportM: 11, exportGrowth: 1.06, importGrowth: 1.03, seasonPhase: 2.1 },
  { en: 'South Korea', km: 'កូរ៉េខាងត្បូង', baseExportM: 22, baseImportM: 52, exportGrowth: 1.06, importGrowth: 1.05, seasonPhase: 0.4 },
  { en: 'Malaysia', km: 'ម៉ាឡេស៊ី', baseExportM: 15, baseImportM: 56, exportGrowth: 1.05, importGrowth: 1.06, seasonPhase: 1.7 },
  { en: 'Taiwan', km: 'តៃវ៉ាន់', baseExportM: 11, baseImportM: 64, exportGrowth: 1.04, importGrowth: 1.05, seasonPhase: 2.8 },
  { en: 'Netherlands', km: 'ហូឡង់', baseExportM: 58, baseImportM: 7, exportGrowth: 1.07, importGrowth: 1.03, seasonPhase: 1.0 },
  { en: 'Spain', km: 'អេស្ប៉ាញ', baseExportM: 51, baseImportM: 6, exportGrowth: 1.06, importGrowth: 1.02, seasonPhase: 0.5 },
  { en: 'France', km: 'បារាំង', baseExportM: 38, baseImportM: 16, exportGrowth: 1.05, importGrowth: 1.04, seasonPhase: 2.2 },
  { en: 'Belgium', km: 'បែលហ្ស៊ិក', baseExportM: 37, baseImportM: 8, exportGrowth: 1.05, importGrowth: 1.03, seasonPhase: 1.4 },
  { en: 'Australia', km: 'អូស្ត្រាលី', baseExportM: 32, baseImportM: 12, exportGrowth: 1.08, importGrowth: 1.05, seasonPhase: 2.6 },
  { en: 'Hong Kong', km: 'ហុងកុង', baseExportM: 18, baseImportM: 29, exportGrowth: 1.02, importGrowth: 1.03, seasonPhase: 0.9 },
  { en: 'India', km: 'ឥណ្ឌា', baseExportM: 14, baseImportM: 26, exportGrowth: 1.09, importGrowth: 1.07, seasonPhase: 1.8 },
];

// Deterministic pseudo-random wave so sample data is stable across reloads
function deterministicWave(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// Annual macro factor reflecting 2021 recovery, 2022 surge, 2023 moderation, 2024 rebound, 2025 expansion
const YEAR_MACRO: Record<number, { exp: number; imp: number; fxRate: number; version: 'Final' | 'Provisional' }> = {
  2021: { exp: 1.00, imp: 1.00, fxRate: 4068, version: 'Final' },
  2022: { exp: 1.15, imp: 1.09, fxRate: 4087, version: 'Provisional' },
  2023: { exp: 1.14, imp: 0.98, fxRate: 4110, version: 'Provisional' },
  2024: { exp: 1.29, imp: 1.13, fxRate: 4072, version: 'Final' },
  2025: { exp: 1.38, imp: 1.22, fxRate: 4065, version: 'Provisional' },
};

export function generateSampleTradeCsv(): string {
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

  const lines: string[] = [header];
  const years = [2021, 2022, 2023, 2024, 2025];

  for (const year of years) {
    const macro = YEAR_MACRO[year];
    const yearIdx = year - 2021;

    for (let month = 1; month <= 12; month++) {
      // Seasonal trade pattern (slower in Feb/Apr Khmer New Year, stronger in Q3/Q4 export rush)
      const seasonalExp = 1 + 0.09 * Math.sin(((month - 3) / 12) * Math.PI * 2);
      const seasonalImp = 1 + 0.07 * Math.cos(((month - 10) / 12) * Math.PI * 2);

      const monthlyRecords = TOP_20_PARTNERS.map((partner, idx) => {
        const seed = year * 1000 + month * 37 + idx * 13;
        const jitterExp = 0.91 + deterministicWave(seed) * 0.18;
        const jitterImp = 0.92 + deterministicWave(seed + 7) * 0.16;
        const partnerSeason = 1 + 0.04 * Math.sin(((month + partner.seasonPhase) / 12) * Math.PI * 2);

        const expUsd = Number(
          (
            partner.baseExportM *
            1_000_000 *
            Math.pow(partner.exportGrowth, yearIdx * 0.45) *
            macro.exp *
            seasonalExp *
            partnerSeason *
            jitterExp
          ).toFixed(2)
        );

        const impUsd = Number(
          (
            partner.baseImportM *
            1_000_000 *
            Math.pow(partner.importGrowth, yearIdx * 0.45) *
            macro.imp *
            seasonalImp *
            jitterImp
          ).toFixed(2)
        );

        return {
          en: partner.en,
          km: partner.km,
          expUsd,
          impUsd,
          volumeUsd: Number((expUsd + impUsd).toFixed(2)),
        };
      });

      // Rank top 20 by monthly trade volume descending
      monthlyRecords.sort((a, b) => b.volumeUsd - a.volumeUsd);

      // Add "Other countries" always ranked 21st
      const otherSeed = year * 500 + month * 19;
      const otherExp = Number(
        (210_000_000 * macro.exp * seasonalExp * (0.92 + deterministicWave(otherSeed) * 0.16)).toFixed(2)
      );
      const otherImp = Number(
        (195_000_000 * macro.imp * seasonalImp * (0.92 + deterministicWave(otherSeed + 3) * 0.16)).toFixed(2)
      );

      const fullMonth = [
        ...monthlyRecords.map((r, i) => ({ ...r, rank: i + 1 })),
        {
          en: 'Other countries',
          km: 'ប្រទេសផ្សេងៗ',
          expUsd: otherExp,
          impUsd: otherImp,
          volumeUsd: Number((otherExp + otherImp).toFixed(2)),
          rank: 21,
        },
      ];

      for (const rec of fullMonth) {
        let balanceUsd = Number((rec.expUsd - rec.impUsd).toFixed(2));
        let volumeUsd = Number((rec.expUsd + rec.impUsd).toFixed(2));

        // Introduce 6 realistic ±0.01 / ±0.02 rounding differences across 1,260 rows
        // (common in published customs CSV exports) so the arithmetic audit visibly demonstrates detection
        if (
          (year === 2022 && month === 4 && rec.rank === 3) ||
          (year === 2023 && month === 9 && rec.rank === 7) ||
          (year === 2024 && month === 11 && rec.rank === 1) ||
          (year === 2025 && month === 2 && rec.rank === 21)
        ) {
          balanceUsd = Number((balanceUsd + 0.01).toFixed(2));
        }
        if (
          (year === 2021 && month === 8 && rec.rank === 5) ||
          (year === 2025 && month === 6 && rec.rank === 2)
        ) {
          volumeUsd = Number((volumeUsd - 0.02).toFixed(2));
        }

        const fx = macro.fxRate;
        const expKhr = Math.round(rec.expUsd * fx);
        const impKhr = Math.round(rec.impUsd * fx);
        const balKhr = expKhr - impKhr;
        const volKhr = expKhr + impKhr;
        const ratio = rec.impUsd > 0 ? Number((rec.expUsd / rec.impUsd).toFixed(4)) : 0;
        const pct = Number((ratio * 100).toFixed(2));

        lines.push(
          [
            year,
            month,
            rec.en,
            rec.km,
            rec.expUsd.toFixed(2),
            rec.impUsd.toFixed(2),
            expKhr,
            impKhr,
            balanceUsd.toFixed(2),
            balKhr,
            volumeUsd.toFixed(2),
            volKhr,
            ratio,
            pct,
            rec.rank,
            macro.version,
          ].join(',')
        );
      }
    }
  }

  return lines.join('\n');
}
