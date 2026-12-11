// src/lib/stockfishWorkerBridge.js
// Universal Stockfish Web Worker Bridge for Mobile (Android Capacitor) and Offline Web
// Optimized for Instant Engine Startup, Fast Game Review & Low Latency

import { Chess } from 'chess.js';
import { identifyOpening } from './openingsData.js';

class StockfishWorkerBridge {
  constructor() {
    this.worker = null;
    this.isReady = false;
    this.initPromise = null;
    this.currentTask = null;
    this.lines = [];
    this.blobUrl = null;
    this.evaluationCache = new Map();
  }

  async init() {
    if (this.isReady && this.worker) return true;
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise(async (resolve) => {
      try {
        let workerInstance = null;

        // Try standard worker creation
        try {
          const workerPath = '/stockfish.js';
          workerInstance = new Worker(workerPath);
        } catch (e1) {
          // Try Blob fallback if relative path worker fails in WebView
          try {
            if (!this.blobUrl) {
              const res = await fetch('/stockfish.js');
              const code = await res.text();
              const blob = new Blob([code], { type: 'application/javascript' });
              this.blobUrl = URL.createObjectURL(blob);
            }
            workerInstance = new Worker(this.blobUrl);
          } catch (e2) {
            console.error('[Stockfish Worker] Failed to spawn worker:', e2);
            this.initPromise = null;
            return resolve(false);
          }
        }

        this.worker = workerInstance;

        const onInitMessage = (event) => {
          const msg = typeof event.data === 'string' ? event.data : '';
          if (msg === 'uciok') {
            this.worker.postMessage('isready');
          } else if (msg === 'readyok') {
            this.worker.removeEventListener('message', onInitMessage);
            this.worker.addEventListener('message', this.handleMessage.bind(this));
            this.isReady = true;
            this.initPromise = null;
            console.log('[Stockfish Worker] Initialized and ready');
            resolve(true);
          }
        };

        this.worker.addEventListener('message', onInitMessage);
        this.worker.postMessage('uci');

        // 3-second timeout for initialization
        setTimeout(() => {
          if (!this.isReady) {
            console.warn('[Stockfish Worker] Init timed out, will retry or fallback');
            resolve(false);
          }
        }, 3000);
      } catch (err) {
        console.error('[Stockfish Worker] Init error:', err);
        this.initPromise = null;
        resolve(false);
      }
    });

    return this.initPromise;
  }

  handleMessage(event) {
    const line = typeof event.data === 'string' ? event.data.trim() : '';
    if (!line) return;

    if (this.currentTask && this.currentTask.onLine) {
      this.currentTask.onLine(line);
    }
  }

  sendCommand(cmd) {
    if (this.worker) {
      this.worker.postMessage(cmd);
    }
  }

  async ensureReady() {
    if (!this.isReady) {
      const ok = await this.init();
      if (!ok) throw new Error('Stockfish Web Worker unavailable');
    }
  }

  stop() {
    if (this.worker) {
      this.worker.postMessage('stop');
    }
  }

