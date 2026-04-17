export const COLORS = {
  // Primary brand — emerald green (health, vitality, energy)
  primary: '#059669',
  primaryDark: '#047857',
  primaryLight: '#34D399',
  primaryGradientStart: '#059669',
  primaryGradientEnd: '#0EA5E9',  // green-to-sky-blue gradient

  // Secondary — orange (energy, motivation)
  secondary: '#F97316',
  secondaryLight: '#FED7AA',

  // Backgrounds
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',

  // Text
  text: '#0F172A',
  textSecondary: '#475569',
  textLight: '#94A3B8',
  textOnPrimary: '#FFFFFF',

  // Borders & dividers
  border: '#E2E8F0',
  borderLight: '#F1F5F9',

  // Status
  success: '#059669',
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
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 8,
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
