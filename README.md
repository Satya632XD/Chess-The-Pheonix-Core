# Phoenix Chess (The Phoenix Core)

Modern cross-platform chess application featuring **Phoenix Core** special-rules mode, standard chess, local pass-and-play, online multiplayer matchmaking, Stockfish 18 game review & analysis, Opening Explorer, custom AI bots, and a 5-tier membership/voucher system.

## Tech Stack
- **Frontend:** React 18, Vite, Tailwind CSS, `chess.js`, `react-chessboard`
- **Engine & Analysis:** Stockfish (`stockfish` / `stockfish.js`) & custom Satya Chess Engine
- **Multiplayer:** `socket.io-client` connecting to [phoenix-chess-server](https://github.com/Satya632XD/phoenix-chess-server)
- **Desktop:** Electron + `electron-builder` (Windows NSIS & Portable)
- **Mobile:** Capacitor Android + `@capacitor-community/admob`

## Development
```bash
npm install
npm run dev
```

## Build
- **Web:** `npm run build`
- **Windows Desktop:** `npm run electron:build`
- **Android Sync:** `npm run cap:sync`
