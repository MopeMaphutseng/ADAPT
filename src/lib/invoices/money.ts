// Fixed-precision money helpers.
//
// All money is held as integer minor units (cents) and all percentages as
// basis points (1% = 100 bps). Multiplication is done with BigInt and rounded
// half-up, so no binary-floating-point drift can ever enter a total.

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

function clampSafe(value: bigint): number {
  if (value > MAX_SAFE) return Number.MAX_SAFE_INTEGER;
  if (value < -MAX_SAFE) return Number.MIN_SAFE_INTEGER;
  return Number(value);
}

/**
 * Parses a human-entered decimal string into scaled integer units.
 * Accepts thousands separators and spaces. Rounds half-up at `scale` places.
 * Invalid input yields 0 (form validation reports the real error).
 */
export function parseScaled(value: string | number, scale: number): number {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return 0;
    value = value.toString();
  }
  const s = String(value ?? "")
    .trim()
    .replace(/[,\s_]/g, "");
  if (!s) return 0;

  const match = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(s);
  if (!match) return 0;

  const negative = match[1] === "-";
  const intPart = match[2] || "0";
  const fracRaw = match[3] ?? "";

  const keep = fracRaw.slice(0, scale).padEnd(scale, "0");
  const nextDigit = fracRaw.length > scale ? fracRaw[scale] : "0";

  let scaled = BigInt(intPart + keep);
  if (nextDigit >= "5") scaled += 1n;

  return clampSafe(negative ? -scaled : scaled);
}

/** Round half-up division for signed BigInt numerators. */
export function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) return 0n;
  const negative = (numerator < 0n) !== (denominator < 0n);
  const n = numerator < 0n ? -numerator : numerator;
  const d = denominator < 0n ? -denominator : denominator;
  const rounded = (n + d / 2n) / d;
  return negative ? -rounded : rounded;
}

/** Multiply two integers, divide by `divisor`, rounding half-up. */
export function mulDiv(value: number, multiplier: number, divisor: number): number {
  return clampSafe(
    divRoundHalfUp(BigInt(value) * BigInt(multiplier), BigInt(divisor)),
  );
}

export const toCents = (value: string | number): number => parseScaled(value, 2);
export const toMilli = (value: string | number): number => parseScaled(value, 3);

/** Percent (up to 2 decimals) to basis points: 15.5% -> 1550. */
export const percentToBps = (value: string | number): number => parseScaled(value, 2);

/** Integer cents to a plain major-unit decimal string: 123456 -> "1234.56". */
export function centsToDecimalString(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const major = Math.floor(abs / 100);
  const minor = abs % 100;
  return `${negative ? "-" : ""}${major}.${String(minor).padStart(2, "0")}`;
}

/** Integer thousandths to a trimmed decimal string: 1500 -> "1.5". */
export function milliToDecimalString(milli: number): string {
  const negative = milli < 0;
  const abs = Math.abs(Math.trunc(milli));
  const whole = Math.floor(abs / 1000);
  const frac = String(abs % 1000).padStart(3, "0").replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole}${frac ? `.${frac}` : ""}`;
}

const SYMBOLS: Record<string, string> = {
  LSL: "M",
  ZAR: "R",
  USD: "$",
  EUR: "\u20AC",
  GBP: "\u00A3",
  CAD: "CA$",
  AUD: "A$",
  KES: "KSh",
  NGN: "\u20A6",
};

export function currencySymbol(code: string): string {
  return SYMBOLS[code.toUpperCase()] ?? code.toUpperCase();
}

function groupThousands(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

/** Formats integer cents for display, e.g. formatMoney(123456, "LSL") -> "M 1,234.56". */
export function formatMoney(cents: number, currency: string): string {
  const negative = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const major = Math.floor(abs / 100);
  const minor = String(abs % 100).padStart(2, "0");
  const symbol = currencySymbol(currency);
  const needsSpace = /^[A-Za-z]+$/.test(symbol);
  return `${negative ? "-" : ""}${symbol}${needsSpace ? " " : ""}${groupThousands(major)}.${minor}`;
}

export function formatPercent(bps: number): string {
  return `${(bps / 100).toFixed(2).replace(/\.?0+$/, "")}%`;
}
