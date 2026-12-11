import React, { useState } from 'react';

import { useAuth } from './context/AuthContext';
import { useSubscription } from './context/SubscriptionContext';

import AuthPage from './pages/AuthPage';
import MainMenu from './pages/MainMenu';
import NormalChess from './pages/NormalChess';
import OfflineLocalChess from './pages/OfflineLocalChess';
import PhoenixCore from './pages/PhoenixCore';
import OnlineChess from './pages/OnlineChess';
import AnalysisMode from './pages/AnalysisMode';
import ProfilePage from './pages/ProfilePage';
import LeaderboardPage from './pages/LeaderboardPage';
import SubscriptionModal from './components/subscription/SubscriptionModal';
import OwnerGiftPanel from './components/subscription/OwnerGiftPanel';
import adService from './lib/adService';

export default function App() {
  const { user, loading } = useAuth();
  const {
    showSubscriptionModal,
    closeSubscriptionModal,
    highlightTier,
    showOwnerGiftPanel,
    closeOwnerGiftPanel,
    shouldShowAds,
  } = useSubscription();

  const [screen, setScreen] = useState('auth');
  const [timerMode, setTimerMode] = useState(null);
  const [analysisPgn, setAnalysisPgn] = useState(null);

  // Initialize AdMob on app launch
  React.useEffect(() => {
    adService.adController.initialize().then(() => {
      adService.adController.prepareInterstitial();
    });
  }, []);

  // Show banner on ad-supported screens for ad-supported tiers
  React.useEffect(() => {
    if (!loading && screen !== 'auth' && shouldShowAds) {
      adService.adController.showBanner({ role: user?.role, tier: user?.tier });
    } else {
      adService.adController.hideBanner();
    }
  }, [screen, shouldShowAds, user, loading]);

  // LOADING SCREEN
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-4xl animate-pulse">
          ♟
        </div>
      </div>
    );
  }

  // NAVIGATION HELPERS
  const goMenu = () => {
    if (shouldShowAds) {
      adService.adController.showInterstitial({ role: user?.role, tier: user?.tier });
    }
    setScreen('menu');
  };

  const renderScreen = () => {
    // AUTH PAGE
    if (screen === 'auth') {
      return (
        <AuthPage
          onSuccess={() => setScreen('menu')}
        />
      );
    }

    // PROFILE PAGE
    if (screen === 'profile') {
      return (
        <ProfilePage
          onBack={goMenu}
        />
      );
    }

    // LEADERBOARD PAGE
    if (screen === 'leaderboard') {
      return (
        <LeaderboardPage
          onBack={goMenu}
        />
      );
    }

    // NORMAL CHESS PAGE (VS BOT - POWERED BY SATYA'S CHESS ENGINE)
    if (screen === 'normal') {
      return (
        <NormalChess
          timerMode={timerMode}
          onBack={goMenu}
        />
      );
    }

    // OFFLINE PASS & PLAY (100% OFFLINE LOCAL 2-PLAYER)
    if (screen === 'offline') {
      return (
        <OfflineLocalChess
          timerMode={timerMode}
          onBack={goMenu}
          onAnalyze={(pgn) => {
            setAnalysisPgn(pgn);
            setScreen('analysis');
          }}
        />
      );
    }

    // PHOENIX CORE PAGE
    if (screen === 'phoenix') {
      return (
        <PhoenixCore
          timerMode={timerMode}
          onBack={goMenu}
        />
      );
    }

    // ONLINE CHESS PAGE
    if (screen === 'online') {
      return (
        <OnlineChess
          timerMode={timerMode}
          onBack={goMenu}
          onPlayBot={() => setScreen('normal')}
        />
      );
    }

    // ANALYSIS MODE (STOCKFISH 18)
    if (screen === 'analysis') {
      return (
        <AnalysisMode
          onBack={goMenu}
          initialPgn={analysisPgn}
        />
      );
    }

    // MAIN MENU (DEFAULT)
    return (
      <MainMenu
        onPlayNormal={(timer) => {
          setTimerMode(timer);
          setScreen('normal');
        }}
        onPlayOffline={(timer) => {
          setTimerMode(timer);
          setScreen('offline');
        }}
        onPlayPhoenix={(timer) => {
          setTimerMode(timer);
          setScreen('phoenix');
        }}
        onPlayOnline={(timer) => {
          setTimerMode(timer);
          setScreen('online');
        }}
        onAnalysis={(pgn = null) => {
          setAnalysisPgn(pgn);
          setScreen('analysis');
        }}
        onProfile={() => {
          setScreen('profile');
        }}
        onLeaderboard={() => {
          setScreen('leaderboard');
        }}
      />
    );
  };

  return (
    <>
      {renderScreen()}
      <SubscriptionModal
        isOpen={showSubscriptionModal}
        onClose={closeSubscriptionModal}
        initialHighlight={highlightTier}
      />
      <OwnerGiftPanel
        isOpen={showOwnerGiftPanel}
        onClose={closeOwnerGiftPanel}
      />
    </>
  );
}