  terminate() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    if (this.blobUrl) {
      URL.revokeObjectURL(this.blobUrl);
      this.blobUrl = null;
    }
    this.isReady = false;
    this.initPromise = null;
    this.currentTask = null;
    this.evaluationCache.clear();
  }

  // =========================================================================
  // POSITION EVALUATION
  // =========================================================================

  async evaluatePosition(fen, depth = 10, mpv = 3, movetime = null, resetGame = false) {
    await this.ensureReady();

    const cacheKey = `${fen}_${depth}_${mpv}`;
    if (!resetGame && this.evaluationCache.has(cacheKey)) {
      return this.evaluationCache.get(cacheKey);
    }

    return new Promise((resolve) => {
      const g = new Chess(fen);
      const isWhiteTurn = g.turn() === 'w';
      const lines = [];
      let bestMoveUci = null;

      const timeoutMs = movetime ? movetime + 2000 : 5000;
      const timeoutId = setTimeout(() => {
        this.stop();
      }, timeoutMs);

      this.currentTask = {
        onLine: (line) => {
          // Parse UCI info line
          if (line.startsWith('info') && line.includes('score')) {
            const parsed = parseUciInfoLine(line, fen, isWhiteTurn);
            if (parsed) {
              lines[parsed.multipv - 1] = parsed;
            }
          } else if (line.startsWith('bestmove')) {
            clearTimeout(timeoutId);
            const parts = line.split(' ');
            bestMoveUci = parts[1] !== '(none)' ? parts[1] : null;

            const filteredLines = lines.filter(Boolean);
            filteredLines.sort((a, b) => a.rank - b.rank);

            const top = filteredLines[0] || {
              whiteCp: 0,
              evalScore: 0,
              evalLabel: '0.00',
              uci: bestMoveUci || '',
              san: '',
              mate: null,
            };

            let topSan = top.san;
            if (!topSan && bestMoveUci) {
              try {
                const testG = new Chess(fen);
                const m = testG.move({
                  from: bestMoveUci.slice(0, 2),
                  to: bestMoveUci.slice(2, 4),
                  promotion: bestMoveUci[4] || 'q',
                });
                if (m) topSan = m.san;
              } catch {}
            }

            const result = {
              fen,
              bestMove: bestMoveUci || top.uci,
              bestSan: topSan,
              evalScore: top.whiteCp / 100, // In PAWNS (+0.50)
              evalLabel: top.evalLabel,
              scoreCp: top.cp,
              whiteCp: top.whiteCp,
              mate: top.mate,
              depth,
              lines: filteredLines,
            };

            this.evaluationCache.set(cacheKey, result);
            this.currentTask = null;
            resolve(result);
          }
        },
      };

      if (resetGame) {
        this.worker.postMessage('ucinewgame');
      }
      this.worker.postMessage(`setoption name MultiPV value ${Math.max(1, mpv)}`);
      this.worker.postMessage(`position fen ${fen}`);
      if (movetime) {
        this.worker.postMessage(`go depth ${depth} movetime ${movetime}`);
      } else {
        this.worker.postMessage(`go depth ${depth}`);
      }
    });
  }

  // =========================================================================
  // BEST MOVE FOR VS BOT
  // =========================================================================

  async getBestMove(fen, depth = 10, skillLevel = 20, movetime = 1000) {
    await this.ensureReady();

    return new Promise((resolve) => {
      const g = new Chess(fen);
      const isWhiteTurn = g.turn() === 'w';
      let bestMoveUci = null;
      let ponderUci = null;
      let depthReached = depth;
      let nodesSearched = 0;
      let topScoreCp = 0;

      const timeoutId = setTimeout(() => {
        this.stop();
      }, movetime + 2500);

      this.currentTask = {
        onLine: (line) => {
          if (line.startsWith('info')) {
            const depthMatch = line.match(/\bdepth\s+(\d+)/);
            if (depthMatch) depthReached = parseInt(depthMatch[1], 10);

            const nodesMatch = line.match(/\bnodes\s+(\d+)/);
            if (nodesMatch) nodesSearched = parseInt(nodesMatch[1], 10);

            const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
            if (cpMatch) topScoreCp = parseInt(cpMatch[1], 10);
          } else if (line.startsWith('bestmove')) {
            clearTimeout(timeoutId);
            const parts = line.split(' ');
            bestMoveUci = parts[1] !== '(none)' ? parts[1] : null;
            ponderUci = parts[2] === 'ponder' && parts[3] ? parts[3] : null;

            let moveSan = bestMoveUci;
            if (bestMoveUci) {
              try {
                const testG = new Chess(fen);
                const res = testG.move({
                  from: bestMoveUci.slice(0, 2),
                  to: bestMoveUci.slice(2, 4),
                  promotion: bestMoveUci[4] || 'q',
                });
                if (res) moveSan = res.san;
              } catch {}
            }

            const whitePerspectiveCp = isWhiteTurn ? topScoreCp : -topScoreCp;

            this.currentTask = null;
            resolve({
              move: bestMoveUci,
              san: moveSan,
              ponder: ponderUci,
              eval: whitePerspectiveCp,
              scoreCp: topScoreCp,
              depth: depthReached,
              nodes: nodesSearched,
            });
          }
        },
      };

      this.worker.postMessage(`setoption name Skill Level value ${Math.max(0, Math.min(20, skillLevel))}`);
      this.worker.postMessage(`setoption name MultiPV value 1`);
      this.worker.postMessage(`position fen ${fen}`);
      this.worker.postMessage(`go depth ${depth} movetime ${movetime}`);
    });
  }

  // =========================================================================
  // GAME REVIEW - ULTRA FAST PIPELINE
  // =========================================================================

  async reviewGame(pgnOrMoves, depth = 8, onProgress = null) {
    const startTotal = Date.now();

    // 1. Worker Startup / Re-use Timing
    const startInit = Date.now();
    await this.ensureReady();
    const startupMs = Date.now() - startInit;

    const startReview = Date.now();

    const chess = new Chess();
    let historyVerbose = [];

    if (typeof pgnOrMoves === 'string') {
      try {
        chess.loadPgn(pgnOrMoves);
        historyVerbose = chess.history({ verbose: true });
      } catch {}
    } else if (Array.isArray(pgnOrMoves)) {
      for (const m of pgnOrMoves) {
        try {
          chess.move(m);
        } catch {}
      }
      historyVerbose = chess.history({ verbose: true });
    }

    chess.reset();
    const totalMoves = historyVerbose.length;

    // Collect all positions in game: pos 0, pos 1, ..., pos N (totalMoves + 1)
    const fens = [chess.fen()];
    for (const m of historyVerbose) {
      chess.move(m);
      fens.push(chess.fen());
    }
    chess.reset();

    // Initialize worker once for game review (single ucinewgame)
    this.worker.postMessage('ucinewgame');
    this.worker.postMessage('setoption name MultiPV value 1');

    const searchDepth = Math.max(6, Math.min(depth || 8, 10));

    // Single-pass position evaluation (eliminates redundant re-evaluations)
    const positionEvals = [];
    for (let p = 0; p < fens.length; p++) {
      const fen = fens[p];
      let evalData = this.evaluationCache.get(`${fen}_${searchDepth}_1`);
      if (!evalData) {
        evalData = await this.evaluatePosition(fen, searchDepth, 1, null, false);
      }
      positionEvals.push(evalData);

      if (onProgress) {
        onProgress(Math.round(((p + 1) / fens.length) * 100));
      }
    }

    const analyzedMoves = [];
    const summary = {
      opening: null,
      white: { accuracy: 100, brilliant: 0, greatmove: 0, best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, blunder: 0 },
      black: { accuracy: 100, brilliant: 0, greatmove: 0, best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, blunder: 0 },
      evalGraph: [],
    };

    let whiteAccSum = 0, whiteCount = 0;
    let blackAccSum = 0, blackCount = 0;
    const movesSoFar = [];

    // Instant classification using pre-computed position evaluations
    for (let i = 0; i < totalMoves; i++) {
      const move = historyVerbose[i];
      const fenBefore = fens[i];
      const fenAfter = fens[i + 1];
      const isWhiteTurn = i % 2 === 0;
      movesSoFar.push(move.san);

      const currentOpening = identifyOpening(movesSoFar, fenBefore);
      if (i === 0 || !summary.opening || summary.opening.eco === 'Custom') {
        summary.opening = currentOpening;
      }

      const evalBefore = positionEvals[i];
      const evalAfter = positionEvals[i + 1];
      const moveUci = `${move.from}${move.to}${move.promotion || ''}`;

      // Classify move with side-to-move win-drop algorithm
      const classificationResult = classifyMoveStandard({
        moveSan: move.san,
        moveUci,
        fenBefore,
        fenAfter,
        bestMoveUci: evalBefore.bestMove,
        evalBeforeWhite: evalBefore.whiteCp,
        evalAfterWhite: evalAfter.whiteCp,
        isWhiteTurn,
        moveIndex: i,
        openingName: currentOpening.name,
      });

      const moveAccuracy = Math.max(0, Math.min(100, Math.round(100 - classificationResult.winDrop * 2.5)));
      const key = classificationResult.classification.toLowerCase().replace(' ', '');

      if (isWhiteTurn) {
        whiteAccSum += moveAccuracy;
        whiteCount++;
        if (summary.white[key] !== undefined) summary.white[key]++;
      } else {
        blackAccSum += moveAccuracy;
        blackCount++;
        if (summary.black[key] !== undefined) summary.black[key]++;
      }

      analyzedMoves.push({
        index: i,
        moveNumber: Math.floor(i / 2) + 1,
        player: isWhiteTurn ? 'White' : 'Black',
        color: isWhiteTurn ? 'w' : 'b',
        san: move.san,
        uci: moveUci,
        fenBefore,
        fenAfter,
        bestMove: evalBefore.bestMove,
        bestSan: evalBefore.bestSan,
        evalBefore: evalBefore.whiteCp,
        evalAfter: evalAfter.whiteCp,
        evalScore: evalAfter.whiteCp,
        evalLabel: evalAfter.evalLabel,
        classification: classificationResult.classification,
        badge: classificationResult.badge,
        color: classificationResult.color,
        explanation: classificationResult.explanation,
        accuracy: moveAccuracy,
        winDrop: classificationResult.winDrop,
        cpLoss: classificationResult.cpLoss,
      });

      summary.evalGraph.push({
        moveIndex: i,
        moveNumber: Math.floor(i / 2) + 1,
        san: move.san,
        player: isWhiteTurn ? 'White' : 'Black',
        evalScore: evalAfter.whiteCp,
        evalLabel: evalAfter.evalLabel,
        classification: classificationResult.classification,
      });
    }

    summary.white.accuracy = whiteCount > 0 ? Math.round(whiteAccSum / whiteCount) : 100;
    summary.black.accuracy = blackCount > 0 ? Math.round(blackAccSum / blackCount) : 100;

    const reviewMs = Date.now() - startReview;
    const totalMs = Date.now() - startTotal;

    // Required Performance Logging
    console.log('[Analysis] Worker startup:', startupMs, 'ms');
    console.log('[Analysis] Game review:', reviewMs, 'ms');
    console.log('[Analysis] Total:', totalMs, 'ms');

    return {
      summary,
      moves: analyzedMoves,
      finalFen: fens[fens.length - 1],
      stats: {
        startupMs,
        reviewMs,
        totalMs,
      },
    };
  }
}

