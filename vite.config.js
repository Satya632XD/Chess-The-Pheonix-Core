import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { Chess } from 'chess.js';
import engineBridge from './satyaEngineBridge.js';
import analysisService from './stockfishAnalysisService.js';
import { identifyOpening } from './src/lib/openingsData.js';

function chessBackendPlugin() {
  const handleRequest = async (req, res, next) => {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    const parseBody = () => {
      return new Promise((resolve) => {
        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });
        req.on('end', () => {
          try {
            resolve(JSON.parse(body || '{}'));
          } catch {
            resolve({});
          }
        });
      });
    };

    const json = (data, status = 200) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(data));
    };

    // -------------------------------------------------------------
    // SATYA'S CHESS ENGINE ROUTES (FOR VS BOT ONLY)
    // -------------------------------------------------------------
    if (pathname.startsWith('/api/engine')) {
      try {
        if (pathname === '/api/engine/status' || pathname === '/api/engine/health') {
          return json(engineBridge.getStatus());
        }

        if (pathname === '/api/engine/init' || pathname === '/api/engine/start') {
          const body = await parseBody();
          if (body.enginePath) {
            engineBridge.setEnginePath(body.enginePath);
          }
          await engineBridge.ensureReady();
          return json({ success: true, info: engineBridge.getStatus() });
        }

        if (pathname === '/api/engine/newgame') {
          await engineBridge.newGame();
          return json({ success: true });
        }

        if (pathname === '/api/engine/move') {
          const body = await parseBody();
          const result = await engineBridge.getBestMove({
            fen: body.fen,
            movetime: body.movetime,
            depth: body.depth,
          });
          return json(result);
        }

        if (pathname === '/api/engine/stop') {
          engineBridge.stop();
          return json({ success: true });
        }

        if (pathname === '/api/engine/quit') {
          engineBridge.quit();
          return json({ success: true });
        }

        return json({ error: 'Endpoint not found' }, 404);
      } catch (err) {
        console.error('[Engine API Middleware Error]', err);
        return json({ error: err.message || 'Internal engine error' }, 500);
      }
    }

    // -------------------------------------------------------------
    // STOCKFISH ANALYSIS ROUTES (FOR ANALYSIS MODE ONLY)
    // -------------------------------------------------------------
    if (pathname.startsWith('/analysis') || pathname.startsWith('/api/analysis')) {
      try {
        if (pathname.endsWith('/status')) {
          return json(analysisService.getStatus());
        }

        if (pathname.endsWith('/evaluate')) {
          const body = await parseBody();
          if (!body.fen) return json({ error: 'FEN is required' }, 400);
          const result = await analysisService.evaluatePosition(body.fen, body.depth || 14, body.mpv || 3, body.movetime || null);
          return json(result);
        }

        if (pathname.endsWith('/bestmove')) {
          const body = await parseBody();
          if (!body.fen) return json({ error: 'FEN is required' }, 400);
          const result = await analysisService.evaluatePosition(body.fen, body.depth || 14, 1, body.movetime || 1000);
          return json({
            bestMove: result.bestMove,
            bestSan: result.bestSan,
            evalScore: result.evalScore,
            evalLabel: result.evalLabel,
            lines: result.lines,
          });
        }

        if (pathname.endsWith('/game-review')) {
          const body = await parseBody();
          if (!body.pgn && (!body.moves || !body.moves.length)) {
            return json({ error: 'PGN or moves array is required' }, 400);
          }
          const result = await analysisService.reviewGame(body.pgn || body.moves, body.depth || 12);
          return json(result);
        }

        if (pathname.endsWith('/import-pgn')) {
          const body = await parseBody();
          if (!body.pgn) return json({ error: 'Valid PGN string is required' }, 400);
          const chess = new Chess();
          chess.loadPgn(body.pgn);
          const history = chess.history({ verbose: true });
          chess.reset();
          const fenHistory = [chess.fen()];
          for (const move of history) {
            chess.move(move);
            fenHistory.push(chess.fen());
          }
          const opening = identifyOpening(history.map(m => m.san), chess.fen());
          return json({
            success: true,
            headers: chess.header(),
            history: history.map(m => m.san),
            verboseHistory: history,
            fenHistory,
            finalFen: chess.fen(),
            opening,
          });
        }

        if (pathname.endsWith('/opening')) {
          const body = await parseBody();
          const opening = identifyOpening(body.moves || [], body.fen || '');
          return json(opening);
        }

        if (pathname.endsWith('/custom-position')) {
          const body = await parseBody();
          if (!body.fen) return json({ error: 'FEN string is required' }, 400);
          const testChess = new Chess();
          try {
            testChess.load(body.fen);
          } catch (e) {
            return json({ valid: false, error: 'Invalid FEN format or illegal board position' }, 400);
          }
          const evalResult = await analysisService.evaluatePosition(body.fen, 14, 3, 500);
          const opening = identifyOpening([], body.fen);
          return json({
            valid: true,
            fen: body.fen,
            turn: testChess.turn(),
            inCheck: testChess.inCheck(),
            isGameOver: testChess.isGameOver(),
            evaluation: evalResult,
            opening,
          });
        }

        return json({ error: 'Analysis endpoint not found' }, 404);
      } catch (err) {
        console.error('[Analysis API Middleware Error]', err);
        return json({ error: err.message || 'Internal analysis error' }, 500);
      }
    }

    return next();
  };

  return {
    name: 'phoenix-chess-backend-plugin',
    configureServer(server) {
      server.middlewares.use(handleRequest);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handleRequest);
    },
  };
}

export default defineConfig({
  plugins: [react(), chessBackendPlugin()],
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  build: {
    rollupOptions: {
      external: [],
    },
  },
});
