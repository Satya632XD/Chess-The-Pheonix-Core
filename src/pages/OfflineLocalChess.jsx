// src/pages/OfflineLocalChess.jsx
// Complete Offline Local Chess (Pass & Play 2-Player on 1 Device)
// 100% Offline, Zero Server Dependency, LocalStorage Persistence & PGN Management

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Chess } from 'chess.js';
import ChessBoard from '../components/chess/ChessBoard';
import MoveHistory from '../components/chess/MoveHistory';
import GameTimer from '../components/chess/GameTimer';
import GameOverModal from '../components/chess/GameOverModal';
import {
  playMoveSound,
  playCaptureSound,
  playCheckSound,
  playCheckmateSound,
  playGameStartSound,
} from '../lib/chessSounds';
import {
  saveLocalGame,
  getLocalGames,
  deleteLocalGame,
  copyPgnToClipboard,
  exportPgnText,
} from '../lib/offlineStorage';

export default function OfflineLocalChess({ timerMode = null, onBack, onAnalyze }) {
  const initialGame = useMemo(() => new Chess(), []);
  const [game, setGame] = useState(initialGame);
  const [boardOrientation, setBoardOrientation] = useState('white');
  const [autoFlip, setAutoFlip] = useState(false);
  const [history, setHistory] = useState([]);
  const [positionHistory, setPositionHistory] = useState([initialGame.fen()]);
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [legalMoves, setLegalMoves] = useState([]);
  const [lastMove, setLastMove] = useState(null);
  const [checkSquare, setCheckSquare] = useState(null);
  const [gameOver, setGameOver] = useState(null);
  const [promotionMove, setPromotionMove] = useState(null);

  // Timers
  const hasTimer = Boolean(timerMode && timerMode.seconds > 0);
  const [whiteTime, setWhiteTime] = useState(timerMode?.seconds || 600);
  const [blackTime, setBlackTime] = useState(timerMode?.seconds || 600);
  const [timerRunning, setTimerRunning] = useState(false);
  const timerRef = useRef(null);
  const lastTickRef = useRef(Date.now());

  // Saved Games Modal
  const [showSavedModal, setShowSavedModal] = useState(false);
  const [savedGamesList, setSavedGamesList] = useState([]);
  const [saveStatus, setSaveStatus] = useState('');

  // Sounds
  const playSfx = useMemo(() => ({
    move: playMoveSound,
    capture: playCaptureSound,
    check: playCheckSound,
    mate: playCheckmateSound,
    start: playGameStartSound,
  }), []);

  useEffect(() => {
    playSfx.start();
    setSavedGamesList(getLocalGames());
  }, [playSfx]);

  // Handle timer tick
  useEffect(() => {
    if (!hasTimer || !timerRunning || gameOver) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    lastTickRef.current = Date.now();
    timerRef.current = setInterval(() => {
      const now = Date.now();
      const elapsed = Math.floor((now - lastTickRef.current) / 1000);
      if (elapsed >= 1) {
        lastTickRef.current = now;
        const turn = game.turn();
        if (turn === 'w') {
          setWhiteTime((t) => {
            const next = Math.max(0, t - elapsed);
            if (next === 0 && !gameOver) {
              setGameOver({ result: 'Black wins', reason: 'White ran out of time' });
              setTimerRunning(false);
            }
            return next;
          });
        } else {
          setBlackTime((t) => {
            const next = Math.max(0, t - elapsed);
            if (next === 0 && !gameOver) {
              setGameOver({ result: 'White wins', reason: 'Black ran out of time' });
              setTimerRunning(false);
            }
            return next;
          });
        }
      }
    }, 250);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [hasTimer, timerRunning, gameOver, game]);

  // Apply move
  const makeMove = useCallback((moveObj) => {
    try {
      const newGame = new Chess(game.fen());
      const res = newGame.move(moveObj);
      if (!res) return false;

      // Sfx
      if (newGame.isCheckmate()) playSfx.mate();
      else if (newGame.inCheck()) playSfx.check();
      else if (res.captured) playSfx.capture();
      else playSfx.move();

      setGame(newGame);
      setHistory(newGame.history({ verbose: true }));
      setPositionHistory((prev) => [...prev, newGame.fen()]);
      setLastMove({ from: res.from, to: res.to });
      setSelectedSquare(null);
      setLegalMoves([]);

      // Start timer on first move
      if (hasTimer && !timerRunning) {
        setTimerRunning(true);
      }

      // Add timer increment
      if (hasTimer && timerMode?.increment) {
        if (res.color === 'w') setWhiteTime((t) => t + timerMode.increment);
        else setBlackTime((t) => t + timerMode.increment);
      }

      // Check check state
      if (newGame.inCheck()) {
        const board = newGame.board();
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (p && p.type === 'k' && p.color === newGame.turn()) {
              const file = String.fromCharCode(97 + c);
              const rank = 8 - r;
              setCheckSquare(`${file}${rank}`);
            }
          }
        }
      } else {
        setCheckSquare(null);
      }

      // Check game over
      if (newGame.isGameOver()) {
        setTimerRunning(false);
        let result = 'Draw';
        let reason = 'Game Drawn';
        if (newGame.isCheckmate()) {
          result = newGame.turn() === 'w' ? 'Black wins' : 'White wins';
          reason = 'Checkmate';
        } else if (newGame.isStalemate()) {
          reason = 'Stalemate';
        } else if (newGame.isThreefoldRepetition()) {
          reason = 'Threefold repetition';
        } else if (newGame.isInsufficientMaterial()) {
          reason = 'Insufficient material';
        }
        setGameOver({ result, reason });
      }

      // Auto-flip orientation
      if (autoFlip) {
        setBoardOrientation(newGame.turn() === 'w' ? 'white' : 'black');
      }

      return true;
    } catch {
      return false;
    }
  }, [game, autoFlip, hasTimer, timerRunning, timerMode, playSfx]);

  // Square click
  const handleSquareClick = (square) => {
    if (gameOver) return;

    if (selectedSquare) {
      if (selectedSquare === square) {
        setSelectedSquare(null);
        setLegalMoves([]);
        return;
      }

      // Check pawn promotion
      const piece = game.get(selectedSquare);
      const isPawn = piece && piece.type === 'p';
      const isPromoRank = (piece?.color === 'w' && square[1] === '8') || (piece?.color === 'b' && square[1] === '1');

      if (isPawn && isPromoRank) {
        const moves = game.moves({ square: selectedSquare, verbose: true });
        const canPromo = moves.some((m) => m.to === square);
        if (canPromo) {
          setPromotionMove({ from: selectedSquare, to: square });
          return;
        }
      }

      const moved = makeMove({ from: selectedSquare, to: square });
      if (moved) return;
    }

    const piece = game.get(square);
    if (piece && piece.color === game.turn()) {
      setSelectedSquare(square);
      const moves = game.moves({ square, verbose: true });
      setLegalMoves(moves.map((m) => m.to));
    } else {
      setSelectedSquare(null);
      setLegalMoves([]);
    }
  };

  // Undo move
  const handleUndo = () => {
    if (positionHistory.length <= 1) return;
    const newPosHistory = positionHistory.slice(0, -1);
    const prevFen = newPosHistory[newPosHistory.length - 1];
    const prevGame = new Chess(prevFen);

    setGame(prevGame);
    setPositionHistory(newPosHistory);
    setHistory(prevGame.history({ verbose: true }));
    setSelectedSquare(null);
    setLegalMoves([]);
    setLastMove(null);
    setGameOver(null);

    if (autoFlip) {
      setBoardOrientation(prevGame.turn() === 'w' ? 'white' : 'black');
    }
  };

  // Save current game
  const handleSaveGame = () => {
    const pgn = game.pgn();
    const saved = saveLocalGame({
      title: `Pass & Play (${history.length} moves)`,
      pgn,
      fen: game.fen(),
      result: gameOver ? gameOver.result : '*',
      mode: 'Offline Pass & Play',
    });

    if (saved) {
      setSaveStatus('Game saved locally!');
      setSavedGamesList(getLocalGames());
      setTimeout(() => setSaveStatus(''), 3000);
    }
  };

  // Export PGN
  const handleExportPgn = async () => {
    const pgn = game.pgn();
    const ok = await copyPgnToClipboard(pgn);
    if (ok) {
      setSaveStatus('PGN copied to clipboard!');
    } else {
      exportPgnText(pgn, `phoenix_game_${Date.now()}.pgn`);
      setSaveStatus('PGN file downloaded!');
    }
    setTimeout(() => setSaveStatus(''), 3000);
  };

  // Load a saved game
  const handleLoadGame = (saved) => {
    try {
      const g = new Chess();
      if (saved.pgn) {
        g.loadPgn(saved.pgn);
      } else if (saved.fen) {
        g.load(saved.fen);
      }
      setGame(g);
      setHistory(g.history({ verbose: true }));
      setPositionHistory([g.fen()]);
      setSelectedSquare(null);
      setLegalMoves([]);
      setLastMove(null);
      setGameOver(null);
      setShowSavedModal(false);
      setSaveStatus(`Loaded: ${saved.title}`);
      setTimeout(() => setSaveStatus(''), 3000);
    } catch {
      alert('Failed to load saved game.');
    }
  };

  const boardProps = {
    game,
    position: game.fen(),
    boardOrientation,
    selectedSquare,
    legalMoves,
    lastMove,
    checkSquare,
    flipped: boardOrientation === 'black',
  };

  return (
    <div className="min-h-screen bg-background flex flex-col font-inter">
      {/* HEADER */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-border bg-card/60 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors px-2.5 py-1.5 rounded-lg border border-border bg-card"
          >
            ← Menu
          </button>
          <div className="flex flex-col">
            <span className="font-black text-sm text-foreground flex items-center gap-1.5">
              <span>👥</span> Pass & Play
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                100% OFFLINE
              </span>
            </span>
            <span className="text-[11px] text-muted-foreground">
              Turn: <span className="font-semibold text-foreground">{game.turn() === 'w' ? 'White' : 'Black'}</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Auto-flip Toggle */}
          <button
            onClick={() => {
              const next = !autoFlip;
              setAutoFlip(next);
              if (next) setBoardOrientation(game.turn() === 'w' ? 'white' : 'black');
            }}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
              autoFlip
                ? 'bg-primary/20 border-primary text-primary'
                : 'bg-card border-border text-muted-foreground'
            }`}
          >
            🔄 {autoFlip ? 'Auto-Flip: ON' : 'Auto-Flip: OFF'}
          </button>

          {/* Flip Board Button */}
          <button
            onClick={() => setBoardOrientation((o) => (o === 'white' ? 'black' : 'white'))}
            className="px-2 py-1.5 rounded-lg border border-border text-xs bg-card text-muted-foreground hover:text-foreground"
            title="Flip Board"
          >
            ↕ Flip
          </button>

          {/* Saved Games Modal Trigger */}
          <button
            onClick={() => {
              setSavedGamesList(getLocalGames());
              setShowSavedModal(true);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-border text-xs bg-card font-medium text-foreground hover:bg-secondary"
          >
            📁 Saved ({savedGamesList.length})
          </button>
        </div>
      </header>

      {/* STATUS BANNER */}
      {saveStatus && (
        <div className="bg-primary/20 text-primary border-b border-primary/30 text-center py-1.5 text-xs font-semibold animate-pulse">
          {saveStatus}
        </div>
      )}

      {/* MAIN PLAY AREA */}
      <main className="flex-1 flex flex-col lg:flex-row items-center justify-center gap-6 p-4">
        {/* CHESSBOARD */}
        <div className="flex flex-col items-center gap-3">
          {/* Top Player Info */}
          <div className="flex items-center justify-between w-full max-w-[360px] px-1 text-xs">
            <span className="font-bold flex items-center gap-1.5">
              <span>{boardOrientation === 'white' ? '⬛ Black' : '⬜ White'}</span>
              {(boardOrientation === 'white' ? game.turn() === 'b' : game.turn() === 'w') && (
                <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
              )}
            </span>
            {hasTimer && (
              <span className="font-mono font-bold bg-secondary px-2 py-0.5 rounded text-foreground">
                {Math.floor((boardOrientation === 'white' ? blackTime : whiteTime) / 60)}:
                {((boardOrientation === 'white' ? blackTime : whiteTime) % 60).toString().padStart(2, '0')}
              </span>
            )}
          </div>

          {/* Chess Board */}
          <div className="relative">
            <ChessBoard {...boardProps} onSquareClick={handleSquareClick} />

            {/* Pawn Promotion Modal */}
            {promotionMove && (
              <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/60 backdrop-blur-sm">
                <div className="flex gap-4 p-5 bg-card rounded-2xl border border-border shadow-2xl">
                  {['q', 'r', 'b', 'n'].map((p) => (
                    <button
                      key={p}
                      onClick={() => {
                        makeMove({ ...promotionMove, promotion: p });
                        setPromotionMove(null);
                      }}
                      className="text-4xl hover:scale-125 transition-transform"
                    >
                      {p === 'q' ? '♛' : p === 'r' ? '♜' : p === 'b' ? '♝' : '♞'}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Player Info */}
          <div className="flex items-center justify-between w-full max-w-[360px] px-1 text-xs">
            <span className="font-bold flex items-center gap-1.5">
              <span>{boardOrientation === 'white' ? '⬜ White' : '⬛ Black'}</span>
              {(boardOrientation === 'white' ? game.turn() === 'w' : game.turn() === 'b') && (
                <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
              )}
            </span>
            {hasTimer && (
              <span className="font-mono font-bold bg-secondary px-2 py-0.5 rounded text-foreground">
                {Math.floor((boardOrientation === 'white' ? whiteTime : blackTime) / 60)}:
                {((boardOrientation === 'white' ? whiteTime : blackTime) % 60).toString().padStart(2, '0')}
              </span>
            )}
          </div>
        </div>

        {/* SIDE PANEL: CONTROLS & MOVE HISTORY */}
        <div className="flex flex-col gap-3 w-full max-w-xs">
          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleUndo}
              disabled={positionHistory.length <= 1}
              className="py-2.5 rounded-xl border border-border bg-card text-xs font-bold hover:bg-secondary disabled:opacity-40 transition-colors"
            >
              ↩ Undo Move
            </button>
            <button
              onClick={() => {
                if (confirm('Start a new offline game?')) {
                  const g = new Chess();
                  setGame(g);
                  setHistory([]);
                  setPositionHistory([g.fen()]);
                  setLastMove(null);
                  setCheckSquare(null);
                  setGameOver(null);
                  setWhiteTime(timerMode?.seconds || 600);
                  setBlackTime(timerMode?.seconds || 600);
                  setTimerRunning(false);
                }
              }}
              className="py-2.5 rounded-xl border border-border bg-card text-xs font-bold hover:bg-secondary transition-colors"
            >
              🔄 New Game
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleSaveGame}
              className="py-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs font-bold hover:bg-emerald-500/20 transition-colors"
            >
              💾 Save Game
            </button>
            <button
              onClick={handleExportPgn}
              className="py-2.5 rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-400 text-xs font-bold hover:bg-blue-500/20 transition-colors"
            >
              📋 Export PGN
            </button>
          </div>

          {/* Analyze with Stockfish */}
          {onAnalyze && history.length > 0 && (
            <button
              onClick={() => onAnalyze(game.pgn())}
              className="w-full py-3 rounded-xl border border-purple-500/40 bg-gradient-to-r from-purple-600/20 to-indigo-600/20 text-purple-300 text-xs font-black shadow-lg shadow-purple-900/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
            >
              📊 Review with Stockfish 18 →
            </button>
          )}

          {/* Move History */}
          <div className="h-64 rounded-2xl border border-border bg-card overflow-hidden">
            <MoveHistory history={history} moves={history} />
          </div>
        </div>
      </main>

      {/* SAVED GAMES MODAL */}
      {showSavedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-2xl p-5 w-full max-w-md shadow-2xl flex flex-col max-h-[80vh]">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h3 className="font-bold text-foreground text-base flex items-center gap-2">
                <span>📁</span> Local Saved Games
              </h3>
              <button
                onClick={() => setShowSavedModal(false)}
                className="text-muted-foreground hover:text-foreground text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-2">
              {savedGamesList.length === 0 ? (
                <p className="text-center text-xs text-muted-foreground py-8">
                  No saved games found locally. Click "Save Game" during or after a game.
                </p>
              ) : (
                savedGamesList.map((g) => (
                  <div
                    key={g.id}
                    className="p-3 rounded-xl border border-border bg-secondary/40 flex items-center justify-between gap-3 hover:bg-secondary/70 transition-colors"
                  >
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="font-bold text-xs text-foreground truncate">{g.title}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(g.createdAt).toLocaleDateString()} • {g.result}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleLoadGame(g)}
                        className="px-2 py-1 rounded bg-primary text-primary-foreground text-[11px] font-bold"
                      >
                        Load
                      </button>
                      {onAnalyze && (
                        <button
                          onClick={() => {
                            setShowSavedModal(false);
                            onAnalyze(g.pgn);
                          }}
                          className="px-2 py-1 rounded bg-purple-600/30 text-purple-300 border border-purple-500/40 text-[11px] font-bold"
                        >
                          Review
                        </button>
                      )}
                      <button
                        onClick={() => {
                          deleteLocalGame(g.id);
                          setSavedGamesList(getLocalGames());
                        }}
                        className="text-red-400 hover:text-red-300 text-xs px-1"
                        title="Delete"
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 border-t border-border flex justify-end">
              <button
                onClick={() => setShowSavedModal(false)}
                className="px-4 py-2 rounded-xl bg-secondary text-foreground text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {gameOver && (
        <GameOverModal
          winner={gameOver.result}
          reason={gameOver.reason}
          onRematch={() => {
            const g = new Chess();
            setGame(g);
            setHistory([]);
            setPositionHistory([g.fen()]);
            setLastMove(null);
            setCheckSquare(null);
            setGameOver(null);
            setWhiteTime(timerMode?.seconds || 600);
            setBlackTime(timerMode?.seconds || 600);
            setTimerRunning(false);
          }}
          onBack={onBack}
        />
      )}
    </div>
  );
}
