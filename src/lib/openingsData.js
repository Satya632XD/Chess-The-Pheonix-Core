// openingsData.js - Comprehensive ECO Chess Openings Theory Database

export const OPENINGS = [
  // ECO A: Flank Openings & Irregular
  { eco: 'A00', name: 'Polish Opening (Orangutan)', fen: 'rnbqkbnr/pppppppp/8/8/1P6/8/P1PPPPPP/RNBQKBNR b KQkq - 0 1', moves: ['b4'], stats: { w: 38, d: 28, b: 34 } },
  { eco: 'A00', name: 'Grob Opening', fen: 'rnbqkbnr/pppppppp/8/8/6P1/8/PPPPPP1P/RNBQKBNR b KQkq - 0 1', moves: ['g4'], stats: { w: 32, d: 24, b: 44 } },
  { eco: 'A00', name: 'Hungarian Opening', fen: 'rnbqkbnr/pppppppp/8/8/8/6P1/PPPPPP1P/RNBQKBNR b KQkq - 0 1', moves: ['g3'], stats: { w: 38, d: 34, b: 28 } },
  { eco: 'A00', name: "Bird's Opening", fen: 'rnbqkbnr/pppppppp/8/8/5P2/8/PPPPP1PP/RNBQKBNR b KQkq - 0 1', moves: ['f4'], stats: { w: 36, d: 30, b: 34 } },
  { eco: 'A01', name: 'Nimzowitsch-Larsen Attack', fen: 'rnbqkbnr/pppppppp/8/8/8/1P6/P1PPPPPP/RNBQKBNR b KQkq - 0 1', moves: ['b3'], stats: { w: 37, d: 33, b: 30 } },
  { eco: 'A04', name: 'Reti Opening', fen: 'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1', moves: ['Nf3'], stats: { w: 40, d: 35, b: 25 } },
  { eco: 'A05', name: "King's Indian Attack", fen: 'rnbqkb1r/pppppp1p/5np1/8/8/5NP1/PPPPPP1P/RNBQKB1R w KQkq - 1 2', moves: ['Nf3', 'Nf6', 'g3', 'g6'], stats: { w: 39, d: 34, b: 27 } },
  { eco: 'A10', name: 'English Opening', fen: 'rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b KQkq - 0 1', moves: ['c4'], stats: { w: 40, d: 36, b: 24 } },
  { eco: 'A20', name: 'English Opening: King\'s English Variation', fen: 'rnbqkbnr/pppp1ppp/8/4p3/2P5/8/PP1PPPPP/RNBQKBNR w KQkq - 0 2', moves: ['c4', 'e5'], stats: { w: 39, d: 36, b: 25 } },
  { eco: 'A40', name: "Queen's Pawn Opening", fen: 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1', moves: ['d4'], stats: { w: 41, d: 34, b: 25 } },
  { eco: 'A45', name: 'Trompowsky Attack', fen: 'rnbqkb1r/pppppppp/5n2/6B1/3P4/8/PPP1PPPP/RN1QKBNR b KQkq - 2 2', moves: ['d4', 'Nf6', 'Bg5'], stats: { w: 42, d: 30, b: 28 } },
  { eco: 'A46', name: 'Torre Attack', fen: 'rnbqkb1r/pppppppp/5n2/6B1/3P4/5N2/PPP1PPPP/RN1QKB1R b KQkq - 3 2', moves: ['d4', 'Nf6', 'Nf3', 'e6', 'Bg5'], stats: { w: 41, d: 33, b: 26 } },
  { eco: 'A48', name: 'London System', fen: 'rnbqkb1r/pppppppp/5n2/8/3P1B2/5N2/PPP1PPPP/RN1QKB1R b KQkq - 3 2', moves: ['d4', 'Nf6', 'Nf3', 'g6', 'Bf4'], stats: { w: 43, d: 32, b: 25 } },
  { eco: 'A51', name: 'Budapest Gambit', fen: 'rnbqkb1r/pppp1ppp/8/4p3/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 2', moves: ['d4', 'Nf6', 'c4', 'e5'], stats: { w: 44, d: 25, b: 31 } },
  { eco: 'A57', name: 'Benko Gambit', fen: 'rnbqkb1r/p2ppppp/5n2/1ppP4/2P5/8/PP2PPPP/RNBQKBNR w KQkq - 0 3', moves: ['d4', 'Nf6', 'c4', 'c5', 'd5', 'b5'], stats: { w: 42, d: 32, b: 26 } },
  { eco: 'A80', name: 'Dutch Defense', fen: 'rnbqkbnr/ppppp1pp/8/5p2/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2', moves: ['d4', 'f5'], stats: { w: 43, d: 29, b: 28 } },

  // ECO B: Semi-Open Games (other than French)
  { eco: 'B00', name: "King's Pawn Opening", fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', moves: ['e4'], stats: { w: 41, d: 33, b: 26 } },
  { eco: 'B00', name: 'Nimzowitsch Defense', fen: 'r1bqkbnr/pppppppp/2n5/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 1 2', moves: ['e4', 'Nc6'], stats: { w: 43, d: 28, b: 29 } },
  { eco: 'B01', name: 'Scandinavian Defense', fen: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', moves: ['e4', 'd5'], stats: { w: 43, d: 31, b: 26 } },
  { eco: 'B02', name: "Alekhine's Defense", fen: 'rnbqkb1r/pppppppp/5n2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 1 2', moves: ['e4', 'Nf6'], stats: { w: 44, d: 30, b: 26 } },
  { eco: 'B06', name: 'Modern Defense', fen: 'rnbqkbnr/pppppp1p/6p1/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', moves: ['e4', 'g6'], stats: { w: 44, d: 29, b: 27 } },
  { eco: 'B07', name: 'Pirc Defense', fen: 'rnbqkb1r/ppp1pppp/3p4/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', moves: ['e4', 'd6'], stats: { w: 43, d: 30, b: 27 } },
  { eco: 'B10', name: 'Caro-Kann Defense', fen: 'rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', moves: ['e4', 'c6'], stats: { w: 38, d: 38, b: 24 } },
  { eco: 'B12', name: 'Caro-Kann Defense: Advance Variation', fen: 'rnbqkbnr/pp2pppp/2p5/3pP3/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 3', moves: ['e4', 'c6', 'd4', 'd5', 'e5'], stats: { w: 42, d: 33, b: 25 } },
  { eco: 'B13', name: 'Caro-Kann Defense: Exchange Variation', fen: 'rnbqkbnr/pp2pppp/2P5/8/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 3', moves: ['e4', 'c6', 'd4', 'd5', 'exd5', 'cxd5'], stats: { w: 39, d: 37, b: 24 } },
  { eco: 'B20', name: 'Sicilian Defense', fen: 'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', moves: ['e4', 'c5'], stats: { w: 39, d: 32, b: 29 } },
  { eco: 'B21', name: 'Sicilian Defense: Smith-Morra / Grand Prix', fen: 'rnbqkbnr/pp1ppppp/8/2p5/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2', moves: ['e4', 'c5', 'd4'], stats: { w: 43, d: 28, b: 29 } },
  { eco: 'B22', name: 'Sicilian Defense: Alapin Variation', fen: 'rnbqkbnr/pp1ppppp/8/2p5/4P3/2P5/PP1P1PPP/RNBQKBNR b KQkq - 0 2', moves: ['e4', 'c5', 'c3'], stats: { w: 40, d: 35, b: 25 } },
  { eco: 'B23', name: 'Closed Sicilian', fen: 'r1bqkbnr/pp1ppppp/2n5/2p5/4P3/2N5/PPPP1PPP/R1BQKBNR w KQkq - 1 3', moves: ['e4', 'c5', 'Nc3'], stats: { w: 40, d: 33, b: 27 } },
  { eco: 'B30', name: 'Sicilian Defense: Old Sicilian', fen: 'r1bqkbnr/pp1ppppp/2n5/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', moves: ['e4', 'c5', 'Nf3', 'Nc6'], stats: { w: 39, d: 33, b: 28 } },
  { eco: 'B33', name: 'Sicilian Defense: Sveshnikov Variation', fen: 'r1bqkb1r/5ppp/p1np4/1p1NP3/4P3/8/PPP2PPP/R1BQKB1R w KQkq - 0 9', moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e5'], stats: { w: 38, d: 38, b: 24 } },
  { eco: 'B50', name: 'Sicilian Defense: Modern Open Lines', fen: 'rnbqkb1r/pp2pppp/3p4/8/3NP3/8/PPP2PPP/RNBQKB1R b KQkq - 0 4', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4'], stats: { w: 41, d: 32, b: 27 } },
  { eco: 'B70', name: 'Sicilian Defense: Dragon Variation', fen: 'rnbqkb1r/pp2pp1p/3p1np1/8/3NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 0 6', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'], stats: { w: 43, d: 29, b: 28 } },
  { eco: 'B90', name: 'Sicilian Defense: Najdorf Variation', fen: 'rnbqkb1r/1p2pppp/p2p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 0 6', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'], stats: { w: 40, d: 34, b: 26 } },

  // ECO C: Open Games (1.e4 e5) & French Defense
  { eco: 'C00', name: 'French Defense', fen: 'rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', moves: ['e4', 'e6'], stats: { w: 40, d: 34, b: 26 } },
  { eco: 'C02', name: 'French Defense: Advance Variation', fen: 'rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3', moves: ['e4', 'e6', 'd4', 'd5', 'e5'], stats: { w: 42, d: 32, b: 26 } },
  { eco: 'C10', name: 'French Defense: Paulsen / Rubinstein', fen: 'rnbqkbnr/ppp2ppp/4p3/8/3PN3/8/PPP2PPP/R1BQKBNR b KQkq - 0 4', moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'dxe4'], stats: { w: 41, d: 35, b: 24 } },
  { eco: 'C20', name: "King's Pawn Game: Open Game", fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', moves: ['e4', 'e5'], stats: { w: 40, d: 33, b: 27 } },
  { eco: 'C23', name: "Bishop's Opening", fen: 'rnbqkbnr/pppp1ppp/8/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR b KQkq - 1 2', moves: ['e4', 'e5', 'Bc4'], stats: { w: 41, d: 31, b: 28 } },
  { eco: 'C25', name: "Vienna Game", fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR w KQkq - 1 3', moves: ['e4', 'e5', 'Nc3'], stats: { w: 42, d: 31, b: 27 } },
  { eco: 'C30', name: "King's Gambit", fen: 'rnbqkbnr/pppp1ppp/8/4p3/4PP2/8/PPPP2PP/RNBQKBNR b KQkq - 0 2', moves: ['e4', 'e5', 'f4'], stats: { w: 41, d: 26, b: 33 } },
  { eco: 'C40', name: "King's Knight Opening", fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', moves: ['e4', 'e5', 'Nf3'], stats: { w: 41, d: 33, b: 26 } },
  { eco: 'C41', name: 'Philidor Defense', fen: 'rnbqkbnr/ppp2ppp/3p4/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3', moves: ['e4', 'e5', 'Nf3', 'd6'], stats: { w: 46, d: 29, b: 25 } },
  { eco: 'C42', name: 'Petrov Defense (Russian Game)', fen: 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', moves: ['e4', 'e5', 'Nf3', 'Nf6'], stats: { w: 37, d: 43, b: 20 } },
  { eco: 'C44', name: 'Scotch Game', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/3PP3/5N2/PPP2PPP/RNBQKB1R b KQkq - 0 3', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'], stats: { w: 42, d: 33, b: 25 } },
  { eco: 'C45', name: 'Scotch Game: Classical', fen: 'r1bqk1nr/pppp1ppp/2n5/2b5/3NP3/8/PPP2PPP/RNBQKB1R w KQkq - 1 5', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Bc5'], stats: { w: 40, d: 35, b: 25 } },
  { eco: 'C46', name: 'Three Knights Opening', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R b KQkq - 3 3', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3'], stats: { w: 41, d: 34, b: 25 } },
  { eco: 'C47', name: 'Four Knights Game', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 4 4', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3', 'Nf6'], stats: { w: 38, d: 41, b: 21 } },
  { eco: 'C50', name: 'Italian Game', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], stats: { w: 41, d: 34, b: 25 } },
  { eco: 'C51', name: 'Evans Gambit', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/1PB1P3/5N2/P1PP1PPP/RNBQK2R b KQkq - 0 4', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4'], stats: { w: 45, d: 25, b: 30 } },
  { eco: 'C53', name: 'Giuoco Piano', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R b KQkq - 0 4', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3'], stats: { w: 41, d: 35, b: 24 } },
  { eco: 'C55', name: 'Two Knights Defense', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'], stats: { w: 41, d: 32, b: 27 } },
  { eco: 'C60', name: 'Ruy Lopez (Spanish Opening)', fen: 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], stats: { w: 41, d: 36, b: 23 } },
  { eco: 'C65', name: 'Ruy Lopez: Berlin Defense', fen: 'r1bqkb1r/pppp1ppp/2n2n2/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'], stats: { w: 37, d: 45, b: 18 } },
  { eco: 'C78', name: 'Ruy Lopez: Closed Variation', fen: 'r1bqk2r/1pppbppp/p1n2n2/4p3/B3P3/5N2/PPPP1PPP/RNBQR1K1 b kq - 5 6', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'], stats: { w: 40, d: 40, b: 20 } },

  // ECO D: Closed Games & Semi-Closed (Queen's Gambit, Slav, etc.)
  { eco: 'D00', name: "Queen's Pawn: Mason / Chigorin", fen: 'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2', moves: ['d4', 'd5'], stats: { w: 40, d: 36, b: 24 } },
  { eco: 'D02', name: "Queen's Pawn Game: London System", fen: 'rnbqkbnr/ppp1pppp/8/3p4/3P1B2/5N2/PPP1PPPP/RN1QKB1R b KQkq - 2 2', moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'], stats: { w: 42, d: 35, b: 23 } },
  { eco: 'D06', name: "Queen's Gambit", fen: 'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq - 0 2', moves: ['d4', 'd5', 'c4'], stats: { w: 42, d: 35, b: 23 } },
  { eco: 'D10', name: 'Slav Defense', fen: 'rnbqkbnr/pp2pppp/2p5/3p4/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3', moves: ['d4', 'd5', 'c4', 'c6'], stats: { w: 39, d: 38, b: 23 } },
  { eco: 'D20', name: "Queen's Gambit Accepted", fen: 'rnbqkbnr/ppp1pppp/8/8/2pP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3', moves: ['d4', 'd5', 'c4', 'dxc4'], stats: { w: 42, d: 34, b: 24 } },
  { eco: 'D30', name: "Queen's Gambit Declined", fen: 'rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3', moves: ['d4', 'd5', 'c4', 'e6'], stats: { w: 40, d: 38, b: 22 } },
  { eco: 'D35', name: "Queen's Gambit Declined: Exchange Variation", fen: 'rnbqkb1r/ppp2ppp/4pn2/3P4/3P4/2N5/PP2PPPP/R1BQKBNR b KQkq - 0 4', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'cxd5', 'exd5'], stats: { w: 41, d: 38, b: 21 } },
  { eco: 'D43', name: 'Semi-Slav Defense', fen: 'rnbqkb1r/pp3ppp/2p1pn2/3p4/2PP4/2N2N2/PP2PPPP/R1BQKB1R w KQkq - 2 5', moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'e6'], stats: { w: 40, d: 38, b: 22 } },
  { eco: 'D80', name: 'Grünfeld Defense', fen: 'rnbqkb1r/ppp1pp1p/5np1/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR w KQkq - 0 4', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5'], stats: { w: 40, d: 36, b: 24 } },
  { eco: 'D85', name: 'Grünfeld Defense: Exchange Variation', fen: 'rnbqkb1r/ppp1pp1p/6p1/3n4/3P4/2N5/PP2PPPP/R1BQKBNR w KQkq - 0 5', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5', 'cxd5', 'Nxd5', 'e4', 'Nxc3', 'bxc3'], stats: { w: 42, d: 36, b: 22 } },

  // ECO E: Indian Defenses
  { eco: 'E00', name: 'Catalan Opening', fen: 'rnbqkb1r/pppp1ppp/4pn2/8/2PP4/6P1/PP2PP1P/RNBQKBNR b KQkq - 0 3', moves: ['d4', 'Nf6', 'c4', 'e6', 'g3'], stats: { w: 42, d: 38, b: 20 } },
  { eco: 'E12', name: "Queen's Indian Defense", fen: 'rnbqkb1r/p1pp1ppp/1p2pn2/8/2PP4/5N2/PP2PPPP/RNBQKB1R w KQkq - 0 4', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'b6'], stats: { w: 39, d: 43, b: 18 } },
  { eco: 'E20', name: 'Nimzo-Indian Defense', fen: 'rnbqk2r/pppp1ppp/4pn2/8/1bPP4/2N5/PP2PPPP/R1BQKBNR w KQkq - 2 4', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'], stats: { w: 38, d: 40, b: 22 } },
  { eco: 'E60', name: "King's Indian Defense", fen: 'rnbqkb1r/pppppp1p/5np1/8/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3', moves: ['d4', 'Nf6', 'c4', 'g6'], stats: { w: 42, d: 32, b: 26 } },
  { eco: 'E61', name: "King's Indian Defense: Classical Variation", fen: 'rnbq1rk1/ppp1ppbp/3p1np1/8/2PPP3/2N2N2/PP3PPP/R1BQKB1R w KQ - 1 6', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O'], stats: { w: 43, d: 33, b: 24 } },
];

/**
 * Identify opening by matching move sequence or FEN
 */
export function identifyOpening(moves = [], fen = '') {
  if (!moves || !moves.length) {
    return OPENINGS.find(o => o.eco === 'A00') || { eco: 'A00', name: 'Standard Starting Position', stats: { w: 38, d: 34, b: 28 } };
  }

  // First try exact FEN match (ignoring move counters)
  const normalizedFen = fen ? fen.split(' ').slice(0, 4).join(' ') : '';
  if (normalizedFen) {
    const match = OPENINGS.find(o => o.fen.split(' ').slice(0, 4).join(' ') === normalizedFen);
    if (match) return match;
  }

  // Match by move prefix
  const moveSanList = moves.map(m => typeof m === 'string' ? m : m.san || '');
  let bestMatch = null;
  let bestLength = 0;

  for (const opening of OPENINGS) {
    const opMoves = opening.moves;
    if (opMoves.length <= moveSanList.length) {
      let matches = true;
      for (let i = 0; i < opMoves.length; i++) {
        if (opMoves[i].replace(/[+#]/g, '') !== moveSanList[i].replace(/[+#]/g, '')) {
          matches = false;
          break;
        }
      }
      if (matches && opMoves.length > bestLength) {
        bestMatch = opening;
        bestLength = opMoves.length;
      }
    }
  }

  return bestMatch || {
    eco: 'Custom',
    name: 'Uncommon / Out of Book Variation',
    moves: [],
    stats: { w: 35, d: 30, b: 35 }
  };
}
