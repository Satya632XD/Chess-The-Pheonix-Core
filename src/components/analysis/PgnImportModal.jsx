// src/components/analysis/PgnImportModal.jsx
// Drag-and-Drop & Paste PGN Import Modal

import React, { useState } from 'react';
import { Chess } from 'chess.js';

const SAMPLE_PGNS = [
  {
    name: "Scholar's Mate",
    pgn: `[Event "Casual Game"]
[Site "Local"]
[Date "2026.01.01"]
[White "White Player"]
[Black "Black Player"]
[Result "1-0"]

1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0`,
  },
  {
    name: 'The Immortal Game (Anderssen vs Kieseritzky, 1851)',
    pgn: `[Event "London Casual"]
[Site "London"]
[Date "1851.06.21"]
[White "Adolf Anderssen"]
[Black "Lionel Kieseritzky"]
[Result "1-0"]

1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7# 1-0`,
  },
  {
    name: 'Opera Game (Morphy vs Duke of Brunswick, 1858)',
    pgn: `[Event "Paris Opera"]
[Site "Paris"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Duke of Brunswick and Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,
  },
];

export default function PgnImportModal({ isOpen, onClose, onImportPgn }) {
  const [pgnText, setPgnText] = useState('');
  const [error, setError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  if (!isOpen) return null;

  const handleProcessPgn = (rawText) => {
    try {
      const g = new Chess();
      g.loadPgn(rawText.trim());
      const history = g.history({ verbose: true });
      if (!history.length) {
        throw new Error('No valid moves found in PGN');
      }
      setError(null);
      onImportPgn(rawText.trim(), history);
      onClose();
    } catch (err) {
      setError(`Invalid PGN: ${err.message}`);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result;
      if (typeof content === 'string') {
        setPgnText(content);
        handleProcessPgn(content);
      }
    };
    reader.readAsText(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const content = evt.target?.result;
        if (typeof content === 'string') {
          setPgnText(content);
          handleProcessPgn(content);
        }
      };
      reader.readAsText(file);
    } else {
      const text = e.dataTransfer.getData('text');
      if (text) {
        setPgnText(text);
        handleProcessPgn(text);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/75 backdrop-blur-sm p-4">
      <div className="bg-card border border-border rounded-2xl w-full max-w-lg shadow-2xl p-5 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
            <span>📥</span> Import PGN for Analysis
          </h3>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground text-sm p-1 rounded-lg"
          >
            ✕
          </button>
        </div>

        {/* Drag & Drop Area */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-xl p-4 flex flex-col items-center justify-center text-center gap-1.5 transition ${
            isDragging ? 'border-primary bg-primary/10' : 'border-border bg-secondary/30'
          }`}
        >
          <span className="text-2xl">📄</span>
          <span className="text-xs font-semibold text-foreground">
            Drag & Drop .pgn file here
          </span>
          <span className="text-[10px] text-muted-foreground">or click below to upload</span>
          <label className="mt-1 cursor-pointer py-1 px-3 rounded-lg bg-secondary hover:bg-secondary/80 text-xs font-semibold transition border border-border">
            Browse File
            <input
              type="file"
              accept=".pgn,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        {/* Paste PGN Text Area */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted-foreground">Or Paste PGN Text:</span>
          <textarea
            rows={5}
            value={pgnText}
            onChange={(e) => setPgnText(e.target.value)}
            placeholder="[Event &quot;Game&quot;]&#10;1. e4 e5 2. Nf3 Nc6..."
            className="w-full p-3 rounded-xl bg-secondary border border-border font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-none"
          />
        </div>

        {error && <div className="text-xs text-red-500 font-semibold">{error}</div>}

        {/* Sample PGNs */}
        <div className="flex flex-col gap-1">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
            Or try a classic game:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_PGNS.map((s, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setPgnText(s.pgn);
                  handleProcessPgn(s.pgn);
                }}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-secondary hover:bg-secondary/80 text-foreground transition border border-border/50 truncate max-w-[200px]"
                title={s.name}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="flex justify-end gap-2 mt-2">
          <button
            onClick={onClose}
            className="py-2 px-4 rounded-xl bg-secondary hover:bg-secondary/80 text-xs font-semibold transition"
          >
            Cancel
          </button>
          <button
            onClick={() => handleProcessPgn(pgnText)}
            disabled={!pgnText.trim()}
            className="py-2 px-4 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 transition disabled:opacity-50"
          >
            Import & Review
          </button>
        </div>
      </div>
    </div>
  );
}
