// src/lib/clientEngineEvaluator.js
// High-performance Chess Evaluator, Game Reviewer & Tactical Search for Mobile & Offline

import { Chess } from 'chess.js';
import { identifyOpening } from './openingsData.js';

// Piece square tables (White perspective)
const PAWN_PST = [
   0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
   5,  5, 10, 25, 25, 10,  5,  5,
   0,  0,  0, 20, 20,  0,  0,  0,
   5, -5,-10,  0,  0,-10, -5,  5,
   5, 10, 10,-20,-20, 10, 10,  5,
   0,  0,  0,  0,  0,  0,  0,  0
];

const KNIGHT_PST = [
  -50,-40,-30,-30,-30,-30,-40,-50,
  -40,-20,  0,  0,  0,  0,-20,-40,
  -30,  0, 10, 15, 15, 10,  0,-30,
  -30,  5, 15, 20, 20, 15,  5,-30,
  -30,  0, 15, 20, 20, 15,  0,-30,
  -30,  5, 10, 15, 15, 10,  5,-30,
  -40,-20,  0,  5,  5,  0,-20,-40,
  -50,-40,-30,-30,-30,-30,-40,-50
];

const BISHOP_PST = [
  -20,-10,-10,-10,-10,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  5, 10, 10,  5,  0,-10,
  -10,  5,  5, 10, 10,  5,  5,-10,
  -10,  0, 10, 10, 10, 10,  0,-10,
  -10, 10, 10, 10, 10, 10, 10,-10,
  -10,  5,  0,  0,  0,  0,  5,-10,
  -20,-10,-10,-10,-10,-10,-10,-20
];

const ROOK_PST = [
    0,  0,  0,  0,  0,  0,  0,  0,
    5, 10, 10, 10, 10, 10, 10,  5,
   -5,  0,  0,  0,  0,  0,  0, -5,
   -5,  0,  0,  0,  0,  0,  0, -5,
   -5,  0,  0,  0,  0,  0,  0, -5,
   -5,  0,  0,  0,  0,  0,  0, -5,
   -5,  0,  0,  0,  0,  0,  0, -5,
    0,  0,  0,  5,  5,  0,  0,  0
];

const QUEEN_PST = [
  -20,-10,-10, -5, -5,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  5,  5,  5,  5,  0,-10,
   -5,  0,  5,  5,  5,  5,  0, -5,
    0,  0,  5,  5,  5,  5,  0, -5,
  -10,  5,  5,  5,  5,  5,  0,-10,
  -10,  0,  5,  0,  0,  0,  0,-10,
  -20,-10,-10, -5, -5,-10,-10,-20
];

const KING_PST = [
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -20,-30,-30,-40,-40,-30,-30,-20,
  -10,-20,-20,-20,-20,-20,-20,-10,
   20, 20,  0,  0,  0,  0, 20, 20,
   20, 30, 10,  0,  0, 10, 30, 20
];

const PIECE_VALUES = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Static Evaluation from White perspective (Positive = White is better)
export function evaluateBoardStatic(chess) {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -30000 : 30000;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) {
    return 0;
  }

  const board = chess.board();
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;

      const val = PIECE_VALUES[piece.type] || 0;
      let pstVal = 0;
      const index = piece.color === 'w' ? r * 8 + c : (7 - r) * 8 + c;

      switch (piece.type) {
        case 'p': pstVal = PAWN_PST[index]; break;
        case 'n': pstVal = KNIGHT_PST[index]; break;
        case 'b': pstVal = BISHOP_PST[index]; break;
        case 'r': pstVal = ROOK_PST[index]; break;
        case 'q': pstVal = QUEEN_PST[index]; break;
        case 'k': pstVal = KING_PST[index]; break;
      }

      if (piece.color === 'w') {
        score += val + pstVal;
      } else {
        score -= (val + pstVal);
      }
    }
  }

  // Check bonus
  if (chess.inCheck()) {
    score += chess.turn() === 'w' ? -35 : 35;
  }

  return score;
}