// =========================================================================
// UCI HELPER FUNCTIONS
// =========================================================================

function parseUciInfoLine(line, fen, isWhiteTurn) {
  const multipvMatch = line.match(/\bmultipv\s+(\d+)/);
  const multipv = multipvMatch ? parseInt(multipvMatch[1], 10) : 1;

  const depthMatch = line.match(/\bdepth\s+(\d+)/);
  const depth = depthMatch ? parseInt(depthMatch[1], 10) : 1;

  let cp = null;
  let mate = null;

  const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
  if (cpMatch) {
    cp = parseInt(cpMatch[1], 10);
  }

  const mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);
  if (mateMatch) {
    mate = parseInt(mateMatch[1], 10);
  }

  const pvMatch = line.match(/\bpv\s+(.*)$/);
  const pv = pvMatch ? pvMatch[1].trim() : '';
  const pvMoves = pv ? pv.split(/\s+/) : [];
  const uci = pvMoves[0] || '';

  // Convert to White perspective
  let whiteCp = 0;
  if (cp !== null) {
    whiteCp = isWhiteTurn ? cp : -cp;
  } else if (mate !== null) {
    whiteCp = (isWhiteTurn ? mate : -mate) > 0 ? 30000 : -30000;
  }

  const whitePerspectiveMate = mate !== null ? (isWhiteTurn ? mate : -mate) : null;

  let evalLabel = '0.00';
  if (whitePerspectiveMate !== null) {
    evalLabel = whitePerspectiveMate > 0 ? `#M${whitePerspectiveMate}` : `#-M${Math.abs(whitePerspectiveMate)}`;
  } else {
    const p = (whiteCp / 100).toFixed(2);
    evalLabel = whiteCp > 0 ? `+${p}` : `${p}`;
  }

  // Convert first move of PV to SAN
  let san = uci;
  const pvSanList = [];
  try {
    const g = new Chess(fen);
    for (const mUci of pvMoves.slice(0, 6)) {
      const res = g.move({
        from: mUci.slice(0, 2),
        to: mUci.slice(2, 4),
        promotion: mUci[4] || 'q',
      });
      if (res) pvSanList.push(res.san);
      else break;
    }
    if (pvSanList[0]) san = pvSanList[0];
  } catch {}

  return {
    rank: multipv,
    multipv,
    depth,
    cp,
    mate,
    whiteCp,
    evalScore: whiteCp / 100,
    evalLabel,
    uci,
    san,
    pv,
    pvSan: pvSanList.join(' '),
  };
}

