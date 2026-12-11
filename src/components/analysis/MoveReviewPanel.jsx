// src/components/analysis/MoveReviewPanel.jsx
// One-Click Game Review, Move Classifications, and Tactical Explanations

import React from 'react';
import { useSubscription } from '../../context/SubscriptionContext';

const CLASSIFICATION_CONFIG = {
  Brilliant: { badge: '💎', color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20' },
  'Great Move': { badge: '💡', color: 'text-blue-400 bg-blue-500/10 border-blue-500/20' },
  Best: { badge: '⭐', color: 'text-green-400 bg-green-500/10 border-green-500/20' },
  Excellent: { badge: '✨', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
  Good: { badge: '👍', color: 'text-lime-400 bg-lime-500/10 border-lime-500/20' },
  Book: { badge: '📖', color: 'text-amber-600 bg-amber-600/10 border-amber-600/20' },
  Inaccuracy: { badge: '⚠️', color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
  Mistake: { badge: '❌', color: 'text-orange-400 bg-orange-500/10 border-orange-500/20' },
  Blunder: { badge: '💥', color: 'text-red-400 bg-red-500/10 border-red-500/20' },
};

function getClassificationName(cls) {
  if (!cls) return 'Good';
  if (typeof cls === 'string') return cls;
  if (typeof cls === 'object' && cls.name) return cls.name;
  return 'Good';
}

export default function MoveReviewPanel({
  reviewData,
  currentMoveIndex,
  onSelectMove,
  isReviewing,
  onStartReview,
  progress = 0,
}) {
  const { canAnalyze, remainingAnalyses, openSubscriptionModal, tierConfig } = useSubscription();

  const summary = reviewData?.summary;
  const moves = reviewData?.moves || [];
  const selectedMove = currentMoveIndex >= 0 && currentMoveIndex < moves.length ? moves[currentMoveIndex] : null;

  if (!reviewData && !isReviewing) {
    const hasQuota = canAnalyze();

    return (
      <div className="bg-card border border-border rounded-xl p-4 flex flex-col items-center justify-center gap-3 text-center">
        <span className="text-3xl">🎯</span>
        <div>
          <h4 className="font-bold text-sm text-foreground">One-Click Game Review</h4>
          <p className="text-xs text-muted-foreground mt-1 max-w-[220px]">
            Analyze every move, calculate accuracy %, detect blunders, and get tactical explanations.
          </p>
          <div className="mt-2 text-[11px] font-semibold text-muted-foreground flex items-center justify-center gap-1">
            <span>Analyses today:</span>
            <span className={`font-bold ${hasQuota ? 'text-primary' : 'text-amber-400'}`}>
              {remainingAnalyses} left
            </span>
          </div>
        </div>

        {hasQuota ? (
          <button
            onClick={onStartReview}
            className="w-full py-2.5 px-4 rounded-xl bg-primary text-primary-foreground font-bold text-xs hover:opacity-90 transition shadow"
          >
            🚀 Start Game Review
          </button>
        ) : (
          <button
            onClick={() => openSubscriptionModal('Upgrade for more analyses')}
            className="w-full py-2.5 px-4 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold text-xs hover:bg-amber-500/30 transition shadow"
          >
            🔒 Limit Reached • Upgrade Plan
          </button>
        )}
      </div>
    );
  }

  if (isReviewing && !reviewData) {
    return (
      <div className="bg-card border border-border rounded-xl p-6 flex flex-col items-center justify-center gap-3 text-center">
        <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
        <h4 className="font-bold text-sm text-foreground">Reviewing Game with Engine…</h4>
        {progress > 0 && (
          <div className="w-full max-w-[200px] bg-secondary rounded-full h-2 overflow-hidden my-1">
            <div
              className="bg-primary h-2 rounded-full transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}
        <p className="text-xs text-muted-foreground animate-pulse">
          {progress > 0 ? `Analyzing moves... ${progress}%` : 'Evaluating tactical variations and move accuracy…'}
        </p>
      </div>
    );
  }

  const whiteAcc = summary?.white?.accuracy ?? 100;
  const blackAcc = summary?.black?.accuracy ?? 100;

  const selectedClsName = selectedMove ? getClassificationName(selectedMove.classification) : 'Good';
  const selectedConf = CLASSIFICATION_CONFIG[selectedClsName] || { badge: '⭐', color: 'text-primary' };

  return (
    <div className="bg-card border border-border rounded-xl p-3 shadow-sm flex flex-col gap-3">
      {/* Accuracy Header */}
      <div className="grid grid-cols-2 gap-2 bg-secondary/50 p-2.5 rounded-xl border border-border/50">
        <div className="flex flex-col items-center">
          <span className="text-[11px] font-semibold text-muted-foreground">White Accuracy</span>
          <span className="text-2xl font-black text-foreground font-mono">{whiteAcc}%</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="text-[11px] font-semibold text-muted-foreground">Black Accuracy</span>
          <span className="text-2xl font-black text-foreground font-mono">{blackAcc}%</span>
        </div>
      </div>

      {/* Classification Counts Summary */}
      <div className="grid grid-cols-3 gap-1.5 text-[10px]">
        {Object.entries(CLASSIFICATION_CONFIG).map(([name, conf]) => {
          const key = name.toLowerCase().replace(' ', '');
          const wCount = summary?.white?.[key] || 0;
          const bCount = summary?.black?.[key] || 0;
          if (wCount === 0 && bCount === 0) return null;
          return (
            <div
              key={name}
              className={`flex items-center justify-between px-2 py-1 rounded border ${conf.color}`}
            >
              <span className="flex items-center gap-1 font-medium truncate">
                <span>{conf.badge}</span>
                <span>{name}</span>
              </span>
              <span className="font-mono font-bold">{wCount + bCount}</span>
            </div>
          );
        })}
      </div>

      {/* Selected Move Explanation Card */}
      {selectedMove && (
        <div className="bg-secondary/40 border border-border rounded-xl p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold font-mono">
                {selectedMove.moveNumber}.{selectedMove.player === 'White' ? '' : '..'}{selectedMove.san}
              </span>
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-bold border ${selectedConf.color}`}
              >
                {selectedMove.badge || selectedConf.badge} {selectedClsName}
              </span>
            </div>
            <span className="text-xs font-mono font-bold text-muted-foreground">
              {selectedMove.evalLabel}
            </span>
          </div>

          <p className="text-xs text-foreground/90 leading-relaxed">
            {typeof selectedMove.explanation === 'string' ? selectedMove.explanation : ''}
          </p>

          {selectedMove.bestSan && selectedClsName !== 'Best' && (
            <div className="flex items-center gap-1.5 text-[11px] text-green-500 font-mono mt-0.5">
              <span>Best choice was:</span>
              <span className="font-bold underline">{selectedMove.bestSan}</span>
            </div>
          )}
        </div>
      )}

      {/* Move History Review Table */}
      <div className="max-h-48 overflow-y-auto border border-border rounded-xl divide-y divide-border/40 text-xs">
        {moves.map((m, idx) => {
          const isSelected = idx === currentMoveIndex;
          const clsName = getClassificationName(m.classification);
          const conf = CLASSIFICATION_CONFIG[clsName] || {};
          return (
            <div
              key={idx}
              onClick={() => onSelectMove(idx)}
              className={`flex items-center justify-between p-2 cursor-pointer transition-colors ${
                isSelected ? 'bg-primary/15 font-bold' : 'hover:bg-secondary/60'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="font-mono text-muted-foreground w-6 text-right">
                  {m.moveNumber}.
                </span>
                <span className="font-mono text-foreground font-semibold">
                  {m.player === 'White' ? m.san : `...${m.san}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-muted-foreground">
                  {m.evalLabel}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${conf.color || ''}`}
                >
                  {m.badge || conf.badge || '⭐'} {clsName}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
