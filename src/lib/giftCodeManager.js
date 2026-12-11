// src/lib/giftCodeManager.js
// Complete Gift Code & Direct Tier Gifting System for Phoenix Chess
// Supports duration calculations, code generation, validation, redemption, and revocation.

import { TIER_IDS, TIERS, isOwnerUser } from '../config/tierConfig.js';

const STORAGE_KEY_CODES = 'phoenix_gift_codes_registry';
const STORAGE_KEY_ACTIVE_SUB = 'phoenix_user_subscription';
const SERVER_URL = 'https://phoenix-chess-server.onrender.com';

export const DURATION_OPTIONS = {
  ONE_MONTH: '1_month',
  THREE_MONTHS: '3_months',
  ONE_YEAR: '1_year',
  LIFETIME: 'lifetime',
};

export const DURATION_LABELS = {
  [DURATION_OPTIONS.ONE_MONTH]: '1 Month',
  [DURATION_OPTIONS.THREE_MONTHS]: '3 Months',
  [DURATION_OPTIONS.ONE_YEAR]: '1 Year',
  [DURATION_OPTIONS.LIFETIME]: 'Lifetime',
};

/**
 * Calculates expiration timestamp based on duration
 */
export function calculateExpirationDate(duration, startDate = new Date()) {
  const d = new Date(startDate);
  switch (duration) {
    case DURATION_OPTIONS.ONE_MONTH:
      d.setDate(d.getDate() + 30);
      return d.toISOString();
    case DURATION_OPTIONS.THREE_MONTHS:
      d.setDate(d.getDate() + 90);
      return d.toISOString();
    case DURATION_OPTIONS.ONE_YEAR:
      d.setDate(d.getDate() + 365);
      return d.toISOString();
    case DURATION_OPTIONS.LIFETIME:
      return null; // Lifetime has no expiry
    default:
      d.setDate(d.getDate() + 30);
      return d.toISOString();
  }
}

/**
 * Generates an 8-character random alphanumeric string
 */
function randomSegment(len = 4) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let res = '';
  for (let i = 0; i < len; i++) {
    res += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return res;
}

/**
 * Loads all stored gift codes from local registry
 */
export function getStoredGiftCodes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CODES);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (err) {
    console.warn('[GiftCodeManager] Error reading gift codes:', err);
    return [];
  }
}

/**
 * Saves all gift codes to local registry
 */
function saveGiftCodes(codes) {
  try {
    localStorage.setItem(STORAGE_KEY_CODES, JSON.stringify(codes));
  } catch (err) {
    console.warn('[GiftCodeManager] Error saving gift codes:', err);
  }
}

/**
 * Generate a unique gift code
 * Prevents duplicates by verifying uniqueness against existing registry.
 */
export async function generateGiftCode({ tier, duration = DURATION_OPTIONS.ONE_MONTH, createdBy = 'Owner', token = null }) {
  const cleanTier = (tier || TIER_IDS.GOLD).toLowerCase();
  const tierConfig = TIERS[cleanTier] || TIERS[TIER_IDS.GOLD];

  const existingCodes = getStoredGiftCodes();
  const existingSet = new Set(existingCodes.map(c => c.code.toUpperCase()));

  let code;
  let attempts = 0;
  do {
    const seg1 = randomSegment(4);
    const seg2 = randomSegment(4);
    code = `PHX-${cleanTier.toUpperCase()}-${seg1}-${seg2}`;
    attempts++;
  } while (existingSet.has(code) && attempts < 100);

  const now = new Date();
  const expiresAt = calculateExpirationDate(duration, now);

  const newCodeEntry = {
    code,
    tier: tierConfig.id,
    duration,
    createdAt: now.toISOString(),
    expiresAt,
    used: false,
    redeemedBy: null,
    redeemedAt: null,
    createdBy,
    revoked: false,
  };

  existingCodes.unshift(newCodeEntry);
  saveGiftCodes(existingCodes);

  // If server connection is available with auth token, sync with backend
  if (token) {
    try {
      await fetch(`${SERVER_URL}/api/admin/generate-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newCodeEntry),
      });
    } catch (err) {
      console.warn('[GiftCodeManager] Server sync notice:', err.message);
    }
  }

  return newCodeEntry;
}

/**
 * Validates a gift code
 * Checks: Existence, whether used, whether revoked, whether expired.
 */
export async function validateGiftCode(rawCode, token = null) {
  if (!rawCode || typeof rawCode !== 'string') {
    return { valid: false, error: 'Please enter a valid gift code.' };
  }

  const normalized = rawCode.trim().toUpperCase();

  // Try server validation first if token is available
  if (token) {
    try {
      const res = await fetch(`${SERVER_URL}/api/subscription/validate-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ code: normalized }),
      });
      if (res.ok) {
        const data = await res.json();
        return data;
      }
    } catch {}
  }

  // Fallback to local verified registry
  const codes = getStoredGiftCodes();
  const found = codes.find(c => c.code.toUpperCase() === normalized);

  if (!found) {
    return { valid: false, error: 'Gift code not found. Please check spelling.' };
  }

  if (found.revoked) {
    return { valid: false, error: 'This gift code has been revoked by the administrator.' };
  }

  if (found.used) {
    return { valid: false, error: `This gift code was already redeemed on ${new Date(found.redeemedAt).toLocaleDateString()}.` };
  }

  if (found.expiresAt && new Date(found.expiresAt) < new Date()) {
    return { valid: false, error: 'This gift code has expired.' };
  }

  return {
    valid: true,
    code: found.code,
    tier: found.tier,
    duration: found.duration,
    expiresAt: found.expiresAt,
  };
}