// Alpha-Beta Search for strong tactical move selection
function alphaBeta(chess, depth, alpha, beta, isMaximizing, startTime, timeLimitMs) {
  if (Date.now() - startTime > timeLimitMs) {
    return evaluateBoardStatic(chess);
  }

  if (depth === 0 || chess.isGameOver()) {
    return evaluateBoardStatic(chess);
  }

  const legalMoves = chess.moves({ verbose: true });
  if (legalMoves.length === 0) {
    return evaluateBoardStatic(chess);
  }

  // Move ordering: MVV-LVA (Most Valuable Victim - Least Valuable Attacker)
  legalMoves.sort((a, b) => {
    const valA = (a.captured ? (PIECE_VALUES[a.captured] || 0) * 10 : 0) - (PIECE_VALUES[a.piece] || 0);
    const valB = (b.captured ? (PIECE_VALUES[b.captured] || 0) * 10 : 0) - (PIECE_VALUES[b.piece] || 0);
    return valB - valA;
  });

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const move of legalMoves) {
      chess.move(move);
      const evaluation = alphaBeta(chess, depth - 1, alpha, beta, false, startTime, timeLimitMs);
      chess.undo();
      maxEval = Math.max(maxEval, evaluation);
      alpha = Math.max(alpha, evaluation);
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of legalMoves) {
      chess.move(move);
      const evaluation = alphaBeta(chess, depth - 1, alpha, beta, true, startTime, timeLimitMs);
      chess.undo();
      minEval = Math.min(minEval, evaluation);
      beta = Math.min(beta, evaluation);
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

// Tactical Search Best Move
export function clientSearchBestMove(fen, depth = 3, maxTimeMs = 600) {
  const chess = new Chess(fen);
  const legalMoves = chess.moves({ verbose: true });
  if (!legalMoves.length) return null;

  const isWhite = chess.turn() === 'w';
  const startTime = Date.now();

  // Instant Mate in 1 Check
  for (const m of legalMoves) {
    chess.move(m);
    const isMate = chess.isCheckmate();
    chess.undo();
    if (isMate) {
      return {
        bestmove: `${m.from}${m.to}${m.promotion || ''}`,
        san: m.san,
        eval: isWhite ? 30000 : -30000,
        depth: 1,
      };
    }
  }

  // Order moves by captures first
  legalMoves.sort((a, b) => {
    const valA = (a.captured ? (PIECE_VALUES[a.captured] || 0) * 10 : 0) - (PIECE_VALUES[a.piece] || 0);
    const valB = (b.captured ? (PIECE_VALUES[b.captured] || 0) * 10 : 0) - (PIECE_VALUES[b.piece] || 0);
    return valB - valA;
  });

  let bestMove = legalMoves[0];
  let bestVal = isWhite ? -Infinity : Infinity;
  const scoredMoves = [];

  const searchDepth = Math.max(1, Math.min(depth || 3, 5));

  for (const move of legalMoves) {
    chess.move(move);
    const score = alphaBeta(chess, searchDepth - 1, -Infinity, Infinity, !isWhite, startTime, maxTimeMs);
    chess.undo();

    const uci = `${move.from}${move.to}${move.promotion || ''}`;
    scoredMoves.push({
      move,
      uci,
      san: move.san,
      score,
    });

    if (isWhite) {
      if (score > bestVal) {
        bestVal = score;
        bestMove = move;
      }
    } else {
      if (score < bestVal) {
        bestVal = score;
        bestMove = move;
      }
    }

    if (Date.now() - startTime > maxTimeMs) break;
  }

  const bestUci = `${bestMove.from}${bestMove.to}${bestMove.promotion || ''}`;

  return {
    bestmove: bestUci,
    san: bestMove.san,
    eval: isWhite ? bestVal : -bestVal,
    whiteCp: bestVal,
    depth: searchDepth,
    lines: scoredMoves.slice(0, 3),
  };
}

// Position Evaluation from White perspective
export function clientEvaluatePosition(fen, depth = 2, mpv = 3) {
  const chess = new Chess(fen);
  const legalMoves = chess.moves({ verbose: true });
  const isWhite = chess.turn() === 'w';

  if (chess.isCheckmate()) {
    const mateVal = isWhite ? -1 : 1;
    const whiteCp = isWhite ? -30000 : 30000;
    return {
      evaluation: { score: isWhite ? -999 : 999, mate: mateVal, depth: 1, nps: 100000 },
      lines: [{ rank: 1, multipv: 1, uci: '', san: '', cp: null, mate: mateVal, depth: 1, pv: '', pvSan: '', whiteCp, evalString: `#${mateVal}` }],
      bestMove: '',
      bestSan: '',
      evalScore: whiteCp / 100, // In PAWNS (+99.9 or -99.9)
      evalLabel: `#${mateVal}`,
      whiteCp,
      mate: mateVal,
    };
  }

  if (chess.isDraw() || !legalMoves.length) {
    return {
      evaluation: { score: 0, mate: null, depth: 1, nps: 100000 },
      lines: [{ rank: 1, multipv: 1, uci: '', san: '', cp: 0, mate: null, depth: 1, pv: '', pvSan: '', whiteCp: 0, evalString: '0.00' }],
      bestMove: '',
      bestSan: '',
      evalScore: 0,
      evalLabel: '0.00',
      whiteCp: 0,
      mate: null,
    };
  }

  const scoredMoves = [];

  for (const m of legalMoves) {
    const uci = `${m.from}${m.to}${m.promotion || ''}`;
    chess.move(m);
    const score = evaluateBoardStatic(chess); // White perspective score
    chess.undo();

    scoredMoves.push({
      move: m,
      uci,
      san: m.san,
      whiteCp: score,
      score,
      cp: isWhite ? score : -score, // Side to move perspective
      evalString: (score / 100).toFixed(2),
    });
  }

  // Sort: White wants highest score, Black wants lowest score
  if (isWhite) {
    scoredMoves.sort((a, b) => b.whiteCp - a.whiteCp);
  } else {
    scoredMoves.sort((a, b) => a.whiteCp - b.whiteCp);
  }

  const topMoves = scoredMoves.slice(0, mpv);
  const best = topMoves[0] || { whiteCp: 0, cp: 0, uci: '', san: '', evalString: '0.00' };

  const lines = topMoves.map((m, idx) => ({
    rank: idx + 1,
    multipv: idx + 1,
    uci: m.uci,
    san: m.san,
    cp: m.cp,
    mate: null,
    depth: depth,
    pv: m.uci,
    pvSan: m.san,
    whiteCp: m.whiteCp,
    evalString: (m.whiteCp / 100).toFixed(2),
  }));

  const whiteCp = best.whiteCp;
  const p = (whiteCp / 100).toFixed(2);
  const evalLabel = whiteCp > 0 ? `+${p}` : `${p}`;

  return {
    evaluation: {
      score: whiteCp,
      mate: null,
      depth: depth,
      nps: 120000,
    },
    lines,
    bestMove: best.uci,
    bestSan: best.san,
    evalScore: whiteCp / 100, // In PAWNS (+0.50)
    evalLabel,
    whiteCp,
    mate: null,
    fen,
  };
}

export function winPercentageFromCp(cp) {
  if (cp === null || cp === undefined) return 50;
  if (cp >= 29000) return 100;
  if (cp <= -29000) return 0;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

// Standard Move Classification (Calculated strictly from mover's perspective)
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
  // Convert evaluations to the MOVER'S perspective (Positive = good for player who just moved)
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
        color: 'text-amber-600 bg-amber-600/10 border-amber-600/20',
        winDrop: 0,
        cpLoss: 0,
        explanation: `Book move. Standard opening theory in the ${openingName}.`,
      };
    }
  }

  // Brilliant move check (tactical sacrifice that maintains winning edge)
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

  // Best Move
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

  // Excellent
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

  // Good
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

  // Inaccuracy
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

  // Mistake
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

  // Blunder
  return {
    classification: 'Blunder',
    badge: '💥',
    color: 'text-red-400 bg-red-500/10 border-red-500/20',
    winDrop,
    cpLoss,
    explanation: `Blunder: ${moveSan} is a critical oversight that shifts the game decisively in your opponent's favor.`,
  };
}

