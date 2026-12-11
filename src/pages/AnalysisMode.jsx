// src/pages/AnalysisMode.jsx
// Complete Stockfish-Powered Professional Analysis Mode for Phoenix Chess

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Chess } from 'chess.js';

import ChessBoard from '../components/chess/ChessBoard';
import LiveEvalBar from '../components/analysis/LiveEvalBar';
import EnginePanel from '../components/analysis/EnginePanel';
import MoveReviewPanel from '../components/analysis/MoveReviewPanel';
import OpeningExplorer from '../components/analysis/OpeningExplorer';
import { useSubscription } from '../context/SubscriptionContext';
import PositionEditor from '../components/analysis/PositionEditor';
import PgnImportModal from '../components/analysis/PgnImportModal';

import {
  evaluatePosition,
  reviewGame,
  getOpening,
  getAnalysisEngineStatus,
} from '../lib/analysisClient';

import {
  playMoveSound,
  playCaptureSound,
  playCheckSound,
} from '../lib/chessSounds';

export default function AnalysisMode({ onBack, initialPgn = null, initialFen = null }) {
  // Game & Navigation State
  const [game, setGame] = useState(() => {
    const g = new Chess();
    if (initialFen) {
      try { g.load(initialFen); } catch {}
    } else if (initialPgn) {
      try { g.loadPgn(initialPgn); } catch {}
    }
    return g;
  });

  const [history, setHistory] = useState([]);
  const [fenHistory, setFenHistory] = useState([new Chess().fen()]);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [orientation, setOrientation] = useState('w');

  // Board Interactions
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [legalMoves, setLegalMoves] = useState([]);
  const [lastMove, setLastMove] = useState(null);
  const [checkSquare, setCheckSquare] = useState(null);

  // Active Tab
  const [activeTab, setActiveTab] = useState('engine'); // 'engine' | 'review' | 'opening' | 'editor'

  // Engine Evaluation State
  const [analysis, setAnalysis] = useState(null);
  const [isThinking, setIsThinking] = useState(false);
  const [engineStatus, setEngineStatus] = useState(null);

  // Game Review State
  const [reviewData, setReviewData] = useState(null);
  const [isReviewing, setIsReviewing] = useState(false);
  const [reviewProgress, setReviewProgress] = useState(0);

  // Opening State
  const [currentOpening, setCurrentOpening] = useState(null);

  // UI Modals
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isPlayingAuto, setIsPlayingAuto] = useState(false);
  const [copiedNotification, setCopiedNotification] = useState(null);

  // Refs
  const gameRef = useRef(game);
  const evaluateAbortRef = useRef(0);
  const autoPlayTimerRef = useRef(null);

  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  // Check engine health on mount
  useEffect(() => {
    getAnalysisEngineStatus().then(status => {
      setEngineStatus(status);
    }).catch(() => {});
  }, []);

  // Sync Check Square
  const updateCheckSquare = useCallback((g) => {
    if (!g.inCheck()) {
      setCheckSquare(null);
      return;
    }
    const board = g.board();
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const p = board[r][f];
        if (p && p.type === 'k' && p.color === g.turn()) {
          setCheckSquare(String.fromCharCode(97 + f) + (8 - r));
          return;
        }
      }
    }
  }, []);

  // Evaluate current FEN with Stockfish
  const runEvaluation = useCallback(async (targetFen, targetHistory = []) => {
    const searchId = ++evaluateAbortRef.current;
    setIsThinking(true);

    try {
      // Query opening asynchronously
      getOpening(targetHistory, targetFen).then(op => {
        if (searchId === evaluateAbortRef.current) setCurrentOpening(op);
      }).catch(() => {});

      // Query Stockfish evaluation
      const result = await evaluatePosition(targetFen, 14, 3, 500);
      if (searchId === evaluateAbortRef.current) {
        setAnalysis(result);
        setIsThinking(false);
      }
    } catch (err) {
      if (searchId === evaluateAbortRef.current) {
        console.warn('[Analysis] Evaluation error:', err.message);
        setIsThinking(false);
      }
    }
  }, []);

  // Jump to specific step in the history
  const jumpToStep = useCallback((stepIndex) => {
    if (stepIndex < 0 || stepIndex >= fenHistory.length) return;
    const targetFen = fenHistory[stepIndex];
    const targetGame = new Chess(targetFen);
    
    setGame(targetGame);
    setCurrentStepIndex(stepIndex);
    setSelectedSquare(null);
    setLegalMoves([]);
    updateCheckSquare(targetGame);

    const stepMove = stepIndex > 0 ? history[stepIndex - 1] : null;
    if (stepMove) {
      setLastMove({ from: stepMove.from, to: stepMove.to });
    } else {
      setLastMove(null);
    }

    const currentMoves = history.slice(0, stepIndex);
    runEvaluation(targetFen, currentMoves.map(m => m.san));
  }, [fenHistory, history, updateCheckSquare, runEvaluation]);

  // Subscription & Daily Analysis Quotas
  const {
    canAnalyze,
    consumeAnalysis,
    remainingAnalyses,
    openSubscriptionModal,
    tierConfig,
  } = useSubscription();

  // Initialize from props or fresh board
  useEffect(() => {
    if (initialPgn) {
      try {
        const testGame = new Chess();
        testGame.loadPgn(initialPgn);
        const hist = testGame.history({ verbose: true });
        testGame.reset();
        const fens = [testGame.fen()];
        for (const m of hist) {
          testGame.move(m);
          fens.push(testGame.fen());
        }
        setHistory(hist);
        setFenHistory(fens);
        jumpToStep(fens.length - 1);
        return;
      } catch {}
    }
    jumpToStep(0);
  }, []);

  // Start One-Click Game Review
  const handleStartReview = async () => {
    if (!history.length) {
      alert('Play or import a game with at least 1 move to review.');
      return;
    }

    if (!canAnalyze()) {
      openSubscriptionModal('Upgrade for more analyses');
      return;
    }

    consumeAnalysis();
    setIsReviewing(true);
    setReviewProgress(0);
    setActiveTab('review');
    try {
      const review = await reviewGame(history.map(m => m.san), 8, (pct) => {
        setReviewProgress(pct);
      });
      setReviewData(review);
    } catch (err) {
      alert(`Game review failed: ${err.message}`);
    } finally {
      setIsReviewing(false);
    }
  };


  // Handle Square Click to Play Moves in Analysis
  const handleSquareClick = useCallback((square) => {
    const curr = gameRef.current;
    
    if (selectedSquare && legalMoves.includes(square)) {
      const isPawnPromotion = curr.get(selectedSquare)?.type === 'p' && (square[1] === '8' || square[1] === '1');
      const promotion = isPawnPromotion ? 'q' : undefined;

      const nextGame = new Chess(curr.fen());
      const moveResult = nextGame.move({ from: selectedSquare, to: square, promotion });

      if (moveResult) {
        if (moveResult.captured) playCaptureSound();
        else if (nextGame.inCheck()) playCheckSound();
        else playMoveSound();

        // Truncate future branches if making a move in middle of history
        const newHistory = [...history.slice(0, currentStepIndex), moveResult];
        const newFenHistory = [...fenHistory.slice(0, currentStepIndex + 1), nextGame.fen()];
        const nextStep = newFenHistory.length - 1;

        setGame(nextGame);
        setHistory(newHistory);
        setFenHistory(newFenHistory);
        setCurrentStepIndex(nextStep);
        setLastMove({ from: moveResult.from, to: moveResult.to });
        setSelectedSquare(null);
        setLegalMoves([]);
        updateCheckSquare(nextGame);

        // Clear previous game review if branch changed
        setReviewData(null);
        runEvaluation(nextGame.fen(), newHistory.map(m => m.san));
      }
    } else {
      const p = curr.get(square);
      if (p && p.color === curr.turn()) {
        setSelectedSquare(square);
        setLegalMoves(curr.moves({ square, verbose: true }).map(m => m.to));
      } else {
        setSelectedSquare(null);
        setLegalMoves([]);
      }
    }
  }, [selectedSquare, legalMoves, history, fenHistory, currentStepIndex, updateCheckSquare, runEvaluation]);

  // Apply MultiPV Line Move
  const handleApplyLineMove = (uciMove) => {
    if (!uciMove) return;
    const curr = gameRef.current;
    const from = uciMove.slice(0, 2);
    const to = uciMove.slice(2, 4);
    const promotion = uciMove.length > 4 ? uciMove.slice(4) : undefined;

    const nextGame = new Chess(curr.fen());
    const moveResult = nextGame.move({ from, to, promotion });
    if (moveResult) {
      const newHistory = [...history.slice(0, currentStepIndex), moveResult];
      const newFenHistory = [...fenHistory.slice(0, currentStepIndex + 1), nextGame.fen()];
      const nextStep = newFenHistory.length - 1;

      setGame(nextGame);
      setHistory(newHistory);
      setFenHistory(newFenHistory);
      setCurrentStepIndex(nextStep);
      setLastMove({ from: moveResult.from, to: moveResult.to });
      updateCheckSquare(nextGame);
      runEvaluation(nextGame.fen(), newHistory.map(m => m.san));
    }
  };

  // Handle PGN Import
  const handleImportPgn = (rawPgn, importedHistory) => {
    const fresh = new Chess();
    const fens = [fresh.fen()];
    for (const m of importedHistory) {
      fresh.move(m);
      fens.push(fresh.fen());
    }
    setHistory(importedHistory);
    setFenHistory(fens);
    jumpToStep(fens.length - 1);
    
    // Auto-launch Game Review
    setTimeout(() => {
      handleStartReview();
    }, 100);
  };

  // Handle Custom Position from Editor
  const handleCustomFenApply = (newFen) => {
    const customGame = new Chess();
    try {
      customGame.load(newFen);
      setGame(customGame);
      setHistory([]);
      setFenHistory([newFen]);
      setCurrentStepIndex(0);
      setSelectedSquare(null);
      setLegalMoves([]);
      setLastMove(null);
      setReviewData(null);
      updateCheckSquare(customGame);
      runEvaluation(newFen, []);
    } catch (e) {
      alert('Invalid FEN position');
    }
  };

  // Auto-play Toggle
  const toggleAutoPlay = () => {
    if (isPlayingAuto) {
      if (autoPlayTimerRef.current) clearInterval(autoPlayTimerRef.current);
      setIsPlayingAuto(false);
    } else {
      setIsPlayingAuto(true);
    }
  };

  useEffect(() => {
    if (isPlayingAuto) {
      autoPlayTimerRef.current = setInterval(() => {
        setCurrentStepIndex(curr => {
          if (curr < fenHistory.length - 1) {
            const next = curr + 1;
            jumpToStep(next);
            return next;
          } else {
            clearInterval(autoPlayTimerRef.current);
            setIsPlayingAuto(false);
            return curr;
          }
        });
      }, 1000);
    } else {
      if (autoPlayTimerRef.current) clearInterval(autoPlayTimerRef.current);
    }
    return () => {
      if (autoPlayTimerRef.current) clearInterval(autoPlayTimerRef.current);
    };
  }, [isPlayingAuto, fenHistory, jumpToStep]);

  // Copy FEN / PGN Utilities
  const handleCopyFen = () => {
    navigator.clipboard.writeText(game.fen());
    setCopiedNotification('FEN copied to clipboard!');
    setTimeout(() => setCopiedNotification(null), 2000);
  };

  const handleCopyPgn = () => {
    navigator.clipboard.writeText(game.pgn());
    setCopiedNotification('PGN copied to clipboard!');
    setTimeout(() => setCopiedNotification(null), 2000);
  };

  const boardProps = useMemo(() => ({
    game,
    selectedSquare,
    legalMoves,
    lastMove,
    checkSquare,
    boardOrientation: orientation,
  }), [game, selectedSquare, legalMoves, lastMove, checkSquare, orientation]);

  return (
    <div className="min-h-screen bg-background flex flex-col text-foreground">
      {/* Top Header */}
      <header className="border-b border-border bg-card/60 backdrop-blur px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="text-xs font-semibold py-1.5 px-3 rounded-lg bg-secondary hover:bg-secondary/80 transition"
          >
            ← Main Menu
          </button>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-bold text-foreground">Stockfish 18 Analysis Mode</h1>
            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-primary/10 text-primary font-bold">
              MultiPV 3
            </span>
            <button
              onClick={() => openSubscriptionModal()}
              className="flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg border border-primary/40 bg-primary/10 hover:bg-primary/20 text-primary transition cursor-pointer"
              title="Manage Subscription & Daily Analyses"
            >
              <span>{tierConfig.badge || '⭐'}</span>
              <span>Analyses: {remainingAnalyses}</span>
            </button>

          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-2">
          {copiedNotification && (
            <span className="text-xs text-green-500 font-bold animate-in fade-in">
              {copiedNotification}
            </span>
          )}
          <button
            onClick={() => setOrientation(o => (o === 'w' ? 'b' : 'w'))}
            className="text-xs py-1.5 px-2.5 rounded-lg bg-secondary hover:bg-secondary/80 transition"
            title="Flip Board"
          >
            🔄 Flip
          </button>
          <button
            onClick={handleCopyFen}
            className="text-xs py-1.5 px-2.5 rounded-lg bg-secondary hover:bg-secondary/80 transition"
            title="Copy FEN"
          >
            📋 FEN
          </button>
          <button
            onClick={handleCopyPgn}
            className="text-xs py-1.5 px-2.5 rounded-lg bg-secondary hover:bg-secondary/80 transition"
            title="Copy PGN"
          >
            📜 PGN
          </button>
          <button
            onClick={() => setIsImportModalOpen(true)}
            className="text-xs font-bold py-1.5 px-3 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition shadow-sm"
          >
            📥 Import PGN
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row items-center lg:items-start justify-center gap-6 p-4 max-w-7xl mx-auto w-full">
        {/* Left Side: Chessboard & Live Evaluation Bar */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-3">
            {/* Live Animated Evaluation Bar */}
            <LiveEvalBar
              evalScore={analysis?.evalScore || 0}
              evalLabel={analysis?.evalLabel || '0.0'}
              whiteCp={analysis?.whiteCp}
              mate={analysis?.mate}
              flipped={orientation === 'b'}
            />

            {/* Interactive Chess Board */}
            <div className="relative">
              <ChessBoard {...boardProps} onSquareClick={handleSquareClick} />
            </div>
          </div>

          {/* Move Navigation Controls */}
          <div className="flex items-center justify-center gap-2 w-full bg-card border border-border p-2 rounded-xl shadow-sm">
            <button
              onClick={() => jumpToStep(0)}
              disabled={currentStepIndex === 0}
              className="p-2 rounded-lg bg-secondary hover:bg-secondary/80 transition disabled:opacity-40 text-xs font-bold"
              title="First Move"
            >
              ⏮
            </button>
            <button
              onClick={() => jumpToStep(currentStepIndex - 1)}
              disabled={currentStepIndex === 0}
              className="p-2 rounded-lg bg-secondary hover:bg-secondary/80 transition disabled:opacity-40 text-xs font-bold"
              title="Previous Move"
            >
              ◀
            </button>
            <button
              onClick={toggleAutoPlay}
              className={`py-2 px-4 rounded-lg text-xs font-bold transition ${
                isPlayingAuto ? 'bg-red-500 text-white' : 'bg-primary text-primary-foreground'
              }`}
            >
              {isPlayingAuto ? '⏸ Pause' : '▶ AutoPlay'}
            </button>
            <button
              onClick={() => jumpToStep(currentStepIndex + 1)}
              disabled={currentStepIndex >= fenHistory.length - 1}
              className="p-2 rounded-lg bg-secondary hover:bg-secondary/80 transition disabled:opacity-40 text-xs font-bold"
              title="Next Move"
            >
              ▶
            </button>
            <button
              onClick={() => jumpToStep(fenHistory.length - 1)}
              disabled={currentStepIndex >= fenHistory.length - 1}
              className="p-2 rounded-lg bg-secondary hover:bg-secondary/80 transition disabled:opacity-40 text-xs font-bold"
              title="Last Move"
            >
              ⏭
            </button>
            <button
              onClick={() => handleCustomFenApply('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')}
              className="p-2 rounded-lg bg-secondary hover:bg-secondary/80 transition text-xs font-bold ml-2 text-muted-foreground"
              title="Reset Board"
            >
              🔄 Reset
            </button>
          </div>
        </div>

        {/* Right Side: Analysis Tabs & Panels */}
        <div className="flex-1 flex flex-col gap-3 w-full max-w-md">
          {/* Tab Selection */}
          <div className="flex items-center gap-1 bg-secondary/50 p-1 rounded-xl border border-border">
            {[
              { id: 'engine', label: 'Engine Lines', icon: '⚡' },
              { id: 'review', label: 'Game Review', icon: '🎯' },
              { id: 'opening', label: 'Openings', icon: '📖' },
              { id: 'editor', label: 'Editor', icon: '🛠️' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-bold transition ${
                  activeTab === tab.id
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Tab 1: Live Engine Lines & Variations */}
          {activeTab === 'engine' && (
            <div className="flex flex-col gap-3">
              <OpeningExplorer opening={currentOpening} />
              <EnginePanel
                analysis={analysis}
                isThinking={isThinking}
                onApplyLineMove={handleApplyLineMove}
              />
              {/* Move List */}
              <div className="bg-card border border-border rounded-xl p-3 shadow-sm flex flex-col gap-2">
                <span className="text-xs font-bold text-foreground">Move History</span>
                <div className="max-h-40 overflow-y-auto flex flex-wrap gap-1 text-xs">
                  {history.map((m, idx) => (
                    <button
                      key={idx}
                      onClick={() => jumpToStep(idx + 1)}
                      className={`font-mono px-2 py-0.5 rounded transition ${
                        currentStepIndex === idx + 1
                          ? 'bg-primary text-primary-foreground font-bold'
                          : 'bg-secondary/50 hover:bg-secondary text-foreground'
                      }`}
                    >
                      {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ''}
                      {m.san}
                    </button>
                  ))}
                  {history.length === 0 && (
                    <span className="text-xs text-muted-foreground italic">No moves made yet.</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: One-Click Game Review */}
          {activeTab === 'review' && (
            <MoveReviewPanel
              reviewData={reviewData}
              currentMoveIndex={currentStepIndex - 1}
              onSelectMove={(idx) => jumpToStep(idx + 1)}
              isReviewing={isReviewing}
              onStartReview={handleStartReview}
            />
          )}

          {/* Tab 3: Opening Theory Explorer */}
          {activeTab === 'opening' && (
            <div className="flex flex-col gap-3">
              <OpeningExplorer opening={currentOpening} />
              <div className="bg-card border border-border rounded-xl p-3 text-xs text-muted-foreground leading-relaxed">
                <h5 className="font-bold text-foreground mb-1">About Opening Explorer</h5>
                <p>
                  As you play or browse moves on the board, the Opening Explorer identifies ECO codes, standard theory lines, and master-level winning percentages.
                </p>
              </div>
            </div>
          )}

          {/* Tab 4: Position Editor */}
          {activeTab === 'editor' && (
            <PositionEditor
              fen={game.fen()}
              onFenChange={handleCustomFenApply}
              onAnalyze={(f) => {
                handleCustomFenApply(f);
                setActiveTab('engine');
              }}
            />
          )}
        </div>
      </div>

      {/* PGN Import Modal */}
      <PgnImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImportPgn={handleImportPgn}
      />
    </div>
  );
}
