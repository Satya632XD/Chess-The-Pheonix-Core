// src/components/analysis/PositionEditor.jsx
// Interactive Custom Position Editor & FEN Builder

import React, { useState } from 'react';
import { Chess } from 'chess.js';

const PIECES = [
  { type: 'k', color: 'w', symbol: '♔', label: 'White King' },
  { type: 'q', color: 'w', symbol: '♕', label: 'White Queen' },
  { type: 'r', color: 'w', symbol: '♖', label: 'White Rook' },
  { type: 'b', color: 'w', symbol: '♗', label: 'White Bishop' },
  { type: 'n', color: 'w', symbol: '♘', label: 'White Knight' },
  { type: 'p', color: 'w', symbol: '♙', label: 'White Pawn' },
  { type: 'k', color: 'b', symbol: '♚', label: 'Black King' },
  { type: 'q', color: 'b', symbol: '♛', label: 'Black Queen' },
  { type: 'r', color: 'b', symbol: '♜', label: 'Black Rook' },
  { type: 'b', color: 'b', symbol: '♝', label: 'Black Bishop' },
  { type: 'n', color: 'b', symbol: '♞', label: 'Black Knight' },
  { type: 'p', color: 'b', symbol: '♟', label: 'Black Pawn' },
];

export default function PositionEditor({
  fen,
  onFenChange,
  onAnalyze,
}) {
  const [selectedPiece, setSelectedPiece] = useState('w-p');
  const [turn, setTurn] = useState('w');
  const [castling, setCastling] = useState({ K: true, Q: true, k: true, q: true });
  const [enPassant, setEnPassant] = useState('-');
  const [fenInput, setFenInput] = useState(fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  const [error, setError] = useState(null);

  const handleApplyFen = (newFen) => {
    try {
      const g = new Chess();
      g.load(newFen);
      setError(null);
      setFenInput(newFen);
      onFenChange(newFen);
    } catch (e) {
      setError('Invalid FEN format');
    }
  };

  const handleResetStart = () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    setFenInput(startFen);
    setError(null);
    onFenChange(startFen);
  };

  const handleClearBoard = () => {
    const emptyFen = '8/8/8/8/8/8/8/8 w - - 0 1';
    setFenInput(emptyFen);
    setError(null);
    onFenChange(emptyFen);
  };

  return (
    <div className="bg-card border border-border rounded-xl p-4 flex flex-col gap-3 shadow-sm">
      <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
        <span>🛠️</span> Position Editor & Custom FEN
      </h4>

      {/* Piece Palette */}
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold text-muted-foreground">Select Piece to Place:</span>
        <div className="grid grid-cols-7 gap-1 bg-secondary/40 p-2 rounded-xl border border-border/50">
          {PIECES.map((p) => {
            const id = `${p.color}-${p.type}`;
            const isSelected = selectedPiece === id;
            return (
              <button
                key={id}
                onClick={() => setSelectedPiece(id)}
                className={`text-xl p-1.5 rounded-lg flex items-center justify-center transition ${
                  isSelected ? 'bg-primary text-primary-foreground shadow' : 'hover:bg-secondary'
                }`}
                title={p.label}
              >
                {p.symbol}
              </button>
            );
          })}
          <button
            onClick={() => setSelectedPiece('trash')}
            className={`text-base p-1.5 rounded-lg flex items-center justify-center transition ${
              selectedPiece === 'trash' ? 'bg-red-500 text-white shadow' : 'hover:bg-secondary text-red-500'
            }`}
            title="Erase / Remove Piece"
          >
            🗑️
          </button>
        </div>
      </div>

      {/* FEN Input & Actions */}
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold text-muted-foreground">FEN String:</span>
        <div className="flex gap-2">
          <input
            type="text"
            value={fenInput}
            onChange={(e) => setFenInput(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl bg-secondary border border-border font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            placeholder="Paste or enter FEN..."
          />
          <button
            onClick={() => handleApplyFen(fenInput)}
            className="px-3 py-2 rounded-xl bg-secondary hover:bg-secondary/80 font-bold text-xs transition"
          >
            Load
          </button>
        </div>
        {error && <span className="text-xs text-red-500">{error}</span>}
      </div>

      {/* Control Buttons */}
      <div className="grid grid-cols-2 gap-2 mt-1">
        <button
          onClick={handleResetStart}
          className="py-2 px-3 rounded-xl bg-secondary hover:bg-secondary/80 font-semibold text-xs transition"
        >
          Reset Starting Position
        </button>
        <button
          onClick={handleClearBoard}
          className="py-2 px-3 rounded-xl bg-secondary hover:bg-secondary/80 font-semibold text-xs text-red-400 transition"
        >
          Clear Board
        </button>
      </div>

      <button
        onClick={() => onAnalyze(fenInput)}
        className="w-full py-2.5 px-4 rounded-xl bg-primary text-primary-foreground font-bold text-xs hover:opacity-90 transition shadow mt-1"
      >
        🔍 Analyze Custom Position
      </button>
    </div>
  );
}
