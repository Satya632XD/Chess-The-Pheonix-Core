// src/lib/analysisClient.js
// Universal Client Interface for Stockfish 18 Analysis & Review
// Seamlessly delegates to Stockfish WebWorker on Mobile/Offline, or Node backend on Desktop

import { Capacitor } from '@capacitor/core';
import {
  clientEvaluatePosition,
  clientSearchBestMove,
  clientReviewGame,
} from './clientEngineEvaluator.js';
import { stockfishWorkerBridge } from './stockfishWorkerBridge.js';
import { identifyOpening } from './openingsData.js';
import { Chess } from 'chess.js';

const API_BASE = '/analysis';
const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();

export async function evaluatePosition(fen, depth = 14, mpv = 3, movetime = null) {
  // 1. Try Desktop Node backend if not on mobile
  if (!isNative) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), (movetime || 1000) + 1500);

      const res = await fetch(`${API_BASE}/evaluate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fen, depth, mpv, movetime }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        return await res.json();
      }
    } catch {}
  }

  // 2. Mobile / Offline: Stockfish WebWorker (True Stockfish UCI Engine)
  try {
    const workerRes = await stockfishWorkerBridge.evaluatePosition(fen, depth || 12, mpv || 3, movetime || 1200);
    if (workerRes) return workerRes;
  } catch (workerErr) {
    console.warn('[AnalysisClient] Stockfish WebWorker evaluatePosition error, using fallback:', workerErr);
  }

  // 3. Robust Tactical Client Fallback
  return clientEvaluatePosition(fen, 3, mpv || 3);
}

export async function getBestMove(fen, depth = 14, movetime = 1000) {
  // 1. Try Desktop Node backend if not on mobile
  if (!isNative) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), (movetime || 1000) + 1500);

      const res = await fetch(`${API_BASE}/bestmove`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fen, depth, movetime }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        return await res.json();
      }
    } catch {}
  }

  // 2. Mobile / Offline: Stockfish WebWorker
  try {
    const workerRes = await stockfishWorkerBridge.getBestMove(fen, depth || 12, 20, movetime || 1000);
    if (workerRes && workerRes.move) {
      return {
        bestMove: workerRes.move,
        bestSan: workerRes.san,
        evalScore: workerRes.eval / 100,
        evalLabel: workerRes.eval > 0 ? `+${(workerRes.eval / 100).toFixed(2)}` : `${(workerRes.eval / 100).toFixed(2)}`,
        depth: workerRes.depth,
        nodes: workerRes.nodes,
      };
    }
  } catch (workerErr) {
    console.warn('[AnalysisClient] Stockfish WebWorker getBestMove error, using fallback:', workerErr);
  }

  // 3. Fallback Tactical Alpha-Beta
  const res = clientSearchBestMove(fen, 3, 500);
  return {
    bestMove: res.bestmove,
    bestSan: res.san,
    evalScore: res.eval / 100,
    evalLabel: (res.eval / 100).toFixed(2),
    depth: res.depth,
  };
}

export async function reviewGame(pgnOrMoves, depth = 12, onProgress = null) {
  // 1. Try Desktop Node backend if not on mobile
  if (!isNative) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const res = await fetch(`${API_BASE}/game-review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pgn: typeof pgnOrMoves === 'string' ? pgnOrMoves : undefined,
          moves: Array.isArray(pgnOrMoves) ? pgnOrMoves : undefined,
          depth,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        return await res.json();
      }
    } catch {}
  }

  // 2. Mobile / Offline: Stockfish WebWorker Review
  try {
    const workerReview = await stockfishWorkerBridge.reviewGame(pgnOrMoves, Math.min(depth || 10, 12), onProgress);
    if (workerReview && workerReview.moves?.length > 0) {
      return workerReview;
    }
  } catch (workerErr) {
    console.warn('[AnalysisClient] Stockfish WebWorker reviewGame error, using fallback:', workerErr);
  }

  // 3. Fallback Client Review
  return clientReviewGame(pgnOrMoves, 2, onProgress);
}

export async function importPgn(pgn) {
  if (!isNative) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);

      const res = await fetch(`${API_BASE}/import-pgn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pgn }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        return await res.json();
      }
    } catch {}
  }

  // Universal Offline PGN parsing
  try {
    const chess = new Chess();
    chess.loadPgn(pgn);
    const history = chess.history({ verbose: true });
    chess.reset();
    const fenHistory = [chess.fen()];
    for (const move of history) {
      chess.move(move);
      fenHistory.push(chess.fen());
    }
    const opening = identifyOpening(history.map((m) => m.san), chess.fen());
    return {
      success: true,
      headers: chess.header(),
      history: history.map((m) => m.san),
      verboseHistory: history,
      fenHistory,
      finalFen: chess.fen(),
      opening,
    };
  } catch (err) {
    throw new Error(err?.message || 'Invalid PGN format');
  }
}

export async function getOpening(moves = [], fen = '') {
  if (!isNative) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1000);

      const res = await fetch(`${API_BASE}/opening`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moves, fen }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        return await res.json();
      }
    } catch {}
  }

  return identifyOpening(moves, fen);
}

export async function analyzeCustomPosition(fen) {
  if (!isNative) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);

      const res = await fetch(`${API_BASE}/custom-position`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fen }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        return await res.json();
      }
    } catch {}
  }

  const testChess = new Chess();
  testChess.load(fen);
  const evalResult = await evaluatePosition(fen, 10, 3);
  const opening = identifyOpening([], fen);
  return {
    valid: true,
    fen,
    turn: testChess.turn(),
    inCheck: testChess.inCheck(),
    isGameOver: testChess.isGameOver(),
    evaluation: evalResult,
    opening,
  };
}

export async function getAnalysisEngineStatus() {
  if (!isNative) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1000);
      const res = await fetch(`${API_BASE}/status`, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) return await res.json();
    } catch {}
  }

  return {
    alive: true,
    ready: true,
    engineName: 'Stockfish 18 (Local WebWorker Engine)',
    cachedPositions: 0,
    queueLength: 0,
  };
}
