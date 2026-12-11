import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';

const DEFAULT_ENGINE_PATH =
  process.env.ENGINE_PATH ||
  process.env.VITE_ENGINE_PATH ||
  'C:\\Users\\NVSR REDDY\\Downloads\\Satyas-Chess-Engine-master\\Satyas-Chess-Engine-master\\build\\bin\\caissa.exe';

class SatyaEngineBridge {
  constructor() {
    this.enginePath = DEFAULT_ENGINE_PATH;
    this.process = null;
    this.isReady = false;
    this.engineName = "Satya's Chess Engine";
    this.engineAuthor = "Nallamilli Sri Venkat Satya Reddy";
    this.lineBuffer = '';
    this.currentSearchResolve = null;
    this.currentSearchReject = null;
    this.searchTimeoutId = null;
    this.readyWaiters = [];
    this.lineListeners = [];
  }

  setEnginePath(newPath) {
    if (newPath && newPath !== this.enginePath) {
      this.enginePath = newPath;
      if (this.process) {
        this.quit();
      }
    }
  }

  getEnginePath() {
    return this.enginePath;
  }

  isProcessAlive() {
    return this.process !== null && !this.process.killed && this.process.exitCode === null;
  }

  async ensureReady() {
    if (this.isProcessAlive() && this.isReady) {
      return true;
    }
    return this.launch();
  }

  launch() {
    return new Promise((resolve, reject) => {
      try {
        if (this.isProcessAlive()) {
          this.quit();
        }

        if (!fs.existsSync(this.enginePath)) {
          const err = new Error(`Engine executable not found at path: ${this.enginePath}`);
          console.error('[SatyaEngineBridge]', err.message);
          return reject(err);
        }

        console.log(`[SatyaEngineBridge] Launching engine executable: ${this.enginePath}`);
        const engineDir = path.dirname(this.enginePath);

        this.process = spawn(this.enginePath, [], {
          cwd: engineDir,
          stdio: ['pipe', 'pipe', 'pipe'],
          windowsHide: true,
        });

        this.isReady = false;
        this.lineBuffer = '';

        this.process.stdout.on('data', (data) => {
          this.handleData(data.toString());
        });

        this.process.stderr.on('data', (data) => {
          console.warn('[SatyaEngineBridge STDERR]', data.toString().trim());
        });

        this.process.on('error', (err) => {
          console.error('[SatyaEngineBridge Process Error]', err);
          this.isReady = false;
          this.cleanupSearch(new Error(`Engine error: ${err.message}`));
          this.rejectReadyWaiters(err);
        });

        this.process.on('exit', (code, signal) => {
          console.log(`[SatyaEngineBridge] Process exited with code ${code}, signal ${signal}`);
          this.process = null;
          this.isReady = false;
          this.cleanupSearch(new Error('Engine process exited'));
          this.rejectReadyWaiters(new Error('Engine process exited'));
        });

        let uciOkReceived = false;
        let readyOkReceived = false;

        const initTimeout = setTimeout(() => {
          if (!this.isReady) {
            this.quit();
            reject(new Error('Engine initialization timed out waiting for uciok/readyok'));
          }
        }, 10000);

        const onLine = (line) => {
          if (line.startsWith('id name')) {
            this.engineName = line.replace('id name', '').trim();
          }
          if (line.startsWith('id author')) {
            this.engineAuthor = line.replace('id author', '').trim();
          }
          if (line === 'uciok') {
            uciOkReceived = true;
            this.send('isready');
          }
          if (line === 'readyok' && uciOkReceived) {
            readyOkReceived = true;
            this.isReady = true;
            clearTimeout(initTimeout);
            this.removeLineListener(onLine);
            console.log(`[SatyaEngineBridge] UCI handshake complete: ${this.engineName} by ${this.engineAuthor}`);
            resolve({
              name: this.engineName,
              author: this.engineAuthor,
              path: this.enginePath,
            });
          }
        };

        this.addLineListener(onLine);
        this.send('uci');

      } catch (err) {
        console.error('[SatyaEngineBridge Launch Failed]', err);
        reject(err);
      }
    });
  }

