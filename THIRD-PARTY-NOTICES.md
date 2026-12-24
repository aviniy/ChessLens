# ChessLens third-party notices

ChessLens is distributed under GPL-3.0-or-later, copyright yoon. Each dependency and asset retains its own license. The production build includes the full detected notices for dependencies compiled into the app in `licenses/DEPENDENCY-LICENSES.md`, the project’s GPL text in `licenses/LICENSE.txt`, and Stockfish’s GPL text beside its worker.

## Sources and licenses

| Component | Version or revision | License and upstream documentation |
| --- | --- | --- |
| React and React DOM | 19.3.1 | MIT · [Documentation](https://react.dev/versions) · [License](https://github.com/facebook/react/blob/main/LICENSE) |
| Chessground | 10.5.0 | GPL-3.0-or-later · [Source and documentation](https://github.com/lichess-org/chessground/tree/b4f605018e1043640c917e82a74b214cb58e4a05) |
| Chessground cburnett piece theme | Bundled with Chessground 10.5.0 | Chess piece artwork by Colin M. L. Burnett · Distributed here with Chessground under GPL-3.0-or-later · [Package asset source](https://github.com/lichess-org/chessground/blob/b4f605018e1043640c917e82a74b214cb58e4a05/assets/chessground.cburnett.css) |
| chess.js | 1.4.0 | BSD-2-Clause · [Documentation](https://jhlywa.github.io/chess.js/) · [License](https://github.com/jhlywa/chess.js/blob/master/LICENSE) |
| Stockfish.js and its Stockfish WASM build | 19.0.2 Lite single-threaded | GPL version 3 · [Release](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2) · [Corresponding source](https://github.com/nmrugg/stockfish.js/tree/6ab3d63f7fe06d609b113f1caff2eac039542843) · [Stockfish UCI documentation](https://official-stockfish.github.io/docs/stockfish-wiki/UCI-Protocol-and-Stockfish-Commands.html) |
| Chart.js | 4.6.3 | MIT · [Documentation](https://www.chartjs.org/docs/latest/) · [License](https://github.com/chartjs/Chart.js/blob/master/LICENSE.md) |
| Lucide | 1.96.0 | ISC, with an upstream MIT notice for Feather-derived icons · [Documentation](https://lucide.dev/guide/react) · [Licenses](https://lucide.dev/license) |
| Tailwind CSS and Tailwind Vite plugin | 4.3.5 | MIT · [Documentation](https://tailwindcss.com/docs/installation/using-vite) · [License](https://github.com/tailwindlabs/tailwindcss/blob/main/LICENSE) |
| Vite and React plugin | 8.4.5 and 6.4.0 | MIT · [Documentation](https://vite.dev/guide/) · [Vite license](https://github.com/vitejs/vite/blob/main/LICENSE) · [React plugin license](https://github.com/vitejs/vite-plugin-react/blob/main/LICENSE) |
| TypeScript | 7.1.2 | Apache-2.0 · [Documentation](https://www.typescriptlang.org/tsconfig/strict.html) · [License](https://github.com/microsoft/TypeScript/blob/main/LICENSE.txt) |
| Vitest | 5.1.2 | MIT · [Documentation](https://vitest.dev/guide/) · [License](https://github.com/vitest-dev/vitest/blob/main/LICENSE) |
| Playwright | 1.66.1 | Apache-2.0 · [Documentation](https://playwright.dev/docs/intro) · [License](https://github.com/microsoft/playwright/blob/main/LICENSE) |
| Lichess chess-openings | 48a8c0e733facfdc9a3723fe882e51ec28014074 | CC0-1.0 · [Dataset and license](https://github.com/lichess-org/chess-openings/tree/48a8c0e733facfdc9a3723fe882e51ec28014074) |

ChessLens embeds the unannotated game score of the 1858 Opera Game. The play was published in the 19th century. [Löwenthal, Morphy’s Games of Chess (1860)](https://classicchess.com/annotated/j-lowenthal-morphys-games-of-chess-1860/morphy-paul-vs-duke-of-brunswick-count-18581102/)

## Corresponding source on the published site

The download at `source/ChessLens-source.tar.gz` contains this application's source, lockfile and build and deployment scripts. The `vendor-source` directory in the archive contains the exact Chessground and Stockfish.js source releases and the Lite network `nn-61e7af4bb97d.nnue`. Stockfish.js includes its upstream C++ sources and build scripts. The Lite single-thread release is built upstream with Emscripten 6.0.9 using `npm run build-single-lite`. The upstream build reads the network from its `src` folder. Stockfish’s distribution files are copied from the pinned release without modifying their contents. [NNUE input](https://tests.stockfishchess.org/api/nn/nn-61e7af4bb97d.nnue)

ChessLens is an independent project unaffiliated with Chess.com. The Chess.com name identifies the external public archive service. [Published Data API](https://www.chess.com/news/view/published-data-api)
