// src/components/subscription/SubscriptionModal.jsx
// Complete 5-Tier Pricing, Comparison & Gift Code Redemption Modal with Integrated Owner Voucher Creation

import React, { useState, useEffect } from 'react';
import { useSubscription } from '../../context/SubscriptionContext';
import { useAuth } from '../../context/AuthContext';
import { TIERS, TIER_IDS } from '../../config/tierConfig';
import giftCodeManager, { DURATION_OPTIONS, DURATION_LABELS } from '../../lib/giftCodeManager';

export default function SubscriptionModal({ isOpen, onClose, initialHighlight = null }) {
  const { user, token } = useAuth();
  const { userTier, isOwner, activeSub, redeemCode, remainingAnalyses, remainingOpenings } = useSubscription();

  const [activeTab, setActiveTab] = useState(() => (initialHighlight === 'owner_voucher' && isOwner ? 'vouchers' : 'plans'));
  const [giftCodeInput, setGiftCodeInput] = useState('');
  const [redeemLoading, setRedeemLoading] = useState(false);
  const [redeemFeedback, setRedeemFeedback] = useState(null); // { type: 'success' | 'error', message }

  // Owner Voucher Generator State
  const [voucherTier, setVoucherTier] = useState(TIER_IDS.GOLD);
  const [voucherDuration, setVoucherDuration] = useState(DURATION_OPTIONS.ONE_MONTH);
  const [voucherLoading, setVoucherLoading] = useState(false);
  const [latestVoucher, setLatestVoucher] = useState(null);
  const [voucherCopied, setVoucherCopied] = useState(false);

  // Owner Direct Gift State
  const [directUser, setDirectUser] = useState('');
  const [directTier, setDirectTier] = useState(TIER_IDS.GOLD);
  const [directDuration, setDirectDuration] = useState(DURATION_OPTIONS.ONE_MONTH);
  const [directLoading, setDirectLoading] = useState(false);
  const [directFeedback, setDirectFeedback] = useState(null);

  // Owner Mode toggle within vouchers tab: 'generate' | 'direct' | 'history'
  const [ownerSubTab, setOwnerSubTab] = useState('generate');
  const [codesList, setCodesList] = useState([]);
  const [revokeLoading, setRevokeLoading] = useState(null);

  // Load vouchers when modal is open and user is owner
  const loadCodes = async () => {
    const localCodes = giftCodeManager.getStoredGiftCodes();
    setCodesList(localCodes);
    if (token) {
      try {
        const serverCodes = await giftCodeManager.fetchServerGiftCodes(token);
        if (serverCodes && serverCodes.length > 0) {
          setCodesList(serverCodes);
        }
      } catch (err) {
        console.warn('Failed to load server gift codes:', err);
      }
    }
  };

  useEffect(() => {
    if (isOpen && isOwner) {
      loadCodes();
    }
  }, [isOpen, isOwner, token]);

  useEffect(() => {
    if (initialHighlight === 'owner_voucher' && isOwner) {
      setActiveTab('vouchers');
    }
  }, [initialHighlight, isOwner]);

  if (!isOpen) return null;

  const tiersList = [
    TIERS[TIER_IDS.FREE],
    TIERS[TIER_IDS.SILVER],
    TIERS[TIER_IDS.GOLD],
    TIERS[TIER_IDS.PLATINUM],
    TIERS[TIER_IDS.DIAMOND],
  ];

  const giftableTiers = [
    TIERS[TIER_IDS.SILVER],
    TIERS[TIER_IDS.GOLD],
    TIERS[TIER_IDS.PLATINUM],
    TIERS[TIER_IDS.DIAMOND],
  ];

  // Handle Owner quick-create from tier card
  const handleQuickCreateVoucher = (tierId) => {
    setVoucherTier(tierId);
    setOwnerSubTab('generate');
    setActiveTab('vouchers');
  };

  // Handle Owner quick-gift from tier card
  const handleQuickDirectGift = (tierId) => {
    setDirectTier(tierId);
    setOwnerSubTab('direct');
    setActiveTab('vouchers');
  };

  // Generate Voucher Action
  const handleGenerateVoucher = async () => {
    setVoucherLoading(true);
    setVoucherCopied(false);

    try {
      const newVoucher = await giftCodeManager.generateGiftCode({
        tier: voucherTier,
        duration: voucherDuration,
        createdBy: user?.username || 'Owner',
        token,
      });
      setLatestVoucher(newVoucher);
      await loadCodes();
    } catch (err) {
      alert(`Failed to generate voucher: ${err.message}`);
    } finally {
      setVoucherLoading(false);
    }
  };

  // Copy Voucher Code
  const handleCopyVoucher = (code) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code);
      setVoucherCopied(true);
      setTimeout(() => setVoucherCopied(false), 2500);
    }
  };

  // Direct Gift Action
  const handleDirectGiftSubmit = async (e) => {
    e.preventDefault();
    if (!directUser.trim()) {
      setDirectFeedback({ type: 'error', message: 'Please enter target username or email.' });
      return;
    }

    setDirectLoading(true);
    setDirectFeedback(null);

    try {
      await giftCodeManager.giftTierDirectly({
        targetIdentifier: directUser.trim(),
        tier: directTier,
        duration: directDuration,
        giftedBy: user?.username || 'Owner',
        token,
      });

      setDirectFeedback({
        type: 'success',
        message: `Successfully gifted ${TIERS[directTier]?.name} (${DURATION_LABELS[directDuration]}) to ${directUser.trim()}!`,
      });
      setDirectUser('');
    } catch (err) {
      setDirectFeedback({ type: 'error', message: err.message || 'Direct gifting failed.' });
    } finally {
      setDirectLoading(false);
    }
  };

  // Revoke Voucher
  const handleRevokeCode = async (code) => {
    if (!confirm(`Are you sure you want to revoke voucher code ${code}?`)) return;

    setRevokeLoading(code);
    try {
      await giftCodeManager.revokeGiftCode(code, token);
      await loadCodes();
      if (latestVoucher?.code === code) {
        setLatestVoucher((prev) => (prev ? { ...prev, revoked: true } : null));
      }
    } catch (err) {
      alert(`Revoke failed: ${err.message}`);
    } finally {
      setRevokeLoading(null);
    }
  };

  const handleRedeem = async (e) => {
    e.preventDefault();
    if (!giftCodeInput.trim()) {
      setRedeemFeedback({ type: 'error', message: 'Please enter a valid gift code.' });
      return;
    }

    setRedeemLoading(true);
    setRedeemFeedback(null);

    try {
      const result = await redeemCode(giftCodeInput.trim());
      const tierName = TIERS[result.tier]?.name || result.tier;
      setRedeemFeedback({
        type: 'success',
        message: `Success! ${tierName} plan activated (${result.duration.replace('_', ' ')}).`,
      });
      setGiftCodeInput('');
    } catch (err) {
      setRedeemFeedback({
        type: 'error',
        message: err.message || 'Failed to redeem gift code.',
      });
    } finally {
      setRedeemLoading(false);
    }
  };

  const handleSelectPlan = (tier) => {
    if (tier.id === userTier) {
      alert(`You are currently on the ${tier.name} plan.`);
      return;
    }
    // Simulation of payment gateway link (Razorpay / Play Billing)
    alert(
      `Redirecting to secure payment for ${tier.name} Plan (${tier.priceLabel})...\n\nIn live production, this opens Google Play Billing or Razorpay UPI.`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[92vh] bg-card border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden text-foreground font-inter">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/80 bg-background/50">
          <div className="flex items-center gap-3">
            <span className="text-2xl">♟</span>
            <div>
              <h2 className="text-lg font-black tracking-tight text-foreground flex items-center gap-2">
                Phoenix Chess Plans
                {isOwner && (
                  <span className="text-xs bg-yellow-500/20 text-yellow-400 font-bold px-2 py-0.5 rounded-full border border-yellow-500/40">
                    👑 Owner Access
                  </span>
                )}
              </h2>
              <p className="text-xs text-muted-foreground">
                Current Plan: <span className="font-semibold text-primary capitalize">{TIERS[userTier]?.name} {TIERS[userTier]?.badge}</span> • Analyses Left Today: {remainingAnalyses} • Opening Lookups: {remainingOpenings}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center text-sm font-bold transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Tab switch */}
        <div className="flex items-center justify-between px-6 pt-3 pb-1 border-b border-border/40 text-xs flex-wrap gap-2">
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('plans')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                activeTab === 'plans'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground bg-secondary/50'
              }`}
            >
              Subscription Cards
            </button>
            <button
              onClick={() => setActiveTab('table')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                activeTab === 'table'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground bg-secondary/50'
              }`}
            >
              Full Feature Comparison
            </button>
            {isOwner && (
              <button
                onClick={() => setActiveTab('vouchers')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors flex items-center gap-1.5 ${
                  activeTab === 'vouchers'
                    ? 'bg-yellow-500 text-black shadow-md'
                    : 'text-yellow-400 hover:text-yellow-300 bg-yellow-500/10 border border-yellow-500/30'
                }`}
              >
                <span>⚡</span>
                <span>Create Vouchers & Gift Tiers</span>
              </button>
            )}
          </div>

          <span className="text-[11px] text-muted-foreground hidden sm:inline">
            Prices in INR (₹) • Cancel anytime
          </span>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: Plan Cards */}
          {activeTab === 'plans' && (
            <div className="space-y-4">
              {isOwner && (
                <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-3 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">👑</span>
                    <div>
                      <span className="font-bold text-yellow-400 block">Creator Privilege Active</span>
                      <span className="text-muted-foreground text-[11px]">
                        Choose any tier below to generate a promo voucher code or gift it directly to any player!
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveTab('vouchers')}
                    className="px-3 py-1.5 rounded-lg bg-yellow-500 text-black font-bold text-xs hover:bg-yellow-400 transition shrink-0"
                  >
                    Voucher Generator →
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
                {tiersList.map((tier) => {
                  const isCurrent = userTier === tier.id;
                  const isHighlighted = initialHighlight === tier.id;

                  return (
                    <div
                      key={tier.id}
                      className={`relative rounded-xl p-4 border flex flex-col justify-between transition-all duration-200 ${
                        tier.bgColor
                      } ${
                        isCurrent
                          ? 'border-primary ring-2 ring-primary/40 shadow-lg'
                          : isHighlighted
                          ? 'border-amber-400 ring-2 ring-amber-400/30'
                          : tier.borderColor
                      }`}
                    >
                      {isCurrent && (
                        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-primary text-primary-foreground shadow-sm">
                          Current Plan
                        </span>
                      )}

                      <div>
                        {/* Tier Name & Badge */}
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-bold text-foreground">
                            {tier.name}
                          </span>
                          {tier.badge && <span className="text-lg">{tier.badge}</span>}
                        </div>

                        {/* Price */}
                        <div className="mb-3">
                          <div className="text-lg font-extrabold text-foreground">
                            {tier.priceLabel}
                          </div>
                          {tier.price > 0 && (
                            <div className="text-[11px] text-muted-foreground">billed monthly</div>
                          )}
                        </div>

                        {/* Key bullet features */}
                        <ul className="space-y-1.5 text-[11px] text-muted-foreground mb-4">
                          <li className="flex items-start gap-1.5">
                            <span className="text-primary">✓</span>
                            <span>{tier.analysisLimits.maxDailyAnalyses === Infinity ? 'Unlimited' : `${tier.analysisLimits.maxDailyAnalyses}/day`} Analysis</span>
                          </li>
                          <li className="flex items-start gap-1.5">
                            <span className="text-primary">✓</span>
                            <span>{tier.openingExplorerLimits.maxDailyOpenings === Infinity ? 'Unlimited' : `${tier.openingExplorerLimits.maxDailyOpenings}/day`} Openings</span>
                          </li>
                          <li className="flex items-start gap-1.5">
                            <span className={tier.adPolicy.hasAds ? 'text-amber-400' : 'text-primary'}>
                              {tier.adPolicy.hasAds ? 'ℹ' : '✓'}
                            </span>
                            <span>{tier.adPolicy.hasAds ? 'Supported by Ads' : 'Zero Ads'}</span>
                          </li>
                          <li className="flex items-start gap-1.5">
                            <span className={tier.premiumFeatureFlags.allBots ? 'text-primary' : 'text-muted-foreground/60'}>
                              {tier.premiumFeatureFlags.allBots ? '✓' : '—'}
                            </span>
                            <span>{tier.premiumFeatureFlags.allBots ? 'All Bot Personalities' : 'Basic Bots'}</span>
                          </li>
                        </ul>
                      </div>

                      {/* Action buttons */}
                      {isOwner ? (
                        tier.id === TIER_IDS.FREE ? (
                          <div className="w-full py-2 text-center text-xs font-semibold text-muted-foreground bg-secondary/40 rounded-lg border border-border">
                            Free (Default)
                          </div>
                        ) : (
                          <div className="flex flex-col gap-1.5 w-full pt-2">
                            <button
                              onClick={() => handleQuickCreateVoucher(tier.id)}
                              className="w-full py-2 rounded-lg text-xs font-black bg-yellow-500 hover:bg-yellow-400 text-black transition-colors shadow-sm flex items-center justify-center gap-1"
                              title={`Create a gift voucher code for ${tier.name}`}
                            >
                              <span>⚡</span>
                              <span>Create {tier.name} Voucher</span>
                            </button>
                            <button
                              onClick={() => handleQuickDirectGift(tier.id)}
                              className="w-full py-1.5 rounded-lg text-[11px] font-semibold bg-secondary hover:bg-secondary/80 text-foreground transition-colors border border-border flex items-center justify-center gap-1"
                              title={`Gift ${tier.name} directly to a username or email`}
                            >
                              <span>🎁</span>
                              <span>Gift to Player</span>
                            </button>
                          </div>
                        )
                      ) : (
                        <button
                          onClick={() => handleSelectPlan(tier)}
                          disabled={isCurrent}
                          className={`w-full py-2 rounded-lg text-xs font-bold transition-colors ${
                            isCurrent
                              ? 'bg-secondary text-muted-foreground cursor-default'
                              : tier.id === TIER_IDS.DIAMOND || tier.id === TIER_IDS.GOLD
                              ? 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-md shadow-primary/20'
                              : 'bg-secondary text-foreground hover:bg-secondary/80 border border-border'
                          }`}
                        >
                          {isCurrent ? 'Active' : tier.price === 0 ? 'Free' : `Choose ${tier.name}`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: Comparison Table */}
          {activeTab === 'table' && (
            <div className="overflow-x-auto border border-border rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-secondary/40 border-b border-border">
                    <th className="p-3 font-semibold text-muted-foreground">Feature</th>
                    {tiersList.map((t) => (
                      <th key={t.id} className="p-3 font-bold text-foreground">
                        {t.badge} {t.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  <tr>
                    <td className="p-3 font-medium text-foreground">Price (Monthly)</td>
                    {tiersList.map((t) => (
                      <td key={t.id} className="p-3 font-bold text-primary">
                        {t.priceLabel}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-medium text-foreground">Advertisements</td>
                    {tiersList.map((t) => (
                      <td key={t.id} className="p-3">
                        {t.adPolicy.hasAds ? (
                          <span className="text-amber-400 font-semibold">Enabled</span>
                        ) : (
                          <span className="text-emerald-400 font-semibold">No Ads</span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-medium text-foreground">Stockfish Reviews / Day</td>
                    {tiersList.map((t) => (
                      <td key={t.id} className="p-3 font-semibold">
                        {t.analysisLimits.maxDailyAnalyses === Infinity ? 'Unlimited' : t.analysisLimits.maxDailyAnalyses}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-medium text-foreground">Opening Lookups / Day</td>
                    {tiersList.map((t) => (
                      <td key={t.id} className="p-3 font-semibold">
                        {t.openingExplorerLimits.maxDailyOpenings === Infinity ? 'Unlimited' : t.openingExplorerLimits.maxDailyOpenings}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-medium text-foreground">Phoenix Chess Bots</td>
                    {tiersList.map((t) => (
                      <td key={t.id} className="p-3">
                        {t.premiumFeatureFlags.allBots ? 'All 7 Engines' : '3 Basic Engines'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-medium text-foreground">Profile Badge</td>
                    {tiersList.map((t) => (
                      <td key={t.id} className="p-3 text-sm">
                        {t.badge || '—'}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 3: Owner Voucher & Gifting Generator */}
          {activeTab === 'vouchers' && isOwner && (
            <div className="space-y-5">
              {/* Owner Sub-Tab Selector */}
              <div className="flex items-center gap-2 p-1 bg-secondary/50 rounded-xl border border-border">
                <button
                  type="button"
                  onClick={() => setOwnerSubTab('generate')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    ownerSubTab === 'generate'
                      ? 'bg-yellow-500 text-black shadow-md'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span>⚡</span>
                  <span>Create Promo Voucher</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOwnerSubTab('direct')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    ownerSubTab === 'direct'
                      ? 'bg-yellow-500 text-black shadow-md'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span>🎁</span>
                  <span>Direct Player Gift</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOwnerSubTab('history')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    ownerSubTab === 'history'
                      ? 'bg-yellow-500 text-black shadow-md'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span>📜</span>
                  <span>Vouchers ({codesList.length})</span>
                </button>
              </div>

              {/* Sub-tab 1: Generate Promo Voucher */}
              {ownerSubTab === 'generate' && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                      <span className="text-yellow-400">⚡</span>
                      <span>Step 1: Choose Tier to Gift</span>
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Select which membership tier this voucher will activate when redeemed:
                    </p>
                  </div>

                  {/* 4 Tier Selection Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {giftableTiers.map((t) => {
                      const isSelected = voucherTier === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setVoucherTier(t.id)}
                          className={`p-3 rounded-xl border text-left transition-all relative flex flex-col justify-between ${
                            isSelected
                              ? 'bg-yellow-500/10 border-yellow-500 shadow-[0_0_15px_rgba(234,179,8,0.25)] ring-1 ring-yellow-500'
                              : 'bg-card/60 border-border hover:border-border/80 hover:bg-secondary/40'
                          }`}
                        >
                          {isSelected && (
                            <span className="absolute top-2 right-2 text-yellow-400 text-xs font-black">
                              ✓
                            </span>
                          )}
                          <div>
                            <span className="text-xl mb-1 block">{t.badge}</span>
                            <div className="text-xs font-bold text-foreground">{t.name}</div>
                            <div className="text-[11px] font-semibold text-primary">{t.priceLabel}</div>
                          </div>
                          <div className="mt-2 pt-2 border-t border-border/40 text-[10px] text-muted-foreground">
                            {t.id === TIER_IDS.PLATINUM
                              ? 'Unlimited + Ads'
                              : t.id === TIER_IDS.DIAMOND
                              ? 'Unlimited + No Ads'
                              : `${t.analysisLimits.maxDailyAnalyses}/day + No Ads`}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Step 2: Duration */}
                  <div className="pt-2">
                    <h3 className="text-sm font-bold text-foreground flex items-center gap-2 mb-1">
                      <span className="text-yellow-400">⏱</span>
                      <span>Step 2: Choose Voucher Duration</span>
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
                      {Object.entries(DURATION_LABELS).map(([durKey, durLabel]) => {
                        const isSelected = voucherDuration === durKey;
                        return (
                          <button
                            key={durKey}
                            type="button"
                            onClick={() => setVoucherDuration(durKey)}
                            className={`py-2 px-3 rounded-lg text-xs font-bold border transition-all ${
                              isSelected
                                ? 'bg-yellow-500 text-black border-yellow-500 shadow-sm'
                                : 'bg-secondary/40 border-border text-foreground hover:bg-secondary/70'
                            }`}
                          >
                            {durLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 3: Generate Button */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleGenerateVoucher}
                      disabled={voucherLoading}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-400 hover:to-amber-400 text-black font-black text-sm transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                    >
                      {voucherLoading ? (
                        <span>Generating Voucher Code...</span>
                      ) : (
                        <>
                          <span>⚡</span>
                          <span>Generate {TIERS[voucherTier]?.name} Voucher ({DURATION_LABELS[voucherDuration]})</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Generated Voucher Display Box */}
                  {latestVoucher && (
                    <div className="p-4 rounded-xl bg-gradient-to-br from-yellow-500/15 via-background to-amber-500/10 border-2 border-yellow-500/60 shadow-xl space-y-3 animate-in fade-in zoom-in-95">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">🎉</span>
                          <span className="text-xs font-black text-yellow-400 uppercase tracking-wider">
                            Voucher Ready to Gift!
                          </span>
                        </div>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-bold">
                          Active & Unredeemed
                        </span>
                      </div>

                      {/* Code Display + Copy */}
                      <div className="flex flex-col sm:flex-row items-center gap-2 bg-black/60 p-3 rounded-lg border border-yellow-500/40">
                        <span className="font-mono text-base sm:text-lg font-black tracking-widest text-yellow-300 flex-1 text-center sm:text-left select-all">
                          {latestVoucher.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyVoucher(latestVoucher.code)}
                          className={`w-full sm:w-auto px-4 py-2 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                            voucherCopied
                              ? 'bg-emerald-500 text-black font-bold'
                              : 'bg-yellow-500 hover:bg-yellow-400 text-black'
                          }`}
                        >
                          <span>{voucherCopied ? '✓' : '📋'}</span>
                          <span>{voucherCopied ? 'Copied to Clipboard!' : 'Copy Voucher Code'}</span>
                        </button>
                      </div>

                      {/* Info Pills */}
                      <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                        <span className="px-2 py-1 rounded bg-secondary/60 border border-border">
                          Plan: <strong className="text-foreground">{TIERS[latestVoucher.tier]?.badge} {TIERS[latestVoucher.tier]?.name}</strong>
                        </span>
                        <span className="px-2 py-1 rounded bg-secondary/60 border border-border">
                          Duration: <strong className="text-foreground">{DURATION_LABELS[latestVoucher.duration] || latestVoucher.duration}</strong>
                        </span>
                        <span className="px-2 py-1 rounded bg-secondary/60 border border-border">
                          Created by: <strong className="text-foreground">{latestVoucher.createdBy}</strong>
                        </span>
                      </div>

                      {/* Instructions */}
                      <div className="p-2.5 rounded-lg bg-secondary/30 border border-border text-xs text-muted-foreground">
                        <span className="font-bold text-foreground">How the player redeems this:</span>
                        <p className="mt-0.5 text-[11px]">
                          Give this code to your player. They open Phoenix Chess, click <strong className="text-foreground">Plans</strong>, paste the code into <strong className="text-foreground">"Have a Gift Code or Promo Voucher?"</strong> below, and click <strong className="text-foreground">Redeem</strong>. Their account will be upgraded immediately!
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Sub-tab 2: Direct Gift */}
              {ownerSubTab === 'direct' && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-foreground">Gift a Tier Directly to Any Player</h3>
                    <p className="text-xs text-muted-foreground">
                      Instantly upgrades the player's account without them needing to enter a voucher code.
                    </p>
                  </div>

                  <form onSubmit={handleDirectGiftSubmit} className="space-y-4 bg-secondary/20 border border-border p-4 rounded-xl">
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1">
                        Target Username or Registered Email
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. friend_username or player@gmail.com"
                        value={directUser}
                        onChange={(e) => setDirectUser(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg bg-background border border-border text-foreground focus:outline-none focus:ring-1 focus:ring-yellow-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1">Select Tier</label>
                        <select
                          value={directTier}
                          onChange={(e) => setDirectTier(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-lg bg-background border border-border text-foreground focus:outline-none focus:ring-1 focus:ring-yellow-500"
                        >
                          {giftableTiers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.badge} {t.name} ({t.priceLabel})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1">Select Duration</label>
                        <select
                          value={directDuration}
                          onChange={(e) => setDirectDuration(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-lg bg-background border border-border text-foreground focus:outline-none focus:ring-1 focus:ring-yellow-500"
                        >
                          {Object.entries(DURATION_LABELS).map(([durKey, durLabel]) => (
                            <option key={durKey} value={durKey}>
                              {durLabel}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={directLoading || !directUser.trim()}
                      className="w-full py-2.5 rounded-lg bg-yellow-500 hover:bg-yellow-400 text-black font-black text-xs transition-colors shadow flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      {directLoading ? 'Applying Upgrade...' : `🎁 Upgrade ${directUser.trim() || 'Player'} to ${TIERS[directTier]?.name}`}
                    </button>

                    {directFeedback && (
                      <div
                        className={`p-3 rounded-lg text-xs font-medium ${
                          directFeedback.type === 'success'
                            ? 'bg-emerald-950/40 border border-emerald-500/40 text-emerald-300'
                            : 'bg-rose-950/40 border border-rose-500/40 text-rose-300'
                        }`}
                      >
                        {directFeedback.message}
                      </div>
                    )}
                  </form>
                </div>
              )}

              {/* Sub-tab 3: History & Manage */}
              {ownerSubTab === 'history' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-foreground">All Generated Vouchers</h3>
                      <p className="text-xs text-muted-foreground">
                        Review active, redeemed, or revoked gift voucher codes.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={loadCodes}
                      className="px-2.5 py-1 text-xs rounded bg-secondary hover:bg-secondary/80 border border-border text-muted-foreground hover:text-foreground transition"
                    >
                      ↻ Refresh
                    </button>
                  </div>

                  {codesList.length === 0 ? (
                    <div className="text-center py-8 text-xs text-muted-foreground bg-secondary/20 rounded-xl border border-border">
                      No gift vouchers generated yet. Click "Create Promo Voucher" above to generate your first one!
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {codesList.map((item) => {
                        const isRedeemed = !!item.redeemed;
                        const isRevoked = !!item.revoked;
                        const isAvailable = !isRedeemed && !isRevoked;
                        const tierInfo = TIERS[item.tier];

                        return (
                          <div
                            key={item.code}
                            className="p-3 rounded-xl bg-card border border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-black text-sm text-foreground select-all">
                                  {item.code}
                                </span>
                                <span className="font-semibold text-primary">
                                  {tierInfo?.badge} {tierInfo?.name || item.tier}
                                </span>
                                <span className="text-[10px] text-muted-foreground">
                                  ({DURATION_LABELS[item.duration] || item.duration})
                                </span>
                              </div>
                              <div className="text-[10px] text-muted-foreground">
                                Created {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'recently'}
                                {item.redeemedBy && ` • Redeemed by @${item.redeemedBy}`}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 self-end sm:self-center">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                  isRedeemed
                                    ? 'bg-blue-500/20 text-blue-400 border-blue-500/40'
                                    : isRevoked
                                    ? 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                                    : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                                }`}
                              >
                                {isRedeemed ? 'Redeemed' : isRevoked ? 'Revoked' : 'Active'}
                              </span>

                              {isAvailable && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyVoucher(item.code)}
                                    className="px-2.5 py-1 rounded bg-secondary hover:bg-secondary/80 text-foreground font-semibold border border-border text-[11px] transition"
                                  >
                                    Copy
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRevokeCode(item.code)}
                                    disabled={revokeLoading === item.code}
                                    className="px-2.5 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-semibold border border-rose-500/30 text-[11px] transition disabled:opacity-50"
                                  >
                                    {revokeLoading === item.code ? 'Revoking...' : 'Revoke'}
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* REDEEM GIFT CODE SECTION */}
          <div className="bg-secondary/30 border border-border/80 rounded-xl p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                  <span>🎁</span> Have a Gift Code or Promo Voucher?
                </h3>
                <p className="text-xs text-muted-foreground">
                  Enter your code from the owner or a giveaway to immediately activate your subscription.
                </p>
              </div>

              <form onSubmit={handleRedeem} className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="e.g. PHX-GOLD-XXXX-YYYY"
                  value={giftCodeInput}
                  onChange={(e) => setGiftCodeInput(e.target.value.toUpperCase())}
                  className="px-3 py-2 text-xs font-mono rounded-lg bg-background border border-border text-foreground focus:outline-none focus:ring-1 focus:ring-primary w-48 sm:w-56"
                />
                <button
                  type="submit"
                  disabled={redeemLoading || !giftCodeInput.trim()}
                  className="px-4 py-2 rounded-lg bg-primary text-primary-foreground font-bold text-xs hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  {redeemLoading ? 'Verifying...' : 'Redeem'}
                </button>
              </form>
            </div>

            {/* Feedback alert */}
            {redeemFeedback && (
              <div
                className={`mt-3 p-2.5 rounded-lg text-xs font-medium ${
                  redeemFeedback.type === 'success'
                    ? 'bg-emerald-950/40 border border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-950/40 border border-rose-500/40 text-rose-300'
                }`}
              >
                {redeemFeedback.message}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-border/60 bg-background/50 flex items-center justify-between text-xs text-muted-foreground">
          <span>Phoenix Chess Subscriptions • Satya Studios</span>
          <button onClick={onClose} className="hover:text-foreground transition-colors font-medium">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
