import { initStripe } from '@stripe/stripe-react-native';
import Constants from 'expo-constants';

export function initializeStripe(): void {
  const publishableKey = Constants.expoConfig?.extra?.stripePublishableKey as string | undefined;
  if (!publishableKey || publishableKey.startsWith('pk_test_REPLACE')) {
    console.warn('[Stripe] Stripe publishable key not configured. Set extra.stripePublishableKey in app.json');
    return;
  }
  initStripe({ publishableKey });
}
