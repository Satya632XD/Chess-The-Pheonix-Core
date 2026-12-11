// src/config/tierConfig.js
// Centralized Tier Configuration System for Phoenix Chess

export const TIER_IDS = {
  FREE: 'free',
  SILVER: 'silver',
  GOLD: 'gold',
  PLATINUM: 'platinum',
  DIAMOND: 'diamond',
  OWNER: 'owner',
};

export const TIERS = {
  [TIER_IDS.FREE]: {
    id: TIER_IDS.FREE,
    name: 'Free',
    price: 0,
    priceLabel: 'Free Forever',
    badge: null,
    badgeTitle: 'Free Player',
    color: 'text-gray-400',
    borderColor: 'border-gray-700',
    bgColor: 'bg-gray-800/40',
    adPolicy: {
      hasAds: true,
      showBanner: true,
      showInterstitial: true,
      showRewarded: true,
    },
    analysisLimits: {
      maxDailyAnalyses: 3,
      depth: 8,
    },
    openingExplorerLimits: {
      maxDailyOpenings: 1,
    },
    premiumFeatureFlags: {
      allBots: false, // Access to basic bots (Astra, Orion, TitanX)
      priorityReview: false,
      deepAnalysis: false,
      adminControls: false,
      noAds: false,
    },
    features: [
      '3 Stockfish Game Analyses / day',
      '1 Opening Explorer lookup / day',
      'Access to 3 Satya Engine bots',
      'Local & Online multiplayer',
      'Supported by non-intrusive ads',
    ],
  },

  [TIER_IDS.SILVER]: {
    id: TIER_IDS.SILVER,
    name: 'Silver',
    price: 199,
    priceLabel: '₹199 / month',
    badge: '🥈',
    badgeTitle: 'Silver Member',
    color: 'text-slate-300',
    borderColor: 'border-slate-400/40',
    bgColor: 'bg-slate-800/40',
    adPolicy: {
      hasAds: false,
      showBanner: false,
      showInterstitial: false,
      showRewarded: false,
    },
    analysisLimits: {
      maxDailyAnalyses: 5,
      depth: 10,
    },
    openingExplorerLimits: {
      maxDailyOpenings: 2,
    },
    premiumFeatureFlags: {
      allBots: false,
      priorityReview: false,
      deepAnalysis: false,
      adminControls: false,
      noAds: true,
    },
    features: [
      '100% Ad-Free Experience',
      '5 Stockfish Game Analyses / day',
      '2 Opening Explorer lookups / day',
      'Silver 🥈 Profile & Leaderboard badge',
      'Saved game history',
    ],
  },

  [TIER_IDS.GOLD]: {
    id: TIER_IDS.GOLD,
    name: 'Gold',
    price: 399,
    priceLabel: '₹399 / month',
    badge: '🥇',
    badgeTitle: 'Gold Member',
    color: 'text-amber-400',
    borderColor: 'border-amber-500/50',
    bgColor: 'bg-amber-950/20',
    adPolicy: {
      hasAds: false,
      showBanner: false,
      showInterstitial: false,
      showRewarded: false,
    },
    analysisLimits: {
      maxDailyAnalyses: 10,
      depth: 12,
    },
    openingExplorerLimits: {
      maxDailyOpenings: 10,
    },
    premiumFeatureFlags: {
      allBots: true, // Unlocks Vortex, Zenith, Phoenix Prime, Beast of Baku
      priorityReview: true,
      deepAnalysis: true,
      adminControls: false,
      noAds: true,
    },
    features: [
      '100% Ad-Free Experience',
      '10 Stockfish Game Analyses / day',
      '10 Opening Explorer lookups / day',
      'Access to ALL Satya Engine bots (including Beast of Baku)',
      'Gold 🥇 Profile & Leaderboard badge',
      'Advanced move accuracy insights',
    ],
  },

  [TIER_IDS.PLATINUM]: {
    id: TIER_IDS.PLATINUM,
    name: 'Platinum',
    price: 299,
    priceLabel: '₹299 / month',
    badge: '🛡️',
    badgeTitle: 'Platinum Member (Ad-Supported Power Plan)',
    color: 'text-cyan-400',
    borderColor: 'border-cyan-500/50',
    bgColor: 'bg-cyan-950/20',
    adPolicy: {
      hasAds: true, // Diamond features with ads enabled
      showBanner: true,
      showInterstitial: true,
      showRewarded: false,
    },
    analysisLimits: {
      maxDailyAnalyses: Infinity,
      depth: 14,
    },
    openingExplorerLimits: {
      maxDailyOpenings: Infinity,
    },
    premiumFeatureFlags: {
      allBots: true,
      priorityReview: true,
      deepAnalysis: true,
      adminControls: false,
      noAds: false, // Has ads
    },
    features: [
      'UNLIMITED Stockfish Game Analyses',
      'UNLIMITED Opening Explorer lookups',
      'Access to ALL Satya Engine bots',
      'Platinum 🛡️ Profile & Leaderboard badge',
      'Ad-supported power tier at budget pricing',
    ],
  },

  [TIER_IDS.DIAMOND]: {
    id: TIER_IDS.DIAMOND,
    name: 'Diamond',
    price: 599,
    priceLabel: '₹599 / month',
    badge: '💎',
    badgeTitle: 'Diamond VIP Member',
    color: 'text-sky-300',
    borderColor: 'border-sky-400/60',
    bgColor: 'bg-sky-950/30',
    adPolicy: {
      hasAds: false,
      showBanner: false,
      showInterstitial: false,
      showRewarded: false,
    },
    analysisLimits: {
      maxDailyAnalyses: Infinity,
      depth: 16,
    },
    openingExplorerLimits: {
      maxDailyOpenings: Infinity,
    },
    premiumFeatureFlags: {
      allBots: true,
      priorityReview: true,
      deepAnalysis: true,
      adminControls: false,
      noAds: true,
    },
    features: [
      '100% Ad-Free Pure VIP Experience',
      'UNLIMITED Stockfish Game Analyses',
      'UNLIMITED Opening Explorer lookups',
      'Access to ALL Satya Engine bots (including Beast of Baku)',
      'Diamond 💎 Profile & Leaderboard badge',
      'Fastest priority analysis engine',
    ],
  },

  [TIER_IDS.OWNER]: {
    id: TIER_IDS.OWNER,
    name: 'Owner',
    price: 0,
    priceLabel: 'Creator / Owner',
    badge: '👑',
    badgeTitle: 'Game Owner & Creator',
    color: 'text-yellow-400',
    borderColor: 'border-yellow-500/80',
    bgColor: 'bg-yellow-950/40',
    adPolicy: {
      hasAds: false,
      showBanner: false,
      showInterstitial: false,
      showRewarded: false,
    },
    analysisLimits: {
      maxDailyAnalyses: Infinity,
      depth: 20,
    },
    openingExplorerLimits: {
      maxDailyOpenings: Infinity,
    },
    premiumFeatureFlags: {
      allBots: true,
      priorityReview: true,
      deepAnalysis: true,
      adminControls: true, // Full admin panel, gifting, promo codes
      noAds: true,
    },
    features: [
      'Complete Admin Controls & Tier Gifting',
      'Generate & Revoke Promo / Gift Codes',
      '0 Ads Forever',
      'Unlimited Stockfish 18 Analyses (Max Depth 20)',
      'Unlimited Opening Explorer',
      'Creator 👑 Crown Badge',
    ],
  },
};

