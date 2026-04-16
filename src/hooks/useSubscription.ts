import { useState, useEffect, useCallback } from 'react';
import { PurchasesPackage } from 'react-native-purchases';
import {
  getCustomerInfo,
  getOfferings,
  purchasePackage,
  restorePurchases,
} from '../services/revenueCat';
import type { SubscriptionTier } from '../utils/constants';
import { SUBSCRIPTION_TIERS } from '../utils/constants';

export function useSubscription() {
  const [tier, setTier] = useState<SubscriptionTier>(SUBSCRIPTION_TIERS.FREE);
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshTier = useCallback(async () => {
    try {
      const info = await getCustomerInfo();
      if (info.entitlements.active['premium']) {
        setTier(SUBSCRIPTION_TIERS.PREMIUM);
      } else if (info.entitlements.active['pro']) {
        setTier(SUBSCRIPTION_TIERS.PRO);
      } else {
        setTier(SUBSCRIPTION_TIERS.FREE);
      }
    } catch {
      setTier(SUBSCRIPTION_TIERS.FREE);
    }
  }, []);

  useEffect(() => {
    async function init() {
      await refreshTier();
      try {
        const pkgs = await getOfferings();
        setPackages(pkgs);
      } catch {}
      setLoading(false);
    }
    init();
  }, [refreshTier]);

  const purchase = useCallback(
    async (pkg: PurchasesPackage) => {
      await purchasePackage(pkg);
      await refreshTier();
    },
    [refreshTier]
  );

  const restore = useCallback(async () => {
    await restorePurchases();
    await refreshTier();
  }, [refreshTier]);

  const isPro = tier === SUBSCRIPTION_TIERS.PRO || tier === SUBSCRIPTION_TIERS.PREMIUM;
  const isPremium = tier === SUBSCRIPTION_TIERS.PREMIUM;

  return { tier, packages, loading, purchase, restore, isPro, isPremium };
}
