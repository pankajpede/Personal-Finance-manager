import type { Category } from '../../types/domain';
import type { SmsDetectedType } from './smsParser';

const MERCHANT_CATEGORY_RULES: Array<{ keywords: string[]; categoryName: string }> = [
  { keywords: ['swiggy', 'zomato', 'domino', 'mcdonald', 'kfc', 'starbucks', 'cafe', 'restaurant'], categoryName: 'Food & Dining' },
  { keywords: ['blinkit', 'zepto', 'instamart', 'bigbasket', 'dmart', 'grocer', 'supermarket'], categoryName: 'Groceries' },
  { keywords: ['uber', 'ola', 'rapido', 'metro', 'irctc', 'redbus'], categoryName: 'Transportation' },
  { keywords: ['hpcl', 'bpcl', 'iocl', 'indian oil', 'petrol', 'diesel', 'shell'], categoryName: 'Fuel' },
  { keywords: ['airtel', 'jio', 'vodafone', 'vi ', 'bsnl', 'recharge'], categoryName: 'Mobile Recharge' },
  { keywords: ['bescom', 'msedcl', 'tata power', 'adani electricity', 'electricity'], categoryName: 'Electricity' },
  { keywords: ['act fibernet', 'jiofiber', 'broadband', 'internet'], categoryName: 'Internet' },
  { keywords: ['amazon', 'flipkart', 'myntra', 'ajio', 'nykaa', 'meesho'], categoryName: 'Shopping' },
  { keywords: ['apollo', 'pharmeasy', '1mg', 'hospital', 'clinic', 'medplus'], categoryName: 'Healthcare' },
  { keywords: ['netflix', 'spotify', 'hotstar', 'prime video', 'bookmyshow', 'pvr'], categoryName: 'Entertainment' },
  { keywords: ['indigo', 'air india', 'makemytrip', 'goibibo', 'oyo'], categoryName: 'Travel' },
  { keywords: ['lic', 'hdfc ergo', 'icici lombard', 'insurance'], categoryName: 'Insurance' },
  { keywords: ['emi', 'bajaj finserv', 'loan'], categoryName: 'EMI' },
];

export function suggestCategoryForSms(
  merchant: string | null,
  detectedType: SmsDetectedType,
  categories: readonly Category[],
): string | null {
  const targetType = detectedType === 'income' || detectedType === 'reversal' ? 'income' : 'expense';
  const pool = categories.filter((c) => c.type === targetType && !c.parent_id);

  if (merchant) {
    const lower = merchant.toLowerCase();
    for (const rule of MERCHANT_CATEGORY_RULES) {
      if (rule.keywords.some((kw) => lower.includes(kw))) {
        const matched = pool.find((c) => c.name.toLowerCase() === rule.categoryName.toLowerCase());
        if (matched) return matched.id;
      }
    }
  }

  if (detectedType === 'reversal') {
    const refund = pool.find((c) => c.name.toLowerCase() === 'refund');
    if (refund) return refund.id;
  }

  return null;
}
