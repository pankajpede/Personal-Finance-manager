import type { ImageSourcePropType } from 'react-native';
import hdfcLogo from '../assets/images/bank-logos/hdfc.png';
import iciciLogo from '../assets/images/bank-logos/icici.png';
import sbiLogo from '../assets/images/bank-logos/sbi.png';
import axisLogo from '../assets/images/bank-logos/axis.png';
import kotakLogo from '../assets/images/bank-logos/kotak.png';
import pnbLogo from '../assets/images/bank-logos/pnb.png';
import bobLogo from '../assets/images/bank-logos/bob.png';
import boiLogo from '../assets/images/bank-logos/boi.png';
import canaraLogo from '../assets/images/bank-logos/canara.png';
import unionLogo from '../assets/images/bank-logos/union.png';
import indusindLogo from '../assets/images/bank-logos/indusind.png';
import yesLogo from '../assets/images/bank-logos/yes.png';
import idbiLogo from '../assets/images/bank-logos/idbi.png';
import indianLogo from '../assets/images/bank-logos/indian.png';
import centralLogo from '../assets/images/bank-logos/central.png';

const BANK_LOGO_MAP: Array<{ keywords: string[]; asset: ImageSourcePropType }> = [
  { keywords: ['hdfc'], asset: hdfcLogo },
  { keywords: ['icici'], asset: iciciLogo },
  { keywords: ['sbi', 'state bank'], asset: sbiLogo },
  { keywords: ['axis'], asset: axisLogo },
  { keywords: ['kotak'], asset: kotakLogo },
  { keywords: ['pnb', 'punjab national'], asset: pnbLogo },
  { keywords: ['bob', 'bank of baroda', 'baroda'], asset: bobLogo },
  { keywords: ['boi', 'bank of india'], asset: boiLogo },
  { keywords: ['canara'], asset: canaraLogo },
  { keywords: ['union'], asset: unionLogo },
  { keywords: ['indusind'], asset: indusindLogo },
  { keywords: ['yes'], asset: yesLogo },
  { keywords: ['idbi'], asset: idbiLogo },
  { keywords: ['indian bank'], asset: indianLogo },
  { keywords: ['central bank', 'cbi'], asset: centralLogo },
];

export const INDIAN_BANKS = [
  'HDFC Bank',
  'ICICI Bank',
  'State Bank of India (SBI)',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Punjab National Bank',
  'Bank of Baroda',
  'Canara Bank',
  'Union Bank of India',
  'IndusInd Bank',
  'Yes Bank',
  'IDBI Bank',
  'Bank of India',
  'Indian Bank',
  'Central Bank of India',
  'Cash / Other',
] as const;

export function getBankLogo(bankName?: string | null): ImageSourcePropType | null {
  if (!bankName) return null;
  const normalized = bankName.toLowerCase();
  const match = BANK_LOGO_MAP.find((entry) =>
    entry.keywords.some((kw) => normalized.includes(kw)),
  );
  return match?.asset ?? null;
}