export const OWNER_USERNAME = 'satyatheappdev56';

export function isOwnerUser(user) {
  if (!user) return false;
  const username = (user.username || user.displayName || '').trim().toLowerCase();
  return (
    user.role === 'owner' ||
    user.tier === TIER_IDS.OWNER ||
    username === OWNER_USERNAME
  );
}


/**
 * Resolves a user's tier configuration.
 * Checks for owner role first, then tier property, defaulting to 'free'.
 */
export function getTierConfig(userOrTier) {
  if (!userOrTier) return TIERS[TIER_IDS.FREE];

  // If passed user object
  if (typeof userOrTier === 'object') {
    if (isOwnerUser(userOrTier)) {
      return TIERS[TIER_IDS.OWNER];
    }
    const tierId = (userOrTier.tier || userOrTier.subscription?.tier || TIER_IDS.FREE).toLowerCase();
    return TIERS[tierId] || TIERS[TIER_IDS.FREE];
  }

  // If passed tierId string
  const tierKey = String(userOrTier).toLowerCase();
  return TIERS[tierKey] || TIERS[TIER_IDS.FREE];
}


/**
 * Checks if a user or tier is completely ad-free
 */
export function isAdFree(userOrTier) {
  const config = getTierConfig(userOrTier);
  return !config.adPolicy.hasAds;
}
