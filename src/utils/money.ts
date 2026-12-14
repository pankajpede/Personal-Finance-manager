/**
 * Integer-paise financial calculation and INR formatting utilities.
 * Never uses floating-point arithmetic for monetary balances or totals.
 */

export type Paise = number;

/**
 * Parses a rupee input string (e.g. "2,500.50", "100") into integer paise
 * using string splitting rather than float multiplication.
 */
export function parseRupeesToPaise(input: string): Paise {
  const cleaned = input.replace(/[₹,\s]/g, '').trim();
  if (!cleaned) {
    throw new Error('Amount is required');
  }

  const match = /^([+-]?)(\d+)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) {
    throw new Error('Enter a valid amount with up to 2 decimal places');
  }

  const sign = match[1] === '-' ? -1 : 1;
  const wholePart = Number.parseInt(match[2] ?? '0', 10);
  const fractionRaw = (match[3] ?? '').padEnd(2, '0');
  const paisePart = Number.parseInt(fractionRaw || '0', 10);

  const total = sign * (wholePart * 100 + paisePart);
  if (!Number.isSafeInteger(total)) {
    throw new Error('Amount exceeds safe integer range');
  }

  return total;
}

/**
 * Formats integer paise into Indian Rupee display (e.g. ₹1,25,000.50).
 */
export function formatINR(
  paise: Paise,
  options: { showDecimals?: boolean; showPlus?: boolean } = {},
): string {
  const { showDecimals = true, showPlus = false } = options;
  const safePaise = Math.trunc(paise);
  const isNegative = safePaise < 0;
  const absPaise = Math.abs(safePaise);

  const rupees = Math.floor(absPaise / 100);
  const remainderPaise = absPaise % 100;

  const formattedRupees = formatIndianInteger(rupees);
  const decimalPart = showDecimals ? `.${String(remainderPaise).padStart(2, '0')}` : '';

  const prefix = isNegative ? '-' : showPlus && safePaise > 0 ? '+' : '';
  return `${prefix}₹${formattedRupees}${decimalPart}`;
}

/** Formats a non-negative integer using Indian lakh/crore grouping (12,34,567). */
function formatIndianInteger(value: number): string {
  const digits = String(Math.trunc(Math.abs(value)));
  if (digits.length <= 3) {
    return digits;
  }

  const lastThree = digits.slice(-3);
  const remaining = digits.slice(0, -3);
  const grouped = remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${grouped},${lastThree}`;
}

/**
 * Computes percentage in basis points (10000 = 100.00%) using integer arithmetic,
 * returning a number rounded to 1 decimal place (e.g. 62.5) for display.
 */
export function calculatePercentage(partPaise: Paise, totalPaise: Paise): number {
  if (totalPaise <= 0 || partPaise <= 0) {
    return 0;
  }
  const tenths = Math.round((partPaise * 1000) / totalPaise);
  return tenths / 10;
}

/** Adds multiple integer-paise amounts safely. */
export function sumPaise(values: readonly Paise[]): Paise {
  let total = 0;
  for (const val of values) {
    total += Math.trunc(val);
  }
  return total;
}
