import { useColorScheme } from 'react-native';
import { useAuthStore } from '../store/authStore';

export const BRAND_PRIMARY = '#0A66C2';
export const BRAND_PRIMARY_DARK = '#004182';
export const BRAND_PRIMARY_SOFT = '#E8F3FC';

export interface ThemePalette {
  isDark: boolean;
  primary: string;
  primaryDark: string;
  primarySoft: string;
  income: string;
  incomeSoft: string;
  expense: string;
  expenseSoft: string;
  transfer: string;
  transferSoft: string;
  warning: string;
  warningSoft: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  skeletonBase: string;
}

const LIGHT_PALETTE: ThemePalette = {
  isDark: false,
  primary: '#0A66C2',
  primaryDark: '#004182',
  primarySoft: '#E8F3FC',
  income: '#16A34A',
  incomeSoft: '#DCFCE7',
  expense: '#DC2626',
  expenseSoft: '#FEE2E2',
  transfer: '#0A66C2',
  transferSoft: '#E8F3FC',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  background: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  border: '#E2E8F0',
  text: '#0F172A',
  textMuted: '#475569',
  textSubtle: '#94A3B8',
  skeletonBase: '#E2E8F0',
};

const DARK_PALETTE: ThemePalette = {
  isDark: true,
  primary: '#3B93E8',
  primaryDark: '#0A66C2',
  primarySoft: '#102A43',
  income: '#22C55E',
  incomeSoft: '#143321',
  expense: '#F87171',
  expenseSoft: '#3B1818',
  transfer: '#3B93E8',
  transferSoft: '#102A43',
  warning: '#FBBF24',
  warningSoft: '#3B2F13',
  background: '#0B1220',
  surface: '#111A2E',
  surfaceElevated: '#18243E',
  border: '#23324D',
  text: '#F8FAFC',
  textMuted: '#CBD5E1',
  textSubtle: '#64748B',
  skeletonBase: '#1E293B',
};

/** Resolves the active light/dark color palette from user preference and system theme. */
export function useThemeColors(): ThemePalette {
  const systemScheme = useColorScheme();
  const pref = useAuthStore((state) => state.profile?.theme_preference ?? 'system');
  const isDark = pref === 'dark' || (pref === 'system' && systemScheme === 'dark');
  return isDark ? DARK_PALETTE : LIGHT_PALETTE;
}
