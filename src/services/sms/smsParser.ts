import type { PaymentMethod } from '../../types/domain';
import { parseRupeesToPaise, type Paise } from '../../utils/money';

export type SmsDetectedType = 'income' | 'expense' | 'transfer' | 'reversal' | 'failed';

export interface RawSmsMessage {
  sender: string;
  body: string;
  timestampMs: number;
}

export interface ParsedFinancialSms {
  sender: string;
  detectedType: SmsDetectedType;
  amountPaise: Paise | null;
  accountLastFour: string | null;
  merchant: string | null;
  paymentMethod: PaymentMethod | null;
  availableBalancePaise: Paise | null;
  referenceId: string | null;
  messageTimestampIso: string;
  fingerprintSeed: string;
}

const KNOWN_FINANCIAL_SENDER_CODES = [
  'HDFC', 'ICICI', 'SBI', 'AXIS', 'KOTAK', 'PNB', 'BOB', 'BOI', 'CANARA', 'CANBNK',
  'UNION', 'INDUS', 'YESBNK', 'IDBI', 'IDFC', 'FEDBNK', 'RBL', 'SCBL', 'CITI', 'HSBC',
  'AMEX', 'BAJAJ', 'PAYTM', 'GPAY', 'PHONEPE', 'BHIM', 'AMAZON', 'AIRTEL', 'JIO',
  'SLICE', 'ONECARD', 'CRED', 'AU', 'BANDHAN', 'KARUR', 'EQUITAS', 'UJJIVAN',
];

const OTP_PATTERNS = [
  /\botp\b/i,
  /one[- ]time\s*password/i,
  /verification\s*code/i,
  /\bpasscode\b/i,
  /\bpin\s+is\b/i,
  /\bmpin\b/i,
  /do\s+not\s+share\s+(this|the)?\s*(code|otp)/i,
  /valid\s+for\s+\d+\s*(min|sec)/i,
];

const PROMO_PATTERNS = [
  /pre[- ]?approved/i,
  /\bapply\s+now\b/i,
  /exclusive\s+offer/i,
  /special\s+offer/i,
  /\bclick\s+here\b/i,
  /\bcongratulations\b/i,
  /\bwin\s+up\s+to\b/i,
  /loan\s+up\s+to/i,
  /instant\s+loan/i,
  /\bflat\s+\d+%\s+off\b/i,
  /subscribe\s+now/i,
  /t&c\s*apply/i,
];

const AMOUNT_REGEX =
  /(?:inr|rs\.?|₹)\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i;

const BALANCE_REGEX =
  /(?:av(?:ail(?:able)?)?\.?\s*bal(?:ance)?|bal(?:ance)?(?:\s+is)?)\s*(?::|-)?\s*(?:inr|rs\.?|₹)\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i;

const ACCOUNT_REGEX =
  /(?:a\/c|acct|account|card)(?:\s*(?:no\.?|number|ending|xx+|x+|\*))*\s*(?:xx+|x+|\*{1,4})?([0-9]{4})\b/i;

