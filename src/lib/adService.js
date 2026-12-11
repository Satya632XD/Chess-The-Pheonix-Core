// src/lib/adService.js
// Centralized Ad Management Service for Phoenix Chess
// Owner and Ad-Free tiers (Silver, Gold, Diamond, Owner) must NEVER see ads.

import { getTierConfig, isAdFree, isOwnerUser } from '../config/tierConfig.js';

let AdMob = null;
let BannerAdPosition = null;
let BannerAdSize = null;

// Dynamic import safe for web/desktop where @capacitor-community/admob is inactive
const loadAdMobPlugin = async () => {
  if (typeof window !== 'undefined' && window.Capacitor?.isNativePlatform()) {
    try {
      const module = await import('@capacitor-community/admob');
      AdMob = module.AdMob;
      BannerAdPosition = module.BannerAdPosition;
      BannerAdSize = module.BannerAdSize;
      return true;
    } catch (e) {
      console.warn('[AdService] AdMob plugin import notice:', e);
      return false;
    }
  }
  return false;
};

// Live Google AdMob Unit IDs
export const LIVE_ADMOB_IDS = {
  BANNER: 'ca-app-pub-1617670299503248/1693509510',
  INTERSTITIAL: 'ca-app-pub-1617670299503248/6838024987',
  REWARDED: 'ca-app-pub-3940256099942544/5224354917',
};

// Official Google AdMob Test Unit IDs (Used as auto-fallback during Google's 24-hr account review)
export const TEST_ADMOB_IDS = {
  BANNER: 'ca-app-pub-3940256099942544/6300978111',
  INTERSTITIAL: 'ca-app-pub-3940256099942544/1033173712',
  REWARDED: 'ca-app-pub-3940256099942544/5224354917',
};

export const ADMOB_IDS = LIVE_ADMOB_IDS;

/**
 * Checks if the user should see any advertisements.
 * Owner and ad-free tiers return false.
 * Free and Platinum tiers return true.
 */
export function shouldShowAds(user) {
  if (!user) return true; // Default guest is free
  if (isOwnerUser(user)) return false;
  return !isAdFree(user);
}

/**
 * Checks if banner ads should be rendered for the user.
 */
export function shouldShowBanner(user) {
  if (!shouldShowAds(user)) return false;
  const config = getTierConfig(user);
  return Boolean(config.adPolicy?.showBanner);
}

/**
 * Checks if interstitial ads should be shown between games.
 */
export function shouldShowInterstitial(user) {
  if (!shouldShowAds(user)) return false;
  const config = getTierConfig(user);
  return Boolean(config.adPolicy?.showInterstitial);
}

/**
 * Native AdMob & Web Ad Controller
 */
class AdController {
  constructor() {
    this.initialized = false;
    this.isNative = false;
    this.bannerShowing = false;
    this.interstitialPrepared = false;
    this.usingTestFallback = false;
  }

  async initialize() {
    if (this.initialized) return;
    try {
      const hasPlugin = await loadAdMobPlugin();
      if (hasPlugin && AdMob) {
        this.isNative = true;
        await AdMob.initialize({
          testingDevices: [],
          initializeForTesting: true,
        });
        console.log('[AdService] AdMob initialized successfully on mobile platform');

        // Listen for banner load failures (e.g. 403 unapproved account)
        try {
          AdMob.addListener('bannerAdFailedToLoad', async (info) => {
            console.warn('[AdService] Live banner failed to load (Google 403 or verification pending):', info);
            if (!this.usingTestFallback) {
              this.usingTestFallback = true;
              console.log('[AdService] Falling back to Google Test Banner so ads display during review...');
              await this.hideBanner();
              await AdMob.showBanner({
                adId: TEST_ADMOB_IDS.BANNER,
                adSize: BannerAdSize?.BANNER || 'BANNER',
                position: BannerAdPosition?.BOTTOM_CENTER || 'BOTTOM_CENTER',
                margin: 0,
                isTesting: true,
              });
              this.bannerShowing = true;
            }
          });
        } catch {}
      } else {
        console.log('[AdService] Non-mobile or desktop platform detected; native AdMob inactive');
      }
      this.initialized = true;
    } catch (err) {
      console.warn('[AdService] Initialization notice:', err.message);
    }
  }

