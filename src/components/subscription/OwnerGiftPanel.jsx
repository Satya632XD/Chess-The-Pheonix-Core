// src/components/subscription/OwnerGiftPanel.jsx
// Complete Owner Admin Panel for Direct Gifting, Promo Code Generation & Revocation
// Visible ONLY when user.role === "owner"

import React, { useState, useEffect } from 'react';
import { useSubscription } from '../../context/SubscriptionContext';
import { useAuth } from '../../context/AuthContext';
import { TIER_IDS, TIERS } from '../../config/tierConfig';
import giftCodeManager, { DURATION_OPTIONS, DURATION_LABELS } from '../../lib/giftCodeManager';

export default function OwnerGiftPanel({ isOpen, onClose }) {
  const { user, token } = useAuth();
  const { isOwner } = useSubscription();

  const [activeTab, setActiveTab] = useState('direct'); // 'direct' | 'generate' | 'manage'

  // Direct Gift State
  const [targetUser, setTargetUser] = useState('');
  const [directTier, setDirectTier] = useState(TIER_IDS.GOLD);
  const [directDuration, setDirectDuration] = useState(DURATION_OPTIONS.ONE_MONTH);
  const [directLoading, setDirectLoading] = useState(false);
  const [directMessage, setDirectMessage] = useState(null);

  // Generate Code State
  const [genCodeTier, setGenCodeTier] = useState(TIER_IDS.DIAMOND);
  const [genCodeDuration, setGenCodeDuration] = useState(DURATION_OPTIONS.THREE_MONTHS);
  const [genCodeLoading, setGenCodeLoading] = useState(false);
  const [latestCode, setLatestCode] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Manage Codes State
  const [codesList, setCodesList] = useState([]);
  const [revokeLoading, setRevokeLoading] = useState(null);

  // Load codes
  const loadCodes = async () => {
    const list = giftCodeManager.getStoredGiftCodes();
    setCodesList(list);
    if (token) {
      try {
        const serverCodes = await giftCodeManager.fetchServerGiftCodes(token);
        if (serverCodes && serverCodes.length > 0) {
          setCodesList(serverCodes);
        }
      } catch (err) {
        console.warn('Could not fetch server codes:', err);
      }
    }
  };

  useEffect(() => {
    if (isOpen && isOwner) {
      loadCodes();
    }
  }, [isOpen, isOwner, token]);

  // Security gate: ONLY visible if authenticated user has owner role
  if (!isOpen || !isOwner) {
    return null;
  }

  // Handle Direct Gifting
  const handleDirectGift = async (e) => {
    e.preventDefault();
    if (!targetUser.trim()) {
      setDirectMessage({ type: 'error', text: 'Please enter target username or email.' });
      return;
    }

    setDirectLoading(true);
    setDirectMessage(null);

    try {
      const result = await giftCodeManager.giftTierDirectly({
        targetIdentifier: targetUser.trim(),
        tier: directTier,
        duration: directDuration,
        giftedBy: user?.username || 'Owner',
        token,
      });

      setDirectMessage({
        type: 'success',
        text: `Successfully gifted ${TIERS[directTier]?.name} (${DURATION_LABELS[directDuration]}) to ${targetUser.trim()}!`,
      });
      setTargetUser('');
    } catch (err) {
      setDirectMessage({ type: 'error', text: err.message || 'Direct gifting failed.' });
    } finally {
      setDirectLoading(false);
    }
  };

  // Handle Code Generation
  const handleGenerateCode = async () => {
    setGenCodeLoading(true);
    setCopiedCode(false);

    try {
      const newEntry = await giftCodeManager.generateGiftCode({
        tier: genCodeTier,
        duration: genCodeDuration,
        createdBy: user?.username || 'Owner',
        token,
      });
      setLatestCode(newEntry);
      loadCodes();
    } catch (err) {
      alert(`Failed to generate code: ${err.message}`);
    } finally {
      setGenCodeLoading(false);
    }
  };

  // Handle Copy Code
  const handleCopyCode = (code) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    }
  };

  // Handle Revoke Code
  const handleRevokeCode = async (code) => {
    if (!confirm(`Are you sure you want to revoke gift code ${code}?`)) return;

    setRevokeLoading(code);
    try {
      await giftCodeManager.revokeGiftCode(code, token);
      loadCodes();
      if (latestCode?.code === code) {
        setLatestCode(prev => prev ? { ...prev, revoked: true } : null);
      }
    } catch (err) {
      alert(`Revoke failed: ${err.message}`);
    } finally {
      setRevokeLoading(null);
    }
  };

  const giftableTiers = [
    TIERS[TIER_IDS.SILVER],
    TIERS[TIER_IDS.GOLD],
    TIERS[TIER_IDS.PLATINUM],
    TIERS[TIER_IDS.DIAMOND],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl max-h-[92vh] bg-card border border-yellow-500/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-foreground font-inter">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/80 bg-yellow-950/20">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">👑</span>
            <div>
              <h2 className="text-lg font-black tracking-tight text-foreground flex items-center gap-2">
                Owner Admin & Gifting Panel
                <span className="text-[10px] bg-yellow-500/20 text-yellow-400 font-bold px-2 py-0.5 rounded-full border border-yellow-500/40">
                  Creator Privileges
                </span>
              </h2>
              <p className="text-xs text-muted-foreground">
                Logged in as <span className="font-semibold text-yellow-400">{user?.username || 'Owner'}</span> • Full Authorization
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

        {/* Navigation Tabs */}
        <div className="flex items-center px-6 pt-3 pb-1 border-b border-border/40 gap-2 text-xs">
          <button
            onClick={() => setActiveTab('direct')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === 'direct'
                ? 'bg-yellow-500 text-black shadow-md'
                : 'text-muted-foreground hover:text-foreground bg-secondary/50'
            }`}
          >
            <span>🎁</span> Direct User Gift
          </button>
          <button
            onClick={() => setActiveTab('generate')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === 'generate'
                ? 'bg-yellow-500 text-black shadow-md'
                : 'text-muted-foreground hover:text-foreground bg-secondary/50'
            }`}
          >
            <span>⚡</span> Generate Gift Codes
          </button>
          <button
            onClick={() => setActiveTab('manage')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === 'manage'
                ? 'bg-yellow-500 text-black shadow-md'
                : 'text-muted-foreground hover:text-foreground bg-secondary/50'
            }`}
          >
            <span>📋</span> View / Revoke Codes ({codesList.length})
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: Direct Gift */}
          {activeTab === 'direct' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-foreground">Gift a Tier Directly to Any Player</h3>
                <p className="text-xs text-muted-foreground">
                  Upgrades the player's account immediately without requiring a promo code.
                </p>
              </div>

              <form onSubmit={handleDirectGift} className="space-y-4 bg-secondary/20 border border-border p-4 rounded-xl">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    Target Username or Registered Email
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. SatyaFriend99 or friend@gmail.com"
                    value={targetUser}
                    onChange={(e) => setTargetUser(e.target.value)}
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
                    <label className="block text-xs font-semibold text-foreground mb-1">Duration</label>
                    <select
                      value={directDuration}
                      onChange={(e) => setDirectDuration(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg bg-background border border-border text-foreground focus:outline-none focus:ring-1 focus:ring-yellow-500"
                    >
                      {Object.entries(DURATION_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {directMessage && (
                  <div
                    className={`p-2.5 rounded-lg text-xs font-medium ${
                      directMessage.type === 'success'
                        ? 'bg-emerald-950/40 border border-emerald-500/40 text-emerald-300'
                        : 'bg-rose-950/40 border border-rose-500/40 text-rose-300'
                    }`}
                  >
                    {directMessage.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={directLoading}
                  className="w-full py-2.5 rounded-lg bg-yellow-500 hover:bg-yellow-400 text-black font-bold text-xs transition-colors shadow-lg shadow-yellow-500/20 disabled:opacity-50"
                >
                  {directLoading ? 'Applying Gift...' : '🎁 Gift Tier Directly'}
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: Generate Gift Codes */}
          {activeTab === 'generate' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-foreground">Generate Redeemable Gift Voucher</h3>
                <p className="text-xs text-muted-foreground">
                  Create a unique promo code to share with friends, tournament winners, or followers.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-secondary/20 border border-border p-4 rounded-xl">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">Select Tier</label>
                  <select
                    value={genCodeTier}
                    onChange={(e) => setGenCodeTier(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg bg-background border border-border text-foreground focus:outline-none focus:ring-1 focus:ring-yellow-500"
                  >
                    {giftableTiers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.badge} {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">Duration</label>
                  <select
                    value={genCodeDuration}
                    onChange={(e) => setGenCodeDuration(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg bg-background border border-border text-foreground focus:outline-none focus:ring-1 focus:ring-yellow-500"
                  >
                    {Object.entries(DURATION_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 pt-2">
                  <button
                    onClick={handleGenerateCode}
                    disabled={genCodeLoading}
                    className="w-full py-2.5 rounded-lg bg-yellow-500 hover:bg-yellow-400 text-black font-bold text-xs transition-colors shadow-lg shadow-yellow-500/20 disabled:opacity-50"
                  >
                    {genCodeLoading ? 'Generating Unique Code...' : '⚡ Generate New Gift Code'}
                  </button>
                </div>
              </div>

              {/* Display newly generated code */}
              {latestCode && (
                <div className="p-4 rounded-xl border border-yellow-500/50 bg-yellow-950/30 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-yellow-400">
                    Generated Code (Ready to Share)
                  </span>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-base font-extrabold text-foreground tracking-wider">
                      {latestCode.code}
                    </span>
                    <button
                      onClick={() => handleCopyCode(latestCode.code)}
                      className="px-3 py-1.5 rounded-lg bg-yellow-500 text-black text-xs font-bold hover:bg-yellow-400 transition-colors"
                    >
                      {copiedCode ? '✓ Copied!' : '📋 Copy'}
                    </button>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Tier: <span className="text-foreground font-semibold">{TIERS[latestCode.tier]?.name}</span> • Duration: <span className="text-foreground font-semibold">{DURATION_LABELS[latestCode.duration]}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Manage & Revoke Codes */}
          {activeTab === 'manage' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-foreground">Active & Historic Gift Codes</h3>
                <p className="text-xs text-muted-foreground">
                  View redemption status and revoke codes at any time.
                </p>
              </div>

              {codesList.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                  No gift codes generated yet. Use the "Generate Gift Codes" tab to create one.
                </div>
              ) : (
                <div className="overflow-x-auto border border-border rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-secondary/40 border-b border-border">
                        <th className="p-2.5 font-semibold text-muted-foreground">Code</th>
                        <th className="p-2.5 font-semibold text-muted-foreground">Tier</th>
                        <th className="p-2.5 font-semibold text-muted-foreground">Duration</th>
                        <th className="p-2.5 font-semibold text-muted-foreground">Status</th>
                        <th className="p-2.5 font-semibold text-muted-foreground">Redeemed By</th>
                        <th className="p-2.5 font-semibold text-muted-foreground text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {codesList.map((entry) => {
                        const isExpired = entry.expiresAt && new Date(entry.expiresAt) < new Date();
                        let statusBadge = (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                            Active
                          </span>
                        );
                        if (entry.revoked) {
                          statusBadge = (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                              Revoked
                            </span>
                          );
                        } else if (entry.used) {
                          statusBadge = (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30">
                              Redeemed
                            </span>
                          );
                        } else if (isExpired) {
                          statusBadge = (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-gray-500/20 text-gray-400 border border-gray-500/30">
                              Expired
                            </span>
                          );
                        }

                        return (
                          <tr key={entry.code} className="hover:bg-secondary/20">
                            <td className="p-2.5 font-mono font-bold text-foreground">
                              {entry.code}
                            </td>
                            <td className="p-2.5 font-medium">
                              {TIERS[entry.tier]?.badge} {TIERS[entry.tier]?.name}
                            </td>
                            <td className="p-2.5 text-muted-foreground">
                              {DURATION_LABELS[entry.duration] || entry.duration}
                            </td>
                            <td className="p-2.5">{statusBadge}</td>
                            <td className="p-2.5 text-muted-foreground">
                              {entry.redeemedBy || '—'}
                            </td>
                            <td className="p-2.5 text-right">
                              {!entry.used && !entry.revoked && (
                                <button
                                  onClick={() => handleRevokeCode(entry.code)}
                                  disabled={revokeLoading === entry.code}
                                  className="px-2.5 py-1 rounded bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 text-[11px] font-semibold transition-colors border border-rose-500/30"
                                >
                                  {revokeLoading === entry.code ? 'Revoking...' : 'Revoke'}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-border/60 bg-background/50 flex items-center justify-between text-xs text-muted-foreground">
          <span>Owner Administration Console</span>
          <button onClick={onClose} className="hover:text-foreground transition-colors font-medium">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
