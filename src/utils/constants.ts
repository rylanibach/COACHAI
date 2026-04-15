export const COLORS = {
  primary: '#4F46E5',
  primaryLight: '#818CF8',
  secondary: '#0EA5E9',
  background: '#FFFFFF',
  surface: '#F8FAFC',
  text: '#0F172A',
  textSecondary: '#64748B',
  border: '#E2E8F0',
  success: '#22C55E',
  warning: '#F59E0B',
  error: '#EF4444',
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