  async showBanner(user) {
    if (!shouldShowBanner(user)) {
      await this.hideBanner();
      return;
    }

    if (this.isNative && AdMob) {
      try {
        if (!this.initialized) await this.initialize();
        if (this.bannerShowing) return;

        const adUnit = this.usingTestFallback ? TEST_ADMOB_IDS.BANNER : LIVE_ADMOB_IDS.BANNER;
        const isTest = this.usingTestFallback;

        await AdMob.showBanner({
          adId: adUnit,
          adSize: BannerAdSize?.BANNER || 'BANNER',
          position: BannerAdPosition?.BOTTOM_CENTER || 'BOTTOM_CENTER',
          margin: 0,
          isTesting: isTest,
        });
        this.bannerShowing = true;
        console.log('[AdService] Native AdMob banner requested:', adUnit);
      } catch (err) {
        console.warn('[AdService] Banner display attempt error:', err.message);
        // Instant test fallback if live was rejected
        if (!this.usingTestFallback) {
          this.usingTestFallback = true;
          try {
            await AdMob.showBanner({
              adId: TEST_ADMOB_IDS.BANNER,
              adSize: BannerAdSize?.BANNER || 'BANNER',
              position: BannerAdPosition?.BOTTOM_CENTER || 'BOTTOM_CENTER',
              margin: 0,
              isTesting: true,
            });
            this.bannerShowing = true;
            console.log('[AdService] Test fallback banner displayed successfully');
          } catch (e) {
            console.warn('[AdService] Test banner fallback error:', e.message);
          }
        }
      }
    } else {
      console.log('[AdService] Web/Desktop banner slot active for ad-supported tier');
    }
  }

  async hideBanner() {
    if (this.isNative && AdMob && this.bannerShowing) {
      try {
        await AdMob.hideBanner();
        await AdMob.removeBanner();
        this.bannerShowing = false;
        console.log('[AdService] Native AdMob banner hidden and removed');
      } catch (err) {
        console.warn('[AdService] Failed to hide banner:', err.message);
      }
    }
  }

  async prepareInterstitial() {
    if (!this.isNative || !AdMob) return;
    try {
      if (!this.initialized) await this.initialize();
      
      // Attempt live first
      try {
        await AdMob.prepareInterstitial({
          adId: LIVE_ADMOB_IDS.INTERSTITIAL,
        });
        this.interstitialPrepared = true;
        console.log('[AdService] Live Interstitial prepared successfully');
      } catch (liveErr) {
        console.warn('[AdService] Live Interstitial rejected (Google 403 review pending). Falling back to Google Test Interstitial:', liveErr.message);
        // Graceful fallback to Google Test Interstitial
        await AdMob.prepareInterstitial({
          adId: TEST_ADMOB_IDS.INTERSTITIAL,
          isTesting: true,
        });
        this.interstitialPrepared = true;
        console.log('[AdService] Test Interstitial prepared successfully');
      }
    } catch (err) {
      console.warn('[AdService] Interstitial prepare notice:', err.message);
    }
  }

  async showInterstitial(user) {
    if (!shouldShowInterstitial(user)) return false;

    if (this.isNative && AdMob) {
      try {
        if (!this.initialized) await this.initialize();
        if (!this.interstitialPrepared) {
          await this.prepareInterstitial();
        }
        await AdMob.showInterstitial();
        this.interstitialPrepared = false;
        setTimeout(() => this.prepareInterstitial(), 3000);
        return true;
      } catch (err) {
        console.warn('[AdService] Interstitial show notice:', err.message);
        return false;
      }
    } else {
      console.log('[AdService] Desktop/Web interstitial placeholder passed');
      return true;
    }
  }

  async showRewarded(user, onRewarded) {
    if (this.isNative && AdMob) {
      try {
        if (!this.initialized) await this.initialize();
        await AdMob.prepareRewardVideoAd({
          adId: ADMOB_IDS.REWARDED,
          isTesting: true,
        });
        await AdMob.showRewardVideoAd();
        if (typeof onRewarded === 'function') onRewarded();
        return true;
      } catch (err) {
        console.warn('[AdService] Failed to show rewarded ad:', err.message);
        return false;
      }
    } else {
      if (typeof onRewarded === 'function') onRewarded();
      return true;
    }
  }
}

export const adController = new AdController();

export default {
  shouldShowAds,
  shouldShowBanner,
  shouldShowInterstitial,
  adController,
  ADMOB_IDS,
};
