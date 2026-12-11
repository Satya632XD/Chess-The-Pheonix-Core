// src/components/analysis/EnginePanel.jsx
// MultiPV Engine Lines & Evaluation Panel

import React from 'react';

export default function EnginePanel({ analysis, isThinking, onApplyLineMove }) {
  const lines = analysis?.lines || [];
  const stats = analysis?.stats || {};

  return (
    <div className="bg-card border border-border rounded-xl p-3 shadow-sm flex flex-col gap-2.5">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border pb-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span className="font-bold text-xs text-foreground">Stockfish 18 Engine</span>
          {isThinking && (
            <span className="text-[10px] text-primary font-mono animate-pulse">Calculating…</span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono text-muted-foreground">
          <span>Depth: {analysis?.depth || 0}</span>
          {stats.nps ? <span>{Math.round(stats.nps / 1000)}k nps</span> : null}
        </div>
      </div>

      {/* Top Lines */}
      <div className="flex flex-col gap-1.5">
        {lines.length === 0 && (
          <div className="text-xs text-muted-foreground italic py-2 text-center">
            {isThinking ? 'Evaluating position with Stockfish…' : 'No engine lines available.'}
          </div>
        )}

        {lines.map((line, idx) => (
          <div
            key={idx}
            className="flex items-center gap-2 p-2 rounded-lg bg-secondary/40 hover:bg-secondary transition-colors text-xs cursor-pointer group"
            onClick={() => onApplyLineMove && onApplyLineMove(line.uci)}
          >
            {/* Rank badge */}
            <span className="font-bold text-[11px] text-muted-foreground w-4 text-center">
              #{line.rank}
            </span>

            {/* Evaluation */}
            <span
              className={`font-mono font-bold text-xs px-1.5 py-0.5 rounded ${
                line.evalString?.startsWith('+') || (line.mate && line.mate > 0)
                  ? 'bg-green-500/10 text-green-500'
                  : line.evalString?.startsWith('-') || (line.mate && line.mate < 0)
                  ? 'bg-red-500/10 text-red-500'
                  : 'bg-muted text-foreground'
              }`}
            >
              {line.evalString}
            </span>

            {/* Move / PV continuation */}
            <div className="flex-1 truncate font-mono text-foreground text-[11px]">
              <span className="font-bold text-primary mr-1.5">{line.san}</span>
              <span className="text-muted-foreground group-hover:text-foreground/80 transition-colors">
                {line.pvSan ? line.pvSan.split(' ').slice(1, 8).join(' ') : ''}
              </span>
            </div>

            <span className="text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
              Play →
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
