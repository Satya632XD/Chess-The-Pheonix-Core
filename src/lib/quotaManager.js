// src/lib/quotaManager.js
// Daily Quota Manager for Stockfish Analysis & Opening Explorer
// Automatically resets usage at local midnight. Owner bypasses all limits.

import { getTierConfig, TIER_IDS, isOwnerUser } from '../config/tierConfig.js';


const STORAGE_KEY_PREFIX = 'phoenix_daily_quota_';

/**
 * Returns current date string formatted as YYYY-MM-DD in local time
 */
export function getLocalDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Retrieves the storage key for a user (or device guest if not logged in)
 */
function getStorageKey(user) {
  const userId = user?.id || user?._id || user?.username || 'local_guest';
  return `${STORAGE_KEY_PREFIX}${userId}`;
}

/**
 * Resets daily usage if the stored date is different from today's local date.
 * Returns the active record for today.
 */
export function resetDailyUsageIfNeeded(user) {
  const key = getStorageKey(user);
  const today = getLocalDateString();

  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.date === today) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('[QuotaManager] Failed to read stored quota:', err);
  }

  // If new day or uninitialized, initialize fresh record for today
  const freshRecord = {
    date: today,
    analysesUsed: 0,
    openingsUsed: 0,
    lastUpdated: new Date().toISOString(),
  };

  try {
    localStorage.setItem(key, JSON.stringify(freshRecord));
  } catch (err) {
    console.warn('[QuotaManager] Failed to save fresh quota:', err);
  }

  return freshRecord;
}

/**
 * Get current daily usage counters
 */
export function getDailyUsage(user) {
  return resetDailyUsageIfNeeded(user);
}

/**
 * Returns whether the user is an owner (bypasses all quotas and rules)
 */
export function isOwner(user) {
  return isOwnerUser(user) || user?.tier === TIER_IDS.OWNER;
}


/**
 * Checks if the user can perform a Stockfish Game Review / Analysis
 */
export function canAnalyze(user) {
  if (isOwner(user)) return true;

  const tier = getTierConfig(user);
  const limit = tier.analysisLimits.maxDailyAnalyses;

  if (limit === Infinity) return true;

  const usage = resetDailyUsageIfNeeded(user);
  return (usage.analysesUsed || 0) < limit;
}

/**
 * Checks if the user can perform an Opening Explorer lookup
 */
export function canUseOpeningExplorer(user) {
  if (isOwner(user)) return true;

  const tier = getTierConfig(user);
  const limit = tier.openingExplorerLimits.maxDailyOpenings;

  if (limit === Infinity) return true;

  const usage = resetDailyUsageIfNeeded(user);
  return (usage.openingsUsed || 0) < limit;
}

/**
 * Increments analysis usage counter.
 * Owner and unlimited tiers never decrement or increment quotas.
 */
export function incrementAnalysisUsage(user) {
  if (isOwner(user)) return { analysesUsed: 0, unlimited: true };

  const tier = getTierConfig(user);
  if (tier.analysisLimits.maxDailyAnalyses === Infinity) {
    return { analysesUsed: 0, unlimited: true };
  }

  const key = getStorageKey(user);
  const current = resetDailyUsageIfNeeded(user);
  const updated = {
    ...current,
    analysesUsed: (current.analysesUsed || 0) + 1,
    lastUpdated: new Date().toISOString(),
  };

  try {
    localStorage.setItem(key, JSON.stringify(updated));
  } catch (err) {
    console.warn('[QuotaManager] Error writing analysis usage:', err);
  }

  return updated;
}

/**
 * Increments opening explorer usage counter.
 * Owner and unlimited tiers never decrement or increment quotas.
 */
export function incrementOpeningUsage(user) {
  if (isOwner(user)) return { openingsUsed: 0, unlimited: true };

  const tier = getTierConfig(user);
  if (tier.openingExplorerLimits.maxDailyOpenings === Infinity) {
    return { openingsUsed: 0, unlimited: true };
  }

  const key = getStorageKey(user);
  const current = resetDailyUsageIfNeeded(user);
  const updated = {
    ...current,
    openingsUsed: (current.openingsUsed || 0) + 1,
    lastUpdated: new Date().toISOString(),
  };

  try {
    localStorage.setItem(key, JSON.stringify(updated));
  } catch (err) {
    console.warn('[QuotaManager] Error writing opening usage:', err);
  }

  return updated;
}

/**
 * Returns remaining daily analyses for display in UI
 */
export function getRemainingDailyAnalyses(user) {
  if (isOwner(user)) return 'Unlimited';

  const tier = getTierConfig(user);
  const limit = tier.analysisLimits.maxDailyAnalyses;
  if (limit === Infinity) return 'Unlimited';

  const usage = resetDailyUsageIfNeeded(user);
  const remaining = Math.max(0, limit - (usage.analysesUsed || 0));
  return remaining;
}

/**
 * Returns remaining daily opening explorer lookups for display in UI
 */
export function getRemainingDailyOpenings(user) {
  if (isOwner(user)) return 'Unlimited';

  const tier = getTierConfig(user);
  const limit = tier.openingExplorerLimits.maxDailyOpenings;
  if (limit === Infinity) return 'Unlimited';

  const usage = resetDailyUsageIfNeeded(user);
  const remaining = Math.max(0, limit - (usage.openingsUsed || 0));
  return remaining;
}

export const quotaManager = {
  canAnalyze,
  canUseOpeningExplorer,
  incrementAnalysisUsage,
  incrementOpeningUsage,
  resetDailyUsageIfNeeded,
  getDailyUsage,
  getRemainingDailyAnalyses,
  getRemainingDailyOpenings,
  isOwner,
  getLocalDateString,
};

export default quotaManager;
