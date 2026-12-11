import React, { useEffect, useRef } from 'react';

export default function MoveHistory({ history = [], moves = [] }) {
  const bottomRef = useRef(null);
  const rawList = (Array.isArray(history) && history.length > 0) ? history : (Array.isArray(moves) ? moves : []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [rawList]);

  const pairs = [];
  for (let i = 0; i < rawList.length; i += 2) {
    const w = rawList[i];
    const b = rawList[i + 1];
    const whiteSan = typeof w === 'string' ? w : (w?.san || '');
    const blackSan = typeof b === 'string' ? b : (b?.san || '');
    pairs.push({ move: Math.floor(i / 2) + 1, whiteSan, blackSan });
  }

  return (
    <div className="h-full bg-card rounded-xl border border-border overflow-y-auto p-2">
      <div className="text-xs font-semibold text-muted-foreground mb-2 px-1">Move History</div>
      {pairs.length === 0 && (
        <div className="text-xs text-muted-foreground text-center mt-4">No moves yet</div>
      )}
      {pairs.map(({ move, whiteSan, blackSan }) => (
        <div key={move} className="flex items-center gap-1 px-1 py-0.5 rounded hover:bg-secondary/50 text-xs">
          <span className="text-muted-foreground w-5">{move}.</span>
          <span className="flex-1 text-foreground font-mono">{whiteSan}</span>
          <span className="flex-1 text-foreground font-mono">{blackSan}</span>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