  handleData(text) {
    this.lineBuffer += text;
    const lines = this.lineBuffer.split(/\r?\n/);
    this.lineBuffer = lines.pop();

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      for (const listener of [...this.lineListeners]) {
        try {
          listener(line);
        } catch (e) {
          console.error('[SatyaEngineBridge Listener Error]', e);
        }
      }

      if (line === 'readyok' && this.readyWaiters.length > 0) {
        const waiters = this.readyWaiters;
        this.readyWaiters = [];
        for (const w of waiters) {
          try {
            w.resolve(true);
          } catch {}
        }
      }

      if (line.startsWith('bestmove')) {
        const parts = line.split(/\s+/);
        const bestMove = parts[1] !== '(none)' && parts[1] !== '0000' ? parts[1] : null;
        let ponderMove = null;
        const ponderIdx = parts.indexOf('ponder');
        if (ponderIdx !== -1 && parts[ponderIdx + 1]) {
          ponderMove = parts[ponderIdx + 1];
        }

        if (this.currentSearchResolve) {
          const resolve = this.currentSearchResolve;
          this.cleanupSearch();
          resolve({
            bestmove: bestMove,
            ponder: ponderMove,
            line: line,
          });
        }
      }
    }
  }

  addLineListener(fn) {
    this.lineListeners.push(fn);
  }

  removeLineListener(fn) {
    this.lineListeners = this.lineListeners.filter((l) => l !== fn);
  }

  rejectReadyWaiters(err) {
    const waiters = this.readyWaiters;
    this.readyWaiters = [];
    for (const w of waiters) {
      try {
        w.reject(err);
      } catch {}
    }
  }

  cleanupSearch(err = null) {
    if (this.searchTimeoutId) {
      clearTimeout(this.searchTimeoutId);
      this.searchTimeoutId = null;
    }
    if (err && this.currentSearchReject) {
      this.currentSearchReject(err);
    }
    this.currentSearchResolve = null;
    this.currentSearchReject = null;
  }

  send(cmd) {
    if (this.isProcessAlive() && this.process.stdin.writable) {
      this.process.stdin.write(cmd + '\n');
    }
  }

  async isReadyHandshake() {
    await this.ensureReady();
    return new Promise((resolve, reject) => {
      this.readyWaiters.push({ resolve, reject });
      this.send('isready');
      setTimeout(() => {
        const idx = this.readyWaiters.findIndex((w) => w.resolve === resolve);
        if (idx !== -1) {
          this.readyWaiters.splice(idx, 1);
          resolve(true);
        }
      }, 5000);
    });
  }

  async newGame() {
    await this.ensureReady();
    this.send('ucinewgame');
    return this.isReadyHandshake();
  }

  async getBestMove({ fen, movetime = 1000, depth = 12 }) {
    await this.ensureReady();

    this.stop();

    return new Promise((resolve, reject) => {
      this.currentSearchResolve = resolve;
      this.currentSearchReject = reject;

      const safeMoveTime = Math.max(50, Math.min(Number(movetime) || 1000, 30000));
      const safeDepth = Math.max(1, Math.min(Number(depth) || 12, 64));

      if (fen) {
        this.send(`position fen ${fen}`);
      } else {
        this.send('position startpos');
      }

      this.send(`go depth ${safeDepth} movetime ${safeMoveTime}`);

      this.searchTimeoutId = setTimeout(() => {
        console.warn('[SatyaEngineBridge] Move search timed out, sending stop...');
        this.send('stop');
        setTimeout(() => {
          if (this.currentSearchResolve) {
            const fallbackResolve = this.currentSearchResolve;
            this.cleanupSearch();
            fallbackResolve({ bestmove: null, timeout: true });
          }
        }, 1000);
      }, safeMoveTime + 4000);
    });
  }

  stop() {
    if (this.isProcessAlive()) {
      this.send('stop');
    }
    if (this.currentSearchResolve) {
      const resolve = this.currentSearchResolve;
      this.cleanupSearch();
      resolve({ bestmove: null, stopped: true });
    }
  }

  quit() {
    if (this.process) {
      try {
        this.send('quit');
      } catch {}

      const proc = this.process;
      this.process = null;
      this.isReady = false;

      setTimeout(() => {
        try {
          if (!proc.killed && proc.exitCode === null) {
            proc.kill('SIGKILL');
          }
        } catch {}
      }, 500);
    }
    this.cleanupSearch();
  }

  getStatus() {
    return {
      alive: this.isProcessAlive(),
      ready: this.isReady,
      engineName: this.engineName,
      author: this.engineAuthor,
      enginePath: this.enginePath,
      pid: this.process ? this.process.pid : null,
    };
  }
}

export const engineBridge = new SatyaEngineBridge();
export default engineBridge;
