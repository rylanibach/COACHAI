export const COLORS = {
  // Primary brand — bold blue gradient feel
  primary: '#2563EB',        // vibrant blue (was indigo)
  primaryDark: '#1D4ED8',
  primaryLight: '#60A5FA',
  primaryGradientStart: '#2563EB',
  primaryGradientEnd: '#7C3AED',  // blue-to-purple gradient

  // Secondary
  secondary: '#06B6D4',      // cyan accent
  secondaryLight: '#67E8F9',

  // Backgrounds
  background: '#F1F5F9',     // light gray instead of pure white (like the screenshots)
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',

  // Text
  text: '#0F172A',
  textSecondary: '#64748B',
  textLight: '#94A3B8',
  textOnPrimary: '#FFFFFF',

  // Borders & dividers
  border: '#E2E8F0',
  borderLight: '#F1F5F9',

  // Status
  success: '#10B981',
  successLight: '#D1FAE5',
  warning: '#F59E0B',
  warningLight: '#FEF3C7',
  error: '#EF4444',
  errorLight: '#FEE2E2',

  // Shadows
  shadow: '#000000',
} as const;

export const SHADOWS = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 6,
  },
} as const;

export const SUBSCRIPTION_TIERS = {
  FREE: 'free',
  PRO: 'pro',
  PREMIUM: 'premium',
} as const;

export type SubscriptionTier = typeof SUBSCRIPTION_TIERS[keyof typeof SUBSCRIPTION_TIERS];

export const TIER_LIMITS = {
  [SUBSCRIPTION_TIERS.FREE]: {
    maxClients: 3,
    maxInvoicesPerMonth: 1,
    aiCallsPerMonth: 0,
  },
  [SUBSCRIPTION_TIERS.PRO]: {
    maxClients: Infinity,
    maxInvoicesPerMonth: Infinity,
    aiCallsPerMonth: 50,
  },
  [SUBSCRIPTION_TIERS.PREMIUM]: {
    maxClients: Infinity,
    maxInvoicesPerMonth: Infinity,
    aiCallsPerMonth: Infinity,
  },
} as const;