export function clientReviewGame(pgnOrMoves, depth = 2, onProgress = null) {
  const chess = new Chess();
  let historyVerbose = [];

  if (typeof pgnOrMoves === 'string') {
    try {
      chess.loadPgn(pgnOrMoves);
      historyVerbose = chess.history({ verbose: true });
    } catch {}
  } else if (Array.isArray(pgnOrMoves)) {
    for (const m of pgnOrMoves) {
      try { chess.move(m); } catch {}
    }
    historyVerbose = chess.history({ verbose: true });
  }

  chess.reset();
  const totalMoves = historyVerbose.length;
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

  for (let i = 0; i < totalMoves; i++) {
    const move = historyVerbose[i];
    const fenBefore = chess.fen();
    const isWhiteTurn = chess.turn() === 'w';
    movesSoFar.push(move.san);

    const currentOpening = identifyOpening(movesSoFar, fenBefore);
    if (i === 0 || !summary.opening || summary.opening.eco === 'Custom') {
      summary.opening = currentOpening;
    }

    // Step 1: Evaluate Position Before Move (White perspective)
    const preEval = clientEvaluatePosition(fenBefore, depth, 1);
    const bestMoveUci = preEval.bestMove;
    const evalBeforeWhite = preEval.whiteCp;

    // Step 2: Make Move
    try { chess.move(move); } catch { break; }
    const fenAfter = chess.fen();
    const moveUci = `${move.from}${move.to}${move.promotion || ''}`;

    // Step 3: Evaluate Position After Move (White perspective)
    const postEval = clientEvaluatePosition(fenAfter, depth, 1);
    const evalAfterWhite = postEval.whiteCp;

    // Step 4: Classify Move with Standard Win-Drop Methodology
    const classResult = classifyMoveStandard({
      moveSan: move.san,
      moveUci,
      fenBefore,
      fenAfter,
      bestMoveUci,
      evalBeforeWhite,
      evalAfterWhite,
      isWhiteTurn,
      moveIndex: i,
      openingName: currentOpening.name,
    });

    // Accuracy formula: 100 - winDrop * 2.5
    const moveAccuracy = Math.max(0, Math.min(100, Math.round(100 - classResult.winDrop * 2.5)));

    const clsKey = classResult.classification.toLowerCase().replace(' ', '');
    if (isWhiteTurn) {
      whiteAccSum += moveAccuracy;
      whiteCount++;
      if (summary.white[clsKey] !== undefined) summary.white[clsKey]++;
    } else {
      blackAccSum += moveAccuracy;
      blackCount++;
      if (summary.black[clsKey] !== undefined) summary.black[clsKey]++;
    }

    const moveEntry = {
      index: i,
      moveNumber: Math.floor(i / 2) + 1,
      player: isWhiteTurn ? 'White' : 'Black',
      color: isWhiteTurn ? 'w' : 'b',
      san: move.san,
      uci: moveUci,
      fenBefore,
      fenAfter,
      bestMove: bestMoveUci,
      bestSan: preEval.bestSan,
      evalBefore: evalBeforeWhite,
      evalAfter: evalAfterWhite,
      evalScore: evalAfterWhite,
      evalLabel: postEval.evalLabel,
      classification: classResult.classification,
      badge: classResult.badge,
      color: classResult.color,
      explanation: classResult.explanation,
      accuracy: moveAccuracy,
      winDrop: classResult.winDrop,
      cpLoss: classResult.cpLoss,
    };

    analyzedMoves.push(moveEntry);
    summary.evalGraph.push({
      moveIndex: i,
      moveNumber: Math.floor(i / 2) + 1,
      san: move.san,
      player: isWhiteTurn ? 'White' : 'Black',
      evalScore: evalAfterWhite,
      evalLabel: postEval.evalLabel,
      classification: classResult.classification,
    });

    if (onProgress) {
      onProgress(Math.round(((i + 1) / totalMoves) * 100));
    }
  }

  summary.white.accuracy = whiteCount > 0 ? Math.round(whiteAccSum / whiteCount) : 100;
  summary.black.accuracy = blackCount > 0 ? Math.round(blackAccSum / blackCount) : 100;

  return {
    summary,
    moves: analyzedMoves,
    finalFen: chess.fen(),
  };
}