export function winPercentageFromCp(cp) {
  if (cp === null || cp === undefined) return 50;
  if (cp >= 29000) return 100;
  if (cp <= -29000) return 0;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function classifyMoveStandard({
  moveSan,
  moveUci,
  fenBefore,
  fenAfter,
  bestMoveUci,
  evalBeforeWhite,
  evalAfterWhite,
  isWhiteTurn,
  moveIndex,
  openingName,
}) {
  const evalBeforeMover = isWhiteTurn ? evalBeforeWhite : -evalBeforeWhite;
  const evalAfterMover = isWhiteTurn ? evalAfterWhite : -evalAfterWhite;

  const winBefore = winPercentageFromCp(evalBeforeMover);
  const winAfter = winPercentageFromCp(evalAfterMover);
  const winDrop = Math.max(0, winBefore - winAfter);
  const cpLoss = Math.max(0, evalBeforeMover - evalAfterMover);

  if (moveIndex < 10 && openingName && openingName !== 'Custom' && openingName !== 'Uncommon / Out of Book Variation') {
    if (cpLoss <= 25) {
      return {
        classification: 'Book',
        badge: '📖',
        color: 'text-amber-600 bg-amber-600/10 border-amber-600/20',
        winDrop: 0,
        cpLoss: 0,
        explanation: `Book move. Standard opening theory in the ${openingName}.`,
      };
    }
  }

  try {
    const gBefore = new Chess(fenBefore);
    const piece = gBefore.get(moveUci.slice(0, 2));
    const targetPiece = gBefore.get(moveUci.slice(2, 4));
    const isSacrifice = piece && ['q', 'r', 'b', 'n'].includes(piece.type) && !targetPiece && winAfter >= 65 && cpLoss <= 20;
    if (isSacrifice) {
      return {
        classification: 'Brilliant',
        badge: '💎',
        color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
        winDrop,
        cpLoss,
        explanation: `Brilliant! A spectacular tactical sacrifice with ${moveSan} that keeps a winning advantage through forced calculation.`,
      };
    }
  } catch {}

  const isTopChoice = moveUci === bestMoveUci || cpLoss <= 8;
  if (isTopChoice) {
    return {
      classification: 'Best',
      badge: '⭐',
      color: 'text-green-400 bg-green-500/10 border-green-500/20',
      winDrop,
      cpLoss,
      explanation: `Best move! ${moveSan} maximizes piece activity and maintains the strongest engine evaluation.`,
    };
  }

  if (cpLoss <= 25 || winDrop <= 3.0) {
    return {
      classification: 'Excellent',
      badge: '✨',
      color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
      winDrop,
      cpLoss,
      explanation: `Excellent move. ${moveSan} preserves almost all advantage with very accurate positional play.`,
    };
  }

  if (cpLoss <= 55 || winDrop <= 7.0) {
    return {
      classification: 'Good',
      badge: '👍',
      color: 'text-lime-400 bg-lime-500/10 border-lime-500/20',
      winDrop,
      cpLoss,
      explanation: `Good move. ${moveSan} is solid and playable without compromising your position.`,
    };
  }

  if (cpLoss <= 110 || winDrop <= 14.0) {
    return {
      classification: 'Inaccuracy',
      badge: '⚠️',
      color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
      winDrop,
      cpLoss,
      explanation: `Inaccuracy: ${moveSan} slightly concedes ground or misses a cleaner continuation.`,
    };
  }

  if (cpLoss <= 250 || winDrop <= 28.0) {
    return {
      classification: 'Mistake',
      badge: '❌',
      color: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
      winDrop,
      cpLoss,
      explanation: `Mistake: ${moveSan} gives away a significant portion of your advantage or opens tactical counterplay.`,
    };
  }

  return {
    classification: 'Blunder',
    badge: '💥',
    color: 'text-red-400 bg-red-500/10 border-red-500/20',
    winDrop,
    cpLoss,
    explanation: `Blunder: ${moveSan} is a critical oversight that shifts the game decisively in your opponent's favor.`,
  };
}

export const stockfishWorkerBridge = new StockfishWorkerBridge();
export default stockfishWorkerBridge;
