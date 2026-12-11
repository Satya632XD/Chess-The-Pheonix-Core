// src/context/SubscriptionContext.jsx
// Reactive Subscription, Quota & Owner Context for Phoenix Chess

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from './AuthContext';
import { getTierConfig, TIER_IDS, TIERS, isOwnerUser } from '../config/tierConfig.js';

import { quotaManager } from '../lib/quotaManager';
import giftCodeManager from '../lib/giftCodeManager';
import adService from '../lib/adService';

const SubscriptionContext = createContext(null);

export function SubscriptionProvider({ children }) {
  const { user, token, refreshUser } = useAuth();

  const [activeSub, setActiveSub] = useState(() => giftCodeManager.getActiveSubscription(user));
  const [dailyUsage, setDailyUsage] = useState(() => quotaManager.getDailyUsage(user));
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [highlightTier, setHighlightTier] = useState(null);
  const [showOwnerGiftPanel, setShowOwnerGiftPanel] = useState(false);

  // Sync user role or local subscription
  useEffect(() => {
    const sub = giftCodeManager.getActiveSubscription(user);
    setActiveSub(sub);
    setDailyUsage(quotaManager.getDailyUsage(user));
  }, [user]);

  // Derive active tier ID
  const userTier = useMemo(() => {
    if (isOwnerUser(user)) return TIER_IDS.OWNER;
    if (activeSub?.status === 'active' && activeSub?.tier) return activeSub.tier;
    if (user?.tier) return user.tier;
    return TIER_IDS.FREE;
  }, [user, activeSub]);

  // Resolve tier configuration
  const tierConfig = useMemo(() => {
    return getTierConfig(userTier);
  }, [userTier]);

  const isOwner = isOwnerUser(user) || userTier === TIER_IDS.OWNER;


  // Refresh quotas and subscription state
  const refreshSubscription = useCallback(() => {
    const sub = giftCodeManager.getActiveSubscription(user);
    setActiveSub(sub);
    setDailyUsage(quotaManager.getDailyUsage(user));
  }, [user]);

  // Quota checks
  const canAnalyze = useCallback(() => {
    return quotaManager.canAnalyze({ role: user?.role, tier: userTier });
  }, [user, userTier]);

  const canUseOpening = useCallback(() => {
    return quotaManager.canUseOpeningExplorer({ role: user?.role, tier: userTier });
  }, [user, userTier]);

  // Consume actions
  const consumeAnalysis = useCallback(() => {
    const updated = quotaManager.incrementAnalysisUsage({ role: user?.role, tier: userTier });
    setDailyUsage(quotaManager.getDailyUsage(user));
    return updated;
  }, [user, userTier]);

  const consumeOpening = useCallback(() => {
    const updated = quotaManager.incrementOpeningUsage({ role: user?.role, tier: userTier });
    setDailyUsage(quotaManager.getDailyUsage(user));
    return updated;
  }, [user, userTier]);

  // Remaining counts
  const remainingAnalyses = useMemo(() => {
    return quotaManager.getRemainingDailyAnalyses({ role: user?.role, tier: userTier });
  }, [user, userTier, dailyUsage]);

  const remainingOpenings = useMemo(() => {
    return quotaManager.getRemainingDailyOpenings({ role: user?.role, tier: userTier });
  }, [user, userTier, dailyUsage]);

  // Modal handlers
  const openSubscriptionModal = useCallback((tierToHighlight = null) => {
    setHighlightTier(tierToHighlight);
    setShowSubscriptionModal(true);
  }, []);

  const closeSubscriptionModal = useCallback(() => {
    setShowSubscriptionModal(false);
    setHighlightTier(null);
  }, []);

  const openOwnerGiftPanel = useCallback(() => {
    if (!isOwner) {
      console.warn('[SubscriptionContext] Only owner can access OwnerGiftPanel');
      return;
    }
    setShowOwnerGiftPanel(true);
  }, [isOwner]);

  const closeOwnerGiftPanel = useCallback(() => {
    setShowOwnerGiftPanel(false);
  }, []);

  // Code redemption
  const redeemCode = useCallback(async (code) => {
    const result = await giftCodeManager.redeemGiftCode(code, user, token);
    refreshSubscription();
    if (refreshUser) await refreshUser();
    return result;
  }, [user, token, refreshSubscription, refreshUser]);

  // Direct gifting (Owner only)
  const giftTier = useCallback(async (targetIdentifier, tier, duration) => {
    if (!isOwner) throw new Error('Unauthorized. Owner permission required.');
    const result = await giftCodeManager.giftTierDirectly({
      targetIdentifier,
      tier,
      duration,
      giftedBy: user?.username || 'Owner',
      token,
    });
    refreshSubscription();
    if (refreshUser) await refreshUser();
    return result;
  }, [isOwner, user, token, refreshSubscription, refreshUser]);

  // Ad policy helper
  const shouldShowAds = useMemo(() => {
    return adService.shouldShowAds({ role: user?.role, tier: userTier });
  }, [user, userTier]);

  return (
    <SubscriptionContext.Provider
      value={{
        userTier,
        tierConfig,
        isOwner,
        activeSub,
        dailyUsage,
        remainingAnalyses,
        remainingOpenings,
        canAnalyze,
        canUseOpening,
        consumeAnalysis,
        consumeOpening,
        refreshSubscription,
        showSubscriptionModal,
        highlightTier,
        openSubscriptionModal,
        closeSubscriptionModal,
        showOwnerGiftPanel,
        openOwnerGiftPanel,
        closeOwnerGiftPanel,
        redeemCode,
        giftTier,
        shouldShowAds,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
}

export default SubscriptionContext;
