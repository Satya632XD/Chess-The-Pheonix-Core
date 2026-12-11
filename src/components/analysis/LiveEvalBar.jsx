// src/components/analysis/LiveEvalBar.jsx
// Professional Animated Real-Time Chess Evaluation Bar

import React from 'react';

function getPawnEvaluation(evalScore, whiteCp, evalLabel) {
  if (whiteCp !== undefined && whiteCp !== null && !isNaN(whiteCp)) {
    return Number(whiteCp) / 100;
  }
  if (typeof evalLabel === 'string' && (evalLabel.startsWith('+') || evalLabel.startsWith('-'))) {
    const parsed = parseFloat(evalLabel);
    if (!isNaN(parsed)) return parsed;
  }
  const s = Number(evalScore) || 0;
  // If absolute value is >= 15, it's almost certainly in centipawns
  return Math.abs(s) >= 15 ? s / 100 : s;
}

export default function LiveEvalBar({
  evalScore = 0,
  evalLabel = '0.0',
  whiteCp = null,
  mate = null,
  flipped = false,
}) {
  let whitePercent = 50;

  if (mate !== null && mate !== undefined) {
    whitePercent = mate > 0 ? 100 : 0;
  } else if (typeof evalLabel === 'string' && evalLabel.includes('#')) {
    whitePercent = evalLabel.includes('-') ? 0 : 100;
  } else {
    const pawns = getPawnEvaluation(evalScore, whiteCp, evalLabel);
    // Smooth chess-style logistic curve:
    // +0.0 -> 50%, +0.5 -> 55%, +1.0 -> 60%, +2.0 -> 70%, +5.0 -> 89%, +8.0+ -> ~97%
    const k = 0.42;
    const winRate = 50 + 50 * (2 / (1 + Math.exp(-k * pawns)) - 1);
    whitePercent = Math.max(3, Math.min(97, winRate));
  }

  // If board is flipped (Black perspective), invert orientation
  const topPercent = flipped ? whitePercent : 100 - whitePercent;
  const bottomPercent = flipped ? 100 - whitePercent : whitePercent;

  return (
    <div className="flex flex-col items-center gap-1.5 select-none">
      {/* Evaluation text badge */}
      <div
        className={`px-2 py-0.5 rounded text-xs font-bold font-mono shadow-sm transition-colors ${
          evalLabel.startsWith('+') || (mate && mate > 0)
            ? 'bg-white text-gray-900 border border-gray-300'
            : evalLabel.startsWith('-') || (mate && mate < 0)
            ? 'bg-gray-900 text-white border border-gray-700'
            : 'bg-gray-200 dark:bg-gray-800 text-foreground'
        }`}
      >
        {evalLabel}
      </div>

      {/* Main Bar */}
      <div className="w-5 h-[352px] bg-gray-900 rounded-md overflow-hidden relative border border-border shadow-inner flex flex-col">
        {/* Top Segment (Black by default, White if flipped) */}
        <div
          className="w-full transition-all duration-300 ease-out bg-gray-900"
          style={{ height: `${topPercent}%` }}
        />

        {/* Center Line Marker */}
        <div className="absolute top-1/2 left-0 w-full h-[1px] bg-red-500/40 z-10 pointer-events-none" />

        {/* Bottom Segment (White by default, Black if flipped) */}
        <div
          className="w-full transition-all duration-300 ease-out bg-white"
          style={{ height: `${bottomPercent}%` }}
        />
      </div>
    </div>
  );
}
