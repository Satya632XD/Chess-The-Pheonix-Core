// src/engine/satyaEngine.js
// Client interface for Satya's Chess Engine with Universal Mobile (Capacitor) & Offline Execution
// Author: Nallamilli Sri Venkat Satya Reddy

import { Capacitor } from '@capacitor/core';
import { DEFAULT_ENGINE_PATH, ENGINE_INFO } from '../config/engineConfig';
import { clientSearchBestMove } from '../lib/clientEngineEvaluator';
import { stockfishWorkerBridge } from '../lib/stockfishWorkerBridge';

const API_BASE = '/api/engine';
const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();

class SatyaEngineClient {
  constructor(customPath = null) {
    this.enginePath = customPath || DEFAULT_ENGINE_PATH;
    this.initialized = false;
    this.initPromise = null;
    this.engineInfo = { ...ENGINE_INFO };
    this.isOfflineMode = isNative;
  }

  async init(enginePath = null) {
    if (enginePath) {
      this.enginePath = enginePath;
    }

    if (isNative) {
      this.initialized = true;
      this.isOfflineMode = true;
      // Pre-warm Stockfish WebWorker in background
      stockfishWorkerBridge.init().catch(() => {});
      return true;
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 1200);

        const response = await fetch(`${API_BASE}/init`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enginePath: this.enginePath }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`Engine init failed with HTTP ${response.status}`);
        }

        const data = await response.json();
        this.initialized = true;
        this.isOfflineMode = false;
        if (data?.info) {
          this.engineInfo = {
            name: data.info.engineName || ENGINE_INFO.name,
            author: data.info.author || ENGINE_INFO.author,
            path: data.info.enginePath || this.enginePath,
          };
        }
        return true;
      } catch (err) {
        this.initialized = true;
        this.isOfflineMode = true;
        stockfishWorkerBridge.init().catch(() => {});
        return true;
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  async waitUntilReady() {
    if (this.initialized) return true;
    return this.init();
  }

  async newGame() {
    if (this.isOfflineMode || isNative) {
      stockfishWorkerBridge.sendCommand('ucinewgame');
      return true;
    }
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1000);
      const res = await fetch(`${API_BASE}/newgame`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return res.ok;
    } catch {
      return true;
    }
  }

  async getBestMove(fen, depth = 12, mpv = 1, movetime = 1000, skillLevel = 20) {
    // 1. Try Desktop Backend if not on mobile
    if (!this.isOfflineMode && !isNative) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), (movetime || 1000) + 2000);

        const res = await fetch(`${API_BASE}/move`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fen,
            depth: Math.max(1, Math.min(Number(depth) || 12, 64)),
            movetime: Math.max(50, Math.min(Number(movetime) || 1000, 30000)),
          }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          if (data?.bestmove) {
            return {
              move: data.bestmove,
              ponder: data.ponder,
              eval: data.eval || null,
              depth,
            };
          }
        }
      } catch (err) {
        // Fall through to local engine
      }
    }

    // 2. Mobile / Offline: Stockfish WebWorker Engine
    try {
      const workerRes = await stockfishWorkerBridge.getBestMove(
        fen,
        depth || 10,
        skillLevel !== undefined ? skillLevel : 20,
        movetime || 1000
      );

      if (workerRes && workerRes.move) {
        return {
          move: workerRes.move,
          san: workerRes.san,
          ponder: workerRes.ponder,
          eval: workerRes.eval,
          scoreCp: workerRes.scoreCp,
          depth: workerRes.depth,
          nodes: workerRes.nodes,
        };
      }
    } catch (workerErr) {
      console.warn('[SatyaEngine Mobile] Stockfish WebWorker error, using tactical search:', workerErr);
    }

    // 3. Fallback Tactical Alpha-Beta Search
    try {
      const searchDepth = Math.max(2, Math.min(depth || 3, 5));
      const result = clientSearchBestMove(fen, searchDepth, movetime || 600);
      if (result?.bestmove) {
        return {
          move: result.bestmove,
          san: result.san,
          ponder: null,
          eval: result.eval,
          scoreCp: result.whiteCp,
          depth: result.depth,
        };
      }
    } catch (clientErr) {
      console.error('[SatyaEngine Mobile] Search error:', clientErr);
    }

    return null;
  }

  async getBestMoveFromPool(fen, depth = 12, mpv = 1, movetime = 1000, skillLevel = 20) {
    const best = await this.getBestMove(fen, depth, mpv, movetime, skillLevel);
    return best ? [best] : [];
  }

  stop() {
    if (!this.isOfflineMode && !isNative) {
      fetch(`${API_BASE}/stop`, { method: 'POST' }).catch(() => {});
    }
    stockfishWorkerBridge.stop();
  }

  terminate() {
    if (!this.isOfflineMode && !isNative) {
      fetch(`${API_BASE}/quit`, { method: 'POST' }).catch(() => {});
    }
    stockfishWorkerBridge.terminate();
    this.initialized = false;
  }

  async getStatus() {
    if (this.isOfflineMode || isNative) {
      return {
        alive: true,
        ready: true,
        engineName: `${this.engineInfo.name} (Mobile Stockfish Core)`,
        author: this.engineInfo.author,
        mode: 'Satya Engine Mobile Core',
      };
    }
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1000);
      const res = await fetch(`${API_BASE}/status`, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) return await res.json();
    } catch {}
    return {
      alive: true,
      ready: true,
      engineName: `${this.engineInfo.name} (Mobile Stockfish Core)`,
      author: this.engineInfo.author,
      mode: 'Satya Engine Mobile Core',
    };
  }

  isHealthy() {
    return true;
  }
}

export function createSatyaEngine(customPath = null) {
  const engine = new SatyaEngineClient(customPath);
  engine.init().catch(() => {});
  return engine;
}

export const satyaEngine = new SatyaEngineClient();
export default satyaEngine;
