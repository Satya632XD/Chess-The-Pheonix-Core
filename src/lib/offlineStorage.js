// src/lib/offlineStorage.js
// Complete Local Storage Manager for Offline Games & PGN Management

const STORAGE_KEY = 'phoenix_chess_saved_games';

export function getLocalGames() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('[OfflineStorage] Failed to read saved games:', err);
    return [];
  }
}

export function saveLocalGame({
  title,
  pgn,
  fen,
  whitePlayer = 'White',
  blackPlayer = 'Black',
  result = '*',
  mode = 'Pass & Play',
}) {
  try {
    const existing = getLocalGames();
    const newGame = {
      id: `game_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      title: title || `Game on ${new Date().toLocaleDateString()}`,
      pgn: pgn || '',
      fen: fen || '',
      whitePlayer,
      blackPlayer,
      result,
      mode,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const updated = [newGame, ...existing.slice(0, 49)]; // Store up to 50 local games
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return newGame;
  } catch (err) {
    console.error('[OfflineStorage] Failed to save game:', err);
    return null;
  }
}

export function deleteLocalGame(id) {
  try {
    const existing = getLocalGames();
    const filtered = existing.filter((g) => g.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    return true;
  } catch (err) {
    console.error('[OfflineStorage] Failed to delete game:', err);
    return false;
  }
}

export function exportPgnText(pgn, filename = 'game.pgn') {
  try {
    const blob = new Blob([pgn], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  } catch (err) {
    console.error('[OfflineStorage] Failed to export PGN:', err);
    return false;
  }
}

export async function copyPgnToClipboard(pgn) {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(pgn);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