/**
 * Redeems a gift code for a user
 * Marks code as used and applies subscription to user profile.
 */
export async function redeemGiftCode(rawCode, user, token = null) {
  const validation = await validateGiftCode(rawCode, token);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const normalized = rawCode.trim().toUpperCase();
  const now = new Date();
  const codes = getStoredGiftCodes();
  const codeIndex = codes.findIndex(c => c.code.toUpperCase() === normalized);

  const targetTier = validation.tier;
  const duration = validation.duration;
  const newExpiration = calculateExpirationDate(duration, now);

  const identifier = user?.username || user?.email || 'LocalPlayer';

  if (codeIndex !== -1) {
    codes[codeIndex].used = true;
    codes[codeIndex].redeemedBy = identifier;
    codes[codeIndex].redeemedAt = now.toISOString();
    saveGiftCodes(codes);
  }

  // Save active subscription payload locally
  const subscriptionPayload = {
    tier: targetTier,
    status: 'active',
    duration,
    startedAt: now.toISOString(),
    expiresAt: newExpiration,
    redeemedCode: normalized,
    source: 'gift_code',
  };

  try {
    localStorage.setItem(STORAGE_KEY_ACTIVE_SUB, JSON.stringify(subscriptionPayload));
  } catch {}

  // Server redemption call if online
  if (token) {
    try {
      await fetch(`${SERVER_URL}/api/subscription/redeem`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ code: normalized, user: identifier }),
      });
    } catch (err) {
      console.warn('[GiftCodeManager] Server redeem sync notice:', err.message);
    }
  }

  return subscriptionPayload;
}

/**
 * Revokes an existing gift code (Owner only)
 */
export async function revokeGiftCode(rawCode, token = null) {
  const normalized = (rawCode || '').trim().toUpperCase();
  const codes = getStoredGiftCodes();
  const codeIndex = codes.findIndex(c => c.code.toUpperCase() === normalized);

  if (codeIndex === -1) {
    throw new Error('Code not found in registry.');
  }

  codes[codeIndex].revoked = true;
  saveGiftCodes(codes);

  if (token) {
    try {
      await fetch(`${SERVER_URL}/api/admin/revoke-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ code: normalized }),
      });
    } catch {}
  }

  return codes[codeIndex];
}

/**
 * Directly gifts a tier to a user by username or email (Owner only)
 */
export async function giftTierDirectly({ targetIdentifier, tier, duration = DURATION_OPTIONS.ONE_MONTH, giftedBy = 'Owner', token = null }) {
  if (!targetIdentifier || !targetIdentifier.trim()) {
    throw new Error('Target username or email is required.');
  }

  const now = new Date();
  const expiresAt = calculateExpirationDate(duration, now);

  const payload = {
    target: targetIdentifier.trim(),
    tier: (tier || TIER_IDS.GOLD).toLowerCase(),
    duration,
    status: 'active',
    startedAt: now.toISOString(),
    expiresAt,
    giftedBy,
    source: 'owner_direct_gift',
  };

  // If gifting to current active session user
  try {
    localStorage.setItem(STORAGE_KEY_ACTIVE_SUB, JSON.stringify(payload));
  } catch {}

  // Sync to server database
  if (token) {
    try {
      const res = await fetch(`${SERVER_URL}/api/admin/gift-tier`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Server failed to record direct gift.');
      }
      return await res.json();
    } catch (err) {
      console.warn('[GiftCodeManager] Server direct gift notice:', err.message);
    }
  }

  return payload;
}

/**
 * Fetches all gift codes from the server database (Owner only)
 * Updates local cache as well.
 */
export async function fetchServerGiftCodes(token) {
  if (!token) return getStoredGiftCodes();

  try {
    const res = await fetch(`${SERVER_URL}/api/admin/gift-codes`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.codes)) {
        saveGiftCodes(data.codes);
        return data.codes;
      }
    }
  } catch (err) {
    console.warn('[GiftCodeManager] Server fetch gift codes notice:', err.message);
  }

  return getStoredGiftCodes();
}

/**
 * Gets currently active subscription for device/user
 */
export function getActiveSubscription(user) {
  if (isOwnerUser(user)) {
    return {
      tier: TIER_IDS.OWNER,
      status: 'active',
      duration: DURATION_OPTIONS.LIFETIME,
      expiresAt: null,
      source: 'role_owner',
    };
  }

  if (user?.subscription?.tier) {
    return user.subscription;
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY_ACTIVE_SUB);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Check if expired
      if (parsed.expiresAt && new Date(parsed.expiresAt) < new Date()) {
        localStorage.removeItem(STORAGE_KEY_ACTIVE_SUB);
        return null;
      }
      return parsed;
    }
  } catch {}

  return null;
}

export default {
  DURATION_OPTIONS,
  DURATION_LABELS,
  calculateExpirationDate,
  getStoredGiftCodes,
  fetchServerGiftCodes,
  generateGiftCode,
  validateGiftCode,
  redeemGiftCode,
  revokeGiftCode,
  giftTierDirectly,
  getActiveSubscription,
};
