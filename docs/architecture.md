# ChessLens architecture

ChessLens 1.0 is a static application. React renders the review workspace. Vite bundles the site with relative URLs, and the browser loads a single-thread Stockfish WASM worker from the same directory as the deployed site. IndexedDB belongs to the site origin.

| Module | Responsibility |
| --- | --- |
| `src/game` | PGN and FEN validation, canonical mainline, move numbering, sample game, and legal variation replay |
| `src/engine` | UCI transport, White-relative scores, search lifecycle, progress, cache identity |
| `src/review` | Move classification, opening lookup, statistics, and a replaceable rule-based coach |
| `src/data` | IndexedDB persistence and Chess.com monthly archive access |
| `src/ui` | Localized Chessground, Chart.js, controls, review, coach, and import views |
| `src/App.tsx` | Workspace state, mainline cursor, variation tree, and analysis job orchestration |

## Implementation sequence

1. Scaffold React, TypeScript, Tailwind and the accessible Chessground workspace.
2. Parse PGN and FEN with chess.js. Validate every variation move against its parent position.
3. Connect the UCI worker, then verify actual WASM analysis, cancellation and cached results.
4. Classify completed engine positions and expose partial review as results arrive.
5. Derive player and phase statistics, and connect the chart to the move cursor.
6. Import completed standard games from a published Chess.com monthly archive.
7. Recognize tactical patterns and verify engine lines by replaying them with chess.js.
8. Check production output on a nested static path and automate the same validation before Pages deployment.

## Data flow

The importer produces one game with an initial FEN and an ordered array of moves. Mainline index zero denotes the initial board. Every subsequent index denotes the board after that many plies. A variation branches from a mainline position or another variation. Game review uses only the mainline. The engine can analyze any selected position.

The app sends each position and its available UCI history to Stockfish. A game review searches positions sequentially and publishes each completed result. The cache distinguishes the engine build, search options, FEN and move history. Interrupted results are discarded. ChessLens keeps recent imports separate from cached analysis so a recent entry can reopen even if the browser has cleared the engine cache.

Chess.com imports read public monthly archives on demand. PGN and FEN input, game review, and the rule-based coach stay in the browser.

The archive query tracks the requested month and the most recent month resolved by the API separately. A validated player name and either month are enough to build a direct link to the Chess.com monthly PGN endpoint. The browser opens the link in a new tab so cross-origin fetch failures do not disable downloads.

`splitPgnCollection` indexes headers, results and the first six half-moves in file order without replaying every game. The picker searches that in-memory index and initially renders 50 entries. Choosing a game sends only its PGN to `readPgn` for size, variant and legality checks. An invalid entry leaves the picker open. Only games opened successfully enter the recent-games store.
