// src/components/analysis/OpeningExplorer.jsx
// Opening Explorer Panel with Tier & Quota Enforcement

import React, { useEffect, useRef } from 'react';
import { useSubscription } from '../../context/SubscriptionContext';

export default function OpeningExplorer({ opening, onPlayMove }) {
  const {
    canUseOpening,
    consumeOpening,
    remainingOpenings,
    openSubscriptionModal,
    tierConfig,
  } = useSubscription();

  const lastConsumedOpeningRef = useRef(null);

  // Consume 1 opening lookup when a new valid opening is detected
  useEffect(() => {
    if (opening?.name && opening.name !== lastConsumedOpeningRef.current) {
      if (canUseOpening()) {
        consumeOpening();
        lastConsumedOpeningRef.current = opening.name;
      }
    }
  }, [opening?.name, canUseOpening, consumeOpening]);

  const hasAccess = canUseOpening() || (opening?.name && lastConsumedOpeningRef.current === opening.name);

  // 1. Quota Exceeded Lock State
  if (!hasAccess && opening) {
    return (
      <div className="bg-card border border-amber-500/40 rounded-xl p-4 shadow-sm flex flex-col items-center text-center gap-2.5">
        <span className="text-2xl">📖</span>
        <div>
          <h4 className="font-bold text-xs text-foreground">
            Daily Opening Explorer Limit Reached
          </h4>
          <p className="text-[11px] text-muted-foreground mt-0.5 max-w-[240px]">
            You have used all opening lookups for today on the <span className="font-semibold text-primary capitalize">{tierConfig.name}</span> plan.
          </p>
        </div>

        <button
          onClick={() => openSubscriptionModal()}
          className="w-full py-2 px-3 rounded-lg bg-primary text-primary-foreground font-bold text-xs hover:bg-primary/90 transition shadow-sm"
        >
          ✨ Upgrade to Unlock Openings
        </button>

        <span className="text-[10px] text-muted-foreground">
          Silver: 2/day • Gold: 10/day • Platinum & Diamond: Unlimited
        </span>
      </div>
    );
  }

  // 2. Empty State
  if (!opening) {
    return (
      <div className="bg-card border border-border rounded-xl p-3 text-xs text-muted-foreground flex items-center justify-between">
        <span>No opening detected.</span>
        <span className="text-[11px] text-muted-foreground">
          Lookups today: <strong className="text-foreground">{remainingOpenings}</strong>
        </span>
      </div>
    );
  }

  const stats = opening.stats || { w: 38, d: 34, b: 28 };

  // 3. Normal Explorer Content with Remaining Lookups Indicator
  return (
    <div className="bg-card border border-border rounded-xl p-3 shadow-sm flex flex-col gap-2">
      {/* Title & ECO */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono font-bold text-xs">
            {opening.eco || 'ECO'}
          </span>
          <span className="font-bold text-sm text-foreground truncate max-w-[180px]" title={opening.name}>
            {opening.name}
          </span>
        </div>
        
        <button
          onClick={() => openSubscriptionModal()}
          className="text-[10px] font-semibold text-muted-foreground hover:text-primary transition flex items-center gap-1"
          title="Daily remaining lookups"
        >
          <span>Lookups:</span>
          <span className="px-1.5 py-0.5 rounded bg-secondary text-foreground font-bold font-mono">
            {remainingOpenings}
          </span>
        </button>
      </div>

      {/* Win Stats Bar */}
      <div className="flex flex-col gap-1 mt-1">
        <div className="flex justify-between text-[10px] font-semibold text-muted-foreground">
          <span>White {stats.w}%</span>
          <span>Draw {stats.d}%</span>
          <span>Black {stats.b}%</span>
        </div>
        <div className="w-full h-2 rounded-full overflow-hidden flex bg-gray-700">
          <div className="bg-white h-full" style={{ width: `${stats.w}%` }} title={`White Win: ${stats.w}%`} />
          <div className="bg-gray-400 h-full" style={{ width: `${stats.d}%` }} title={`Draw: ${stats.d}%`} />
          <div className="bg-gray-800 h-full" style={{ width: `${stats.b}%` }} title={`Black Win: ${stats.b}%`} />
        </div>
      </div>

      {/* Moves in variation */}
      {opening.moves && opening.moves.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap text-xs text-muted-foreground mt-1">
          <span className="font-medium">Moves:</span>
          {opening.moves.map((m, idx) => (
            <span key={idx} className="font-mono px-1.5 py-0.5 rounded bg-secondary text-foreground text-[11px]">
              {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ''}{m}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
