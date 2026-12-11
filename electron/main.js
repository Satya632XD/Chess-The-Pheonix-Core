// electron/main.js
// Native Windows Desktop Runner for Phoenix Chess (ES Module)

import { app, BrowserWindow, shell } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import { Chess } from 'chess.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow = null;
let serverInstance = null;
const SERVER_PORT = 38888;

// Launch Embedded Local Express Server for Desktop Execution
async function startEmbeddedServer() {
  const serverApp = express();
  serverApp.use(cors());
  serverApp.use(express.json());

  // Serve compiled production web files
  const distPath = path.join(__dirname, '..', 'dist');
  serverApp.use(express.static(distPath));

  // Dynamic import of engine and analysis services
  try {
    const engineBridgeModule = await import('../satyaEngineBridge.js');
    const satyaBridge = engineBridgeModule.default || engineBridgeModule.engineBridge;

    const stockfishModule = await import('../stockfishAnalysisService.js');
    const stockfishService = stockfishModule.default || stockfishModule.analysisService;

    const openingsModule = await import('../src/lib/openingsData.js');
    const { identifyOpening } = openingsModule;

    // --- SATYA ENGINE ROUTES (VS BOT) ---
    serverApp.get('/api/engine/status', (req, res) => {
      res.json(satyaBridge.getStatus());
    });

    serverApp.post('/api/engine/init', async (req, res) => {
      try {
        if (req.body?.enginePath) satyaBridge.setEnginePath(req.body.enginePath);
        await satyaBridge.ensureReady();
        res.json({ success: true, info: satyaBridge.getStatus() });
      } catch (err) {
        res.status(500).json({ error: err.message });
      }
    });

    serverApp.post('/api/engine/newgame', async (req, res) => {
      try {
        await satyaBridge.newGame();
        res.json({ success: true });
      } catch (err) {
        res.status(500).json({ error: err.message });
      }
    });

    serverApp.post('/api/engine/move', async (req, res) => {
      try {
        const result = await satyaBridge.getBestMove({
          fen: req.body.fen,
          movetime: req.body.movetime,
          depth: req.body.depth,
        });
        res.json(result);
      } catch (err) {
        res.status(500).json({ error: err.message });
      }
    });

    serverApp.post('/api/engine/stop', (req, res) => {
      satyaBridge.stop();
      res.json({ success: true });
    });

    serverApp.post('/api/engine/quit', (req, res) => {
      satyaBridge.quit();
      res.json({ success: true });
    });

    // --- STOCKFISH ANALYSIS ROUTES ---
    serverApp.get('/analysis/status', (req, res) => {
      res.json(stockfishService.getStatus());
    });

    serverApp.post('/analysis/evaluate', async (req, res) => {
      try {
        const { fen, depth = 14, mpv = 3, movetime = null } = req.body;
        const result = await stockfishService.evaluatePosition(fen, depth, mpv, movetime);
        res.json(result);
      } catch (err) {
        res.status(500).json({ error: err.message });
      }
    });

    serverApp.post('/analysis/bestmove', async (req, res) => {
      try {
        const { fen, depth = 14, movetime = 1000 } = req.body;
        const result = await stockfishService.evaluatePosition(fen, depth, 1, movetime);
        res.json({
          bestMove: result.bestMove,
          bestSan: result.bestSan,
          evalScore: result.evalScore,
          evalLabel: result.evalLabel,
          lines: result.lines,
        });
      } catch (err) {
        res.status(500).json({ error: err.message });
      }
    });

    serverApp.post('/analysis/game-review', async (req, res) => {
      try {
        const { pgn, moves, depth = 12 } = req.body;
        const result = await stockfishService.reviewGame(pgn || moves, depth);
        res.json(result);
      } catch (err) {
        res.status(500).json({ error: err.message });
      }
    });

    serverApp.post('/analysis/import-pgn', async (req, res) => {
      try {
        const chess = new Chess();
        chess.loadPgn(req.body.pgn);
        const history = chess.history({ verbose: true });
        chess.reset();
        const fenHistory = [chess.fen()];
        for (const move of history) {
          chess.move(move);
          fenHistory.push(chess.fen());
        }
        const opening = identifyOpening(history.map((m) => m.san), chess.fen());
        res.json({
          success: true,
          headers: chess.header(),
          history: history.map((m) => m.san),
          verboseHistory: history,
          fenHistory,
          finalFen: chess.fen(),
          opening,
        });
      } catch (err) {
        res.status(400).json({ error: err.message });
      }
    });

    serverApp.post('/analysis/opening', (req, res) => {
      const opening = identifyOpening(req.body.moves || [], req.body.fen || '');
      res.json(opening);
    });

    serverApp.post('/analysis/custom-position', async (req, res) => {
      try {
        const testChess = new Chess();
        testChess.load(req.body.fen);
        const evalResult = await stockfishService.evaluatePosition(req.body.fen, 14, 3, 500);
        const opening = identifyOpening([], req.body.fen);
        res.json({
          valid: true,
          fen: req.body.fen,
          turn: testChess.turn(),
          inCheck: testChess.inCheck(),
          isGameOver: testChess.isGameOver(),
          evaluation: evalResult,
          opening,
        });
      } catch (err) {
        res.status(400).json({ error: err.message });
      }
    });

    // Fallback all other routes to index.html for SPA routing
    serverApp.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });

    return new Promise((resolve) => {
      serverInstance = serverApp.listen(SERVER_PORT, () => {
        console.log(`[Electron Server] Embedded server active on port ${SERVER_PORT}`);
        resolve(`http://localhost:${SERVER_PORT}`);
      });
    });

  } catch (err) {
    console.error('[Electron Server] Failed to initialize embedded services:', err);
    return `file://${path.join(__dirname, '..', 'dist', 'index.html')}`;
  }
}

function createWindow(startUrl) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 650,
    title: 'Phoenix Chess',
    backgroundColor: '#090d16',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  mainWindow.loadURL(startUrl);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  const startUrl = await startEmbeddedServer();
  createWindow(startUrl);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow(startUrl);
    }
  });
});

app.on('window-all-closed', () => {
  if (serverInstance) {
    serverInstance.close();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
