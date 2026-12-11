// src/engine/engineManager.js
// Engine Manager for Satya's Chess Engine

import { satyaEngine, createSatyaEngine } from './satyaEngine.js';

let activeEngine = satyaEngine;

export function initEngine(customPath = null) {
  if (customPath) {
    activeEngine = createSatyaEngine(customPath);
  } else if (!activeEngine) {
    activeEngine = satyaEngine;
  }
  return activeEngine.init();
}

function getThinkTime(depth) {
  const depthMap = {
    8: 300,
    10: 500,
    12: 800,
    14: 900,
    16: 1500,
    18: 2000,
    20: 2500,
    22: 3500,
    24: 5000,
  };
  return depthMap[depth] || (300 + depth * 100);
}

export async function getBestMoveFromPool(fen, depth = 12, mpv = 1, movetime = null) {
  const calcTime = movetime || getThinkTime(depth);
  const result = await activeEngine.getBestMove(fen, depth, mpv, calcTime);
  return result ? [result] : [];
}

export async function getBestMove(fen, depth = 12, mpv = 1, movetime = null) {
  const calcTime = movetime || getThinkTime(depth);
  return await activeEngine.getBestMove(fen, depth, mpv, calcTime);
}

export function stopEngine() {
  activeEngine?.stop();
}

export function newGame() {
  return activeEngine?.newGame();
}

export function destroyEngine() {
  stopEngine();
  activeEngine?.terminate();
}

export function getEngineInstance() {
  return activeEngine;
}
