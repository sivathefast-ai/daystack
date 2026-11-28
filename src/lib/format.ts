export type CurrencyCode =
  | "USD"
  | "INR"
  | "EUR"
  | "GBP"
  | "JPY"
  | "CAD"
  | "AUD";

export interface CurrencyMeta {
  code: CurrencyCode;
  label: string;
  symbol: string;
  locale: string;
  decimals: number;
}

export const SUPPORTED_CURRENCIES: CurrencyMeta[] = [
  { code: "USD", label: "US Dollar (USD)", symbol: "$", locale: "en-US", decimals: 2 },
  { code: "INR", label: "Indian Rupee (INR)", symbol: "₹", locale: "en-IN", decimals: 2 },
  { code: "EUR", label: "Euro (EUR)", symbol: "€", locale: "en-IE", decimals: 2 },
  { code: "GBP", label: "British Pound (GBP)", symbol: "£", locale: "en-GB", decimals: 2 },
  { code: "JPY", label: "Japanese Yen (JPY)", symbol: "¥", locale: "ja-JP", decimals: 0 },
  { code: "CAD", label: "Canadian Dollar (CAD)", symbol: "CA$", locale: "en-CA", decimals: 2 },
  { code: "AUD", label: "Australian Dollar (AUD)", symbol: "A$", locale: "en-AU", decimals: 2 },
];

const CURRENCY_META_MAP: Record<CurrencyCode, CurrencyMeta> = Object.fromEntries(
  SUPPORTED_CURRENCIES.map((item) => [item.code, item])
) as Record<CurrencyCode, CurrencyMeta>;

const fullFormatters = new Map<CurrencyCode, Intl.NumberFormat>();
const compactFormatters = new Map<CurrencyCode, Intl.NumberFormat>();

export function isSupportedCurrency(value: unknown): value is CurrencyCode {
  return typeof value === "string" && value in CURRENCY_META_MAP;
}

export function getCurrencyMeta(code: CurrencyCode = "USD"): CurrencyMeta {
  return CURRENCY_META_MAP[code] ?? CURRENCY_META_MAP.USD;
}

function getFullFormatter(code: CurrencyCode): Intl.NumberFormat {
  let formatter = fullFormatters.get(code);
  if (!formatter) {
    const meta = getCurrencyMeta(code);
    formatter = new Intl.NumberFormat(meta.locale, {
      style: "currency",
      currency: meta.code,
      minimumFractionDigits: meta.decimals,
      maximumFractionDigits: meta.decimals,
    });
    fullFormatters.set(code, formatter);
  }
  return formatter;
}

function getCompactFormatter(code: CurrencyCode): Intl.NumberFormat {
  let formatter = compactFormatters.get(code);
  if (!formatter) {
    const meta = getCurrencyMeta(code);
    formatter = new Intl.NumberFormat(meta.locale, {
      style: "currency",
      currency: meta.code,
      maximumFractionDigits: 0,
    });
    compactFormatters.set(code, formatter);
  }
  return formatter;
}

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = "USD"
): string {
  return getFullFormatter(currency).format(Number.isFinite(amount) ? amount : 0);
}

export function formatCompactCurrency(
  amount: number,
  currency: CurrencyCode = "USD"
): string {
  return getCompactFormatter(currency).format(
    Number.isFinite(amount) ? amount : 0
  );
}

/**
 * Formats an ISO date string (`YYYY-MM-DD`) in a readable locale format
 * without timezone-shift bugs.
 */
export function formatLocalDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Formats a `YYYY-MM` month key into `Month YYYY`.
 */
export function formatMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return date.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

/**
 * Returns today's date in local `YYYY-MM-DD` format.
 */
export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Returns the current local month key in `YYYY-MM` format.
 */
export function getCurrentMonthKey(): string {
  return getTodayIsoDate().slice(0, 7);
}