const REFERENCE_REGEX =
  /(?:utr(?:\s*no\.?)?|upi\s*ref(?:\s*no\.?)?|ref(?:\s*no\.?|\s*id|#)?|txn(?:\s*id|\s*no\.?)?|rrn|imps\s*ref)\s*(?::|-|#)?\s*([a-z0-9]{6,32})/i;

/** Checks whether the sender ID looks like a bank/financial short code or DLT header. */
export function isEligibleFinancialSender(sender: string): boolean {
  const normalized = sender.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!normalized) return false;
  // Standard personal 10-digit phone numbers are unlikely bank transaction senders
  if (/^\+?\d{10,13}$/.test(sender.replace(/[\s-]/g, ''))) {
    return false;
  }
  return KNOWN_FINANCIAL_SENDER_CODES.some((code) => normalized.includes(code));
}

function detectPaymentMethod(body: string): PaymentMethod | null {
  if (/\bupi\b|\bvpa\b|@/i.test(body)) return 'upi';
  if (/\batm\b|cash\s+withdrawal/i.test(body)) return 'cash';
  if (/\bcredit\s+card\b|\bdebit\s+card\b|\bcard\b|\bpos\b/i.test(body)) return 'card';
  if (/\bnet\s*banking\b|\binb\b/i.test(body)) return 'netbanking';
  if (/\bimps\b|\bneft\b|\brtgs\b/i.test(body)) return 'bank_transfer';
  if (/\bauto[- ]?debit\b|\bnach\b|\bmandate\b|\bsip\b/i.test(body)) return 'auto_debit';
  if (/\bwallet\b|\bpaytm\b|\bamazon\s+pay\b/i.test(body)) return 'wallet';
  return null;
}

function extractMerchant(body: string): string | null {
  const patterns = [
    /(?:upi\s+payment\s+to|paid\s+to|sent\s+to|transferred\s+to|purchase\s+at|spent\s+(?:at|on)|at)\s+([a-z0-9&._' -]{2,45}?)(?=\s*(?:\.|,|;|\bon\b|\bvia\b|\bref\b|\butr\b|\bavl\b|\bavailable\b|\bbal|\bupi\b|$))/i,
    /(?:received\s+from|credited\s+from|from)\s+([a-z0-9&._' -]{2,45}?)(?=\s*(?:\.|,|;|\bon\b|\bvia\b|\bref\b|\butr\b|\bavl\b|\bavailable\b|$))/i,
    /(?:info|vpa)\s*[:-]\s*([a-z0-9@._-]{3,45})/i,
  ];

  for (const regex of patterns) {
    const match = regex.exec(body);
    const candidate = match?.[1]?.trim();
    if (candidate && candidate.length >= 2 && !/^(your|the|a\/c|account)$/i.test(candidate)) {
      return candidate;
    }
  }
  return null;
}

function classifyTransactionType(body: string): SmsDetectedType | null {
  if (/\b(failed|declined|unsuccessful|could\s+not\s+be\s+processed|rejected)\b/i.test(body)) {
    return 'failed';
  }
  if (/\b(reversed|reversal|refund(?:ed)?|credited\s+back|chargeback)\b/i.test(body)) {
    return 'reversal';
  }
  if (/\b(debited|debit|spent|paid|withdrawn|deducted|purchase|charged)\b/i.test(body)) {
    return 'expense';
  }
  if (/\b(credited|credit|received|deposited|salary)\b/i.test(body)) {
    return 'income';
  }
  if (/\btransferred\b/i.test(body)) {
    return 'transfer';
  }
  return null;
}

/**
 * Parses an incoming Android SMS locally into structured financial fields.
 * Returns null for OTPs, promotional messages, or non-financial messages.
 */
export function parseFinancialSms(msg: RawSmsMessage): ParsedFinancialSms | null {
  const body = msg.body.trim();
  const sender = msg.sender.trim();
  if (!body || !sender) return null;

  // Reject OTP and promotional/marketing messages immediately
  if (OTP_PATTERNS.some((pattern) => pattern.test(body))) {
    return null;
  }

  const detectedType = classifyTransactionType(body);
  if (!detectedType) {
    return null;
  }

  // Only suppress promo keywords if there is no concrete transaction amount + account/debit/credit signal
  const amountMatch = AMOUNT_REGEX.exec(body);
  if (!amountMatch) {
    return null;
  }

  const hasAccountSignal = ACCOUNT_REGEX.test(body) || isEligibleFinancialSender(sender);
  if (!hasAccountSignal && PROMO_PATTERNS.some((pattern) => pattern.test(body))) {
    return null;
  }
  if (!isEligibleFinancialSender(sender) && !ACCOUNT_REGEX.test(body)) {
    return null;
  }

  let amountPaise: Paise | null = null;
  try {
    amountPaise = parseRupeesToPaise(amountMatch[1]);
  } catch {
    return null;
  }
  if (amountPaise <= 0) return null;

  const accountMatch = ACCOUNT_REGEX.exec(body);
  const accountLastFour = accountMatch?.[1] ?? null;

  const balanceMatch = BALANCE_REGEX.exec(body);
  let availableBalancePaise: Paise | null = null;
  if (balanceMatch?.[1]) {
    try {
      availableBalancePaise = parseRupeesToPaise(balanceMatch[1]);
    } catch {
      availableBalancePaise = null;
    }
  }

  const refMatch = REFERENCE_REGEX.exec(body);
  const referenceId = refMatch?.[1] ?? null;
  const merchant = extractMerchant(body);
  const paymentMethod = detectPaymentMethod(body);

  const messageTimestampIso = new Date(msg.timestampMs || Date.now()).toISOString();
  const normalizedDay = messageTimestampIso.slice(0, 10);
  const fingerprintSeed = [
    sender.toUpperCase(),
    detectedType,
    String(amountPaise),
    accountLastFour ?? '',
    referenceId?.toUpperCase() ?? '',
    merchant?.toLowerCase() ?? '',
    referenceId ? normalizedDay : String(Math.floor(msg.timestampMs / 60000)),
  ].join('|');

  return {
    sender,
    detectedType,
    amountPaise,
    accountLastFour,
    merchant,
    paymentMethod,
    availableBalancePaise,
    referenceId,
    messageTimestampIso,
    fingerprintSeed,
  };
}
