import { CurrencyCode } from '../types/data';

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function formatMonthYear(year: number, month: number): string {
  const m = MONTH_SHORT[month - 1] ?? `M${month}`;
  return `${m} ${year}`;
}

export function formatPeriodShort(periodKey: string): string {
  const [y, m] = periodKey.split('-').map(Number);
  if (!y || !m) return periodKey;
  return `${MONTH_SHORT[m - 1]} '${String(y).slice(-2)}`;
}

export function formatInteger(value: number): string {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function formatRatio(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return `${value.toFixed(2)}x`;
}

export function formatCompactCurrency(
  value: number,
  currency: CurrencyCode,
  options?: { signed?: boolean; decimals?: number }
): string {
  const isNegative = value < -1e-9;
  const isPositive = value > 1e-9;
  const abs = Math.abs(value);
  const sign = isNegative ? '-' : options?.signed && isPositive ? '+' : '';
  const decimals = options?.decimals ?? 2;

  if (currency === 'USD') {
    if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(decimals)}B`;
    if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(decimals)}M`;
    if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
    return `${sign}$${abs.toFixed(0)}`;
  }

  // KHR (Cambodian Riel)
  if (abs >= 1e12) return `${sign}៛${(abs / 1e12).toFixed(decimals)}T`;
  if (abs >= 1e9) return `${sign}៛${(abs / 1e9).toFixed(decimals)}B`;
  if (abs >= 1e6) return `${sign}៛${(abs / 1e6).toFixed(1)}M`;
  return `${sign}៛${formatInteger(abs)}`;
}

export function formatExactCurrency(
  value: number,
  currency: CurrencyCode,
  options?: { signed?: boolean; decimals?: number }
): string {
  const isNegative = value < -1e-9;
  const isPositive = value > 1e-9;
  const sign = isNegative ? '-' : options?.signed && isPositive ? '+' : '';
  const abs = Math.abs(value);
  const decimals = options?.decimals ?? (currency === 'USD' ? 2 : 0);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);
  return currency === 'USD' ? `${sign}$${formatted}` : `${sign}៛${formatted}`;
}

export function formatAxisTick(value: number, currency: CurrencyCode): string {
  const abs = Math.abs(value);
  const sign = value < -1e-9 ? '-' : '';
  if (currency === 'USD') {
    if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(1)}B`;
    if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(0)}M`;
    if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(0)}K`;
    return `${sign}$${abs}`;
  }
  if (abs >= 1e12) return `${sign}៛${(abs / 1e12).toFixed(1)}T`;
  if (abs >= 1e9) return `${sign}៛${(abs / 1e9).toFixed(0)}B`;
  if (abs >= 1e6) return `${sign}៛${(abs / 1e6).toFixed(0)}M`;
  return `${sign}៛${abs}`;
}

export function escapeCsvField(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/csv;charset=utf-8;') {
  // Prefix UTF-8 BOM for CSV files so Khmer script renders cleanly in Excel
  const payload = mimeType.includes('csv') && !content.startsWith('\uFEFF')
    ? `\uFEFF${content}`
    : content;
  const blob = new Blob([payload], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
