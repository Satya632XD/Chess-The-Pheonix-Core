// stockfishAnalysisService.js - Robust Stockfish Analysis Service
// Provides process management, MultiPV analysis, move classification, explanations, and game reviews.

import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { Chess } from 'chess.js';
import { identifyOpening } from './src/lib/openingsData.js';

const STOCKFISH_PATHS = [
  process.env.STOCKFISH_PATH,
  path.resolve(process.cwd(), 'engine', 'stockfish.exe'),
  'C:\\Users\\NVSR REDDY\\Downloads\\stockfish_extracted\\stockfish\\stockfish-windows-x86-64-avx2.exe',
  'C:\\Users\\NVSR REDDY\\Downloads\\Chess-The-Pheonix-Core project\\Chess-The-Pheonix-Core-main\\engine\\stockfish.exe',
  'stockfish'
].filter(Boolean);

const MATE_VALUE = 30000;

function winPercentageFromCp(cp) {
  if (cp === null || cp === undefined) return 50;
  if (cp >= MATE_VALUE - 100) return 100;
  if (cp <= -MATE_VALUE + 100) return 0;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

class StockfishAnalysisService {
  constructor() {
    this.process = null;
    this.isReady = false;
    this.enginePath = this.resolveEnginePath();
    this.cache = new Map(); // LRU Cache
    this.maxCacheSize = 2000;
    this.lineBuffer = '';
    this.currentSearch = null;
    this.requestQueue = [];
    this.isProcessing = false;
    this.readyWaiters = [];
    this.restartAttempts = 0;
  }

  resolveEnginePath() {
    for (const p of STOCKFISH_PATHS) {
      if (p && fs.existsSync(p)) {
        return p;
      }
    }
    return STOCKFISH_PATHS[0] || 'stockfish';
  }

  isAlive() {
    return this.process !== null && !this.process.killed && this.process.exitCode === null;
  }

  async ensureReady() {
    if (this.isAlive() && this.isReady) {
      return true;
    }
    return this.launch();
  }

  launch() {
    return new Promise((resolve, reject) => {
      try {
        if (this.isAlive()) {
          try { this.process.kill('SIGKILL'); } catch {}
          this.process = null;
        }

        const exePath = this.resolveEnginePath();
        if (!fs.existsSync(exePath)) {
          const err = new Error(`Stockfish binary not found at: ${exePath}`);
          console.error('[StockfishAnalysisService]', err.message);
          return reject(err);
        }

        console.log(`[StockfishAnalysisService] Launching Stockfish: ${exePath}`);
        this.process = spawn(exePath, [], {
          cwd: path.dirname(exePath),
          stdio: ['pipe', 'pipe', 'pipe'],
          windowsHide: true,
        });

        this.isReady = false;
        this.lineBuffer = '';

        this.process.stdout.on('data', (chunk) => {
          this.handleStdout(chunk.toString());
        });

        this.process.stderr.on('data', (chunk) => {
          console.warn('[Stockfish STDERR]', chunk.toString().trim());
        });

        this.process.on('error', (err) => {
          console.error('[Stockfish Process Error]', err);
          this.isReady = false;
          this.rejectCurrent(err);
        });

        this.process.on('exit', (code, signal) => {
          console.log(`[Stockfish Process Exited] code=${code} signal=${signal}`);
          this.process = null;
          this.isReady = false;
          this.rejectCurrent(new Error('Stockfish process exited unexpectedly'));
        });

        let uciOk = false;
        const initTimer = setTimeout(() => {
          if (!this.isReady) {
            reject(new Error('Stockfish initialization timeout'));
          }
        }, 10000);

        const onReadyCheck = () => {
          if (this.isReady) {
            clearTimeout(initTimer);
            resolve(true);
          }
        };

        this.readyWaiters.push({ resolve: onReadyCheck, reject });

        this.send('uci');
        this.send('setoption name MultiPV value 3');
        this.send('setoption name Hash value 128');
        this.send('setoption name Threads value 2');
        this.send('isready');

      } catch (err) {
        console.error('[Stockfish Launch Exception]', err);
        reject(err);
      }
    });
  }

  send(cmd) {
    if (this.isAlive() && this.process.stdin.writable) {
      this.process.stdin.write(cmd + '\n');
    }
  }

  handleStdout(text) {
    this.lineBuffer += text;
    const lines = this.lineBuffer.split(/\r?\n/);
    this.lineBuffer = lines.pop();

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;

      if (line === 'uciok') {
        this.send('isready');
      }

      if (line === 'readyok') {
        this.isReady = true;
        const waiters = this.readyWaiters;
        this.readyWaiters = [];
        for (const w of waiters) {
          try { w.resolve(true); } catch {}
        }
      }

      if (this.currentSearch) {
        this.parseSearchLine(line);
      }
    }
  }

  parseSearchLine(line) {
    const s = this.currentSearch;
    if (!s) return;

    if (line.startsWith('info') && line.includes(' score ')) {
      const mpvMatch = line.match(/\bmultipv (\d+)\b/);
      const depthMatch = line.match(/\bdepth (\d+)\b/);
      const nodesMatch = line.match(/\bnodes (\d+)\b/);
      const npsMatch = line.match(/\bnps (\d+)\b/);
      const timeMatch = line.match(/\btime (\d+)\b/);
      const cpMatch = line.match(/\bscore cp (-?\d+)\b/);
      const mateMatch = line.match(/\bscore mate (-?\d+)\b/);

      const mpvIndex = mpvMatch ? parseInt(mpvMatch[1], 10) - 1 : 0;
      const depth = depthMatch ? parseInt(depthMatch[1], 10) : 0;
      const nodes = nodesMatch ? parseInt(nodesMatch[1], 10) : 0;
      const nps = npsMatch ? parseInt(npsMatch[1], 10) : 0;
      const time = timeMatch ? parseInt(timeMatch[1], 10) : 0;

      let scoreCp = null;
      let mate = null;

      if (mateMatch) {
        mate = parseInt(mateMatch[1], 10);
        scoreCp = mate > 0 ? MATE_VALUE - mate : -MATE_VALUE - mate;
      } else if (cpMatch) {
        scoreCp = parseInt(cpMatch[1], 10);
      }

      const pvIdx = line.indexOf(' pv ');
      let pvString = '';
      let firstMove = null;

      if (pvIdx !== -1) {
        pvString = line.slice(pvIdx + 4).trim();
        firstMove = pvString.split(/\s+/)[0] || null;
      }

      if (firstMove && scoreCp !== null) {
        s.lines[mpvIndex] = {
          rank: mpvIndex + 1,
          uci: firstMove,
          cp: scoreCp,
          mate: mate,
          depth: depth,
          pv: pvString,
        };
      }

      s.depth = Math.max(s.depth, depth);
      s.nodes = nodes || s.nodes;
      s.nps = nps || s.nps;
      s.time = time || s.time;
    }

    if (line.startsWith('bestmove')) {
      const parts = line.split(/\s+/);
      const bestMove = parts[1] !== '(none)' && parts[1] !== '0000' ? parts[1] : null;
      let ponder = null;
      const ponderIdx = parts.indexOf('ponder');
      if (ponderIdx !== -1 && parts[ponderIdx + 1]) {
        ponder = parts[ponderIdx + 1];
      }

      const resolve = s.resolve;
      const result = this.formatSearchResult(s, bestMove, ponder);

      this.cleanupCurrentSearch();
      resolve(result);
      this.processNextInQueue();
    }
  }

  formatSearchResult(s, bestMove, ponder) {
    const fen = s.fen;
    const isWhiteTurn = !fen || fen.split(' ')[1] !== 'b';
    const topLines = s.lines.filter(Boolean);

    // Sort lines by score from side to move's perspective
    topLines.sort((a, b) => (b.cp ?? 0) - (a.cp ?? 0));

    // Convert UCI move to SAN if possible
    let topSan = null;
    try {
      if (bestMove || topLines[0]?.uci) {
        const u = bestMove || topLines[0]?.uci;
        const g = new Chess(fen);
        const res = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
        if (res) topSan = res.san;
      }
    } catch {}

    const topScoreCp = topLines[0]?.cp ?? 0;
    const topMate = topLines[0]?.mate ?? null;

    // Convert score to White perspective for UI display (+ is White, - is Black)
    const whitePerspectiveCp = isWhiteTurn ? topScoreCp : -topScoreCp;
    const whitePerspectiveMate = topMate !== null ? (isWhiteTurn ? topMate : -topMate) : null;

    let evalLabel = '0.0';
    if (whitePerspectiveMate !== null) {
      evalLabel = whitePerspectiveMate > 0 ? `#M${whitePerspectiveMate}` : `#-M${Math.abs(whitePerspectiveMate)}`;
    } else {
      const p = (whitePerspectiveCp / 100).toFixed(2);
      evalLabel = whitePerspectiveCp > 0 ? `+${p}` : `${p}`;
    }

    // Annotate lines with SAN
    const annotatedLines = topLines.map((l) => {
      let lineSan = l.uci;
      let movesSanList = [];
      try {
        const g = new Chess(fen);
        const pvMoves = l.pv.split(/\s+/);
        for (const pvUci of pvMoves) {
          const m = g.move({ from: pvUci.slice(0, 2), to: pvUci.slice(2, 4), promotion: pvUci[4] || 'q' });
          if (m) movesSanList.push(m.san);
          else break;
        }
        if (movesSanList[0]) lineSan = movesSanList[0];
      } catch {}

      const whiteLineCp = isWhiteTurn ? l.cp : -l.cp;
      return {
        ...l,
        san: lineSan,
        pvSan: movesSanList.join(' '),
        whiteCp: whiteLineCp,
        evalString: l.mate !== null ? (l.mate > 0 ? `#M${l.mate}` : `#-M${Math.abs(l.mate)}`) : (whiteLineCp / 100).toFixed(2),
      };
    });

    return {
      fen: fen,
      bestMove: bestMove || topLines[0]?.uci || null,
      bestSan: topSan,
      ponder: ponder,
      evalScore: whitePerspectiveCp / 100,
      evalLabel: evalLabel,
      scoreCp: topScoreCp,
      whiteCp: whitePerspectiveCp,
      mate: whitePerspectiveMate,
      rawMate: topMate,
      depth: s.depth,
      lines: annotatedLines,
      stats: {
        nodes: s.nodes,
        nps: s.nps,
        time: s.time,
      },
    };
  }

  cleanupCurrentSearch() {
    if (this.currentSearch?.timeoutId) {
      clearTimeout(this.currentSearch.timeoutId);
    }
    this.currentSearch = null;
  }

  rejectCurrent(err) {
    if (this.currentSearch?.reject) {
      this.currentSearch.reject(err);
    }
    this.cleanupCurrentSearch();
    this.processNextInQueue();
  }

  addToCache(key, value) {
    if (this.cache.size >= this.maxCacheSize) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
    this.cache.set(key, value);
  }

  async evaluatePosition(fen, depth = 14, mpv = 3, movetime = null) {
    const cacheKey = `${fen}_d${depth}_m${mpv}_t${movetime || 0}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    return new Promise((resolve, reject) => {
      this.requestQueue.push({
        fen,
        depth: Math.max(1, Math.min(Number(depth) || 14, 30)),
        mpv: Math.max(1, Math.min(Number(mpv) || 3, 5)),
        movetime: movetime ? Math.max(50, Math.min(Number(movetime), 15000)) : null,
        cacheKey,
        resolve,
        reject,
      });

      this.processNextInQueue();
    });
  }

  async processNextInQueue() {
    if (this.isProcessing || this.requestQueue.length === 0) {
      return;
    }

    this.isProcessing = true;
    const req = this.requestQueue.shift();

    try {
      await this.ensureReady();

      this.currentSearch = {
        fen: req.fen,
        depth: 0,
        nodes: 0,
        nps: 0,
        time: 0,
        lines: [],
        resolve: (result) => {
          this.addToCache(req.cacheKey, result);
          this.isProcessing = false;
          req.resolve(result);
        },
        reject: (err) => {
          this.isProcessing = false;
          req.reject(err);
        },
        timeoutId: null,
      };

      this.send(`setoption name MultiPV value ${req.mpv}`);
      this.send(`position fen ${req.fen}`);

      if (req.movetime) {
        this.send(`go depth ${req.depth} movetime ${req.movetime}`);
      } else {
        this.send(`go depth ${req.depth}`);
      }

      // Safeguard timeout
      const maxWait = (req.movetime || 15000) + 5000;
      this.currentSearch.timeoutId = setTimeout(() => {
        console.warn('[Stockfish] Evaluation timed out, forcing stop');
        this.send('stop');
      }, maxWait);

    } catch (err) {
      this.isProcessing = false;
      req.reject(err);
      this.processNextInQueue();
    }
  }

  stopCurrent() {
    if (this.isAlive()) {
      this.send('stop');
    }
    this.requestQueue = [];
    this.cleanupCurrentSearch();
    this.isProcessing = false;
  }

  // =========================================================================
  // MOVE CLASSIFICATION & EXPLANATION ENGINE
  // =========================================================================

  classifyMove({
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
    // Convert evals to side-to-move perspective (positive = good for mover)
    const evalBeforeMover = isWhiteTurn ? evalBeforeWhite : -evalBeforeWhite;
    const evalAfterMover = isWhiteTurn ? evalAfterWhite : -evalAfterWhite;

    const winBefore = winPercentageFromCp(evalBeforeMover);
    const winAfter = winPercentageFromCp(evalAfterMover);
    const winDrop = Math.max(0, winBefore - winAfter);
    const cpLoss = Math.max(0, evalBeforeMover - evalAfterMover);

    // Book move check (if still within opening theory)
    if (moveIndex < 10 && openingName && openingName !== 'Custom' && openingName !== 'Uncommon / Out of Book Variation') {
      if (cpLoss <= 25) {
        return {
          classification: 'Book',
          badge: '📖',
          color: '#8D6E63',
          winDrop: 0,
          cpLoss: 0,
          explanation: `Book move. Standard opening theory in the ${openingName}.`,
        };
      }
    }

    // Check for Best Move
    const isTopChoice = moveUci === bestMoveUci || cpLoss <= 5;
    if (isTopChoice) {
      return {
        classification: 'Best',
        badge: '⭐',
        color: '#22C55E',
        winDrop,
        cpLoss,
        explanation: `Best move! ${moveSan} maximizes piece activity, controls key squares, and maintains the highest engine evaluation.`,
      };
    }

    // Check for Brilliant move (Piece sacrifice that retains high win rate)
    try {
      const gBefore = new Chess(fenBefore);
      const piece = gBefore.get(moveUci.slice(0, 2));
      const targetPiece = gBefore.get(moveUci.slice(2, 4));
      const isSacrifice = piece && ['q', 'r', 'b', 'n'].includes(piece.type) && !targetPiece && winAfter >= 65 && cpLoss <= 20;
      if (isSacrifice) {
        return {
          classification: 'Brilliant',
          badge: '💎',
          color: '#06B6D4',
          winDrop,
          cpLoss,
          explanation: `Brilliant! A spectacular tactical sacrifice with ${moveSan} that keeps a winning advantage through forced calculation.`,
        };
      }
    } catch {}

    // Great Move (only good move that saves the position or wins in sharp situation)
    if (winBefore <= 40 && winAfter >= 45 && cpLoss <= 15) {
      return {
        classification: 'Great Move',
        badge: '💡',
        color: '#3B82F6',
        winDrop,
        cpLoss,
        explanation: `Great move! ${moveSan} finds a critical tactical solution in a tense position.`,
      };
    }

    // Excellent
    if (cpLoss <= 18 || winDrop <= 2.5) {
      return {
        classification: 'Excellent',
        badge: '✨',
        color: '#10B981',
        winDrop,
        cpLoss,
        explanation: `Excellent move. ${moveSan} preserves almost all of your advantage with very accurate positional play.`,
      };
    }

    // Good
    if (cpLoss <= 45 || winDrop <= 6.0) {
      return {
        classification: 'Good',
        badge: '👍',
        color: '#84CC16',
        winDrop,
        cpLoss,
        explanation: `Good move. ${moveSan} is solid and playable without compromising your position.`,
      };
    }

    // Generate Tactical Explanation for Inaccuracies, Mistakes, and Blunders
    const explanation = this.generateTacticalExplanation({
      moveSan,
      moveUci,
      bestMoveUci,
      fenBefore,
      fenAfter,
      cpLoss,
      evalBeforeWhite,
      evalAfterWhite,
      isWhiteTurn,
    });

    // Inaccuracy (35 - 90 cp loss, 6 - 12% win drop)
    if (cpLoss <= 100 || winDrop <= 12.0) {
      return {
        classification: 'Inaccuracy',
        badge: '⚠️',
        color: '#F59E0B',
        winDrop,
        cpLoss,
        explanation: `Inaccuracy: ${explanation}`,
      };
    }

    // Mistake (100 - 220 cp loss, 12 - 25% win drop)
    if (cpLoss <= 250 || winDrop <= 25.0) {
      return {
        classification: 'Mistake',
        badge: '❌',
        color: '#F97316',
        winDrop,
        cpLoss,
        explanation: `Mistake: ${explanation}`,
      };
    }

    // Blunder (> 250 cp loss or > 25% win drop)
    return {
      classification: 'Blunder',
      badge: '💥',
      color: '#EF4444',
      winDrop,
      cpLoss,
      explanation: `Blunder: ${explanation}`,
    };
  }

  generateTacticalExplanation({
    moveSan,
    moveUci,
    bestMoveUci,
    fenBefore,
    fenAfter,
    cpLoss,
    evalBeforeWhite,
    evalAfterWhite,
    isWhiteTurn,
  }) {
    try {
      const gBefore = new Chess(fenBefore);
      const gAfter = new Chess(fenAfter);
      const fromSq = moveUci.slice(0, 2);
      const toSq = moveUci.slice(2, 4);
      const moverPiece = gBefore.get(fromSq);
      const capturedPiece = gBefore.get(toSq);

      const beforePawn = (evalBeforeWhite / 100).toFixed(1);
      const afterPawn = (evalAfterWhite / 100).toFixed(1);
      const evalDiffText = `Evaluation dropped from ${evalBeforeWhite > 0 ? '+' : ''}${beforePawn} to ${evalAfterWhite > 0 ? '+' : ''}${afterPawn}.`;

      // Check if best move was a checkmate
      if (Math.abs(evalBeforeWhite) >= MATE_VALUE - 100 && Math.abs(evalAfterWhite) < MATE_VALUE - 100) {
        return `You missed a forced checkmate sequence. ${bestMoveUci ? `Better was ${bestMoveUci}.` : ''} ${evalDiffText}`;
      }

      // Check if King is in check or walked into a pin/fork
      if (gAfter.inCheck()) {
        return `${moveSan} left your King in check or under severe attack. ${evalDiffText}`;
      }

      // Check if played move leaves a piece undefended (hanging piece)
      const opponentMoves = gAfter.moves({ verbose: true });
      const captureOfMovedPiece = opponentMoves.find((m) => m.to === toSq);
      if (captureOfMovedPiece && !capturedPiece) {
        const pieceNames = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
        const name = pieceNames[moverPiece?.type] || 'piece';
        return `${moveSan} left your ${name} on ${toSq} vulnerable to capture by ${captureOfMovedPiece.san}. ${evalDiffText}`;
      }

      // Check if missed tactical capture
      const legalCaptures = gBefore.moves({ verbose: true }).filter((m) => m.captured);
      const highValueCapture = legalCaptures.find((m) => ['q', 'r', 'b', 'n'].includes(m.captured));
      if (highValueCapture && !capturedPiece && bestMoveUci === highValueCapture.from + highValueCapture.to) {
        return `You missed an opportunity to win material with ${highValueCapture.san}. ${evalDiffText}`;
      }

      // Positional / general tactical reason
      if (bestMoveUci) {
        let bestSan = bestMoveUci;
        try {
          const gTemp = new Chess(fenBefore);
          const bRes = gTemp.move({ from: bestMoveUci.slice(0, 2), to: bestMoveUci.slice(2, 4), promotion: bestMoveUci[4] || 'q' });
          if (bRes) bestSan = bRes.san;
        } catch {}
        return `${moveSan} gave away significant advantage. Playing ${bestSan} would have maintained control. ${evalDiffText}`;
      }

      return `${moveSan} caused a positional breakdown. ${evalDiffText}`;
    } catch {
      return `${moveSan} decreased your evaluation significantly.`;
    }
  }

  // =========================================================================
  // COMPLETE ONE-CLICK GAME REVIEW
  // =========================================================================

  async reviewGame(pgnOrMoves, depth = 12) {
    let chess = new Chess();
    let moveHistory = [];

    if (typeof pgnOrMoves === 'string') {
      try {
        chess.loadPgn(pgnOrMoves);
        moveHistory = chess.history({ verbose: true });
      } catch (err) {
        throw new Error(`Invalid PGN provided: ${err.message}`);
      }
    } else if (Array.isArray(pgnOrMoves)) {
      moveHistory = pgnOrMoves;
    }

    const reviewChess = new Chess();
    const analyzedMoves = [];
    const totalMoves = moveHistory.length;

    let whiteAccuracySum = 0;
    let whiteMoveCount = 0;
    let blackAccuracySum = 0;
    let blackMoveCount = 0;

    const summary = {
      totalMoves,
      opening: null,
      white: { accuracy: 100, brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, blunder: 0 },
      black: { accuracy: 100, brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, blunder: 0 },
      turningPoint: null,
      evalGraph: [],
    };

    let maxSwing = 0;
    const movesSoFar = [];

    for (let i = 0; i < totalMoves; i++) {
      const moveItem = moveHistory[i];
      const moveSan = typeof moveItem === 'string' ? moveItem : moveItem.san;
      const isWhiteTurn = reviewChess.turn() === 'w';
      const fenBefore = reviewChess.fen();

      // Identify opening theory up to this point
      movesSoFar.push(moveSan);
      const currentOpening = identifyOpening(movesSoFar, fenBefore);
      if (i === 0 || !summary.opening || summary.opening.eco === 'Custom') {
        summary.opening = currentOpening;
      }

      // Step 1: Evaluate Position Before Move
      const evalBefore = await this.evaluatePosition(fenBefore, depth, 3, 400);

      // Step 2: Make the move
      const playedResult = reviewChess.move(moveItem);
      if (!playedResult) {
        throw new Error(`Invalid move at index ${i}: ${moveSan}`);
      }
      const fenAfter = reviewChess.fen();
      const moveUci = playedResult.from + playedResult.to + (playedResult.promotion || '');

      // Step 3: Evaluate Position After Move
      const evalAfter = await this.evaluatePosition(fenAfter, depth, 3, 400);

      // Classify the move
      const classificationResult = this.classifyMove({
        moveSan,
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

      // Calculate accuracy score for this single move (100 - winDrop * 2.5)
      const moveAccuracy = Math.max(0, Math.min(100, Math.round(100 - classificationResult.winDrop * 2.8)));
      if (isWhiteTurn) {
        whiteAccuracySum += moveAccuracy;
        whiteMoveCount++;
        const key = classificationResult.classification.toLowerCase().replace(' ', '');
        if (summary.white[key] !== undefined) summary.white[key]++;
      } else {
        blackAccuracySum += moveAccuracy;
        blackMoveCount++;
        const key = classificationResult.classification.toLowerCase().replace(' ', '');
        if (summary.black[key] !== undefined) summary.black[key]++;
      }

      // Detect turning point
      const swing = Math.abs(evalAfter.whiteCp - evalBefore.whiteCp);
      if (swing > maxSwing) {
        maxSwing = swing;
        summary.turningPoint = {
          moveNumber: Math.floor(i / 2) + 1,
          moveIndex: i,
          moveSan,
          player: isWhiteTurn ? 'White' : 'Black',
          swingCp: swing,
        };
      }

      summary.evalGraph.push({
        moveIndex: i,
        moveNumber: Math.floor(i / 2) + 1,
        san: moveSan,
        player: isWhiteTurn ? 'White' : 'Black',
        evalScore: evalAfter.evalScore,
        evalLabel: evalAfter.evalLabel,
        classification: classificationResult.classification,
      });

      analyzedMoves.push({
        index: i,
        moveNumber: Math.floor(i / 2) + 1,
        san: moveSan,
        uci: moveUci,
        player: isWhiteTurn ? 'White' : 'Black',
        fenBefore,
        fenAfter,
        bestMove: evalBefore.bestMove,
        bestSan: evalBefore.bestSan,
        evalBefore: evalBefore.evalScore,
        evalAfter: evalAfter.evalScore,
        evalLabel: evalAfter.evalLabel,
        classification: classificationResult.classification,
        badge: classificationResult.badge,
        color: classificationResult.color,
        explanation: classificationResult.explanation,
        accuracy: moveAccuracy,
        topLines: evalBefore.lines,
      });
    }

    summary.white.accuracy = whiteMoveCount > 0 ? Math.round(whiteAccuracySum / whiteMoveCount) : 100;
    summary.black.accuracy = blackMoveCount > 0 ? Math.round(blackAccuracySum / blackMoveCount) : 100;

    return {
      summary,
      moves: analyzedMoves,
      finalFen: reviewChess.fen(),
    };
  }

  getStatus() {
    return {
      alive: this.isAlive(),
      ready: this.isReady,
      engineName: 'Stockfish 18',
      enginePath: this.enginePath,
      cachedPositions: this.cache.size,
      queueLength: this.requestQueue.length,
      pid: this.process ? this.process.pid : null,
    };
  }
}

export const analysisService = new StockfishAnalysisService();
export default analysisService;
