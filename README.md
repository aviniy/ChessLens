# ChessLens

ChessLens는 종료된 체스 경기를 브라우저에서 복기하는 무료 오픈소스 분석기입니다. Stockfish 19로 착수를 분석하고, 평가 그래프와 코치 설명을 실제 엔진 결과에서 생성합니다.

[ChessLens 열기](https://aviniy.github.io/ChessLens/)

## 실행

Node.js 24 LTS와 npm이 필요합니다.

```sh
npm ci
npm run dev
```

터미널에 표시된 주소를 열고 예제 경기에서 **경기 리뷰**를 실행하거나 **경기 가져오기**를 선택하세요.

- PGN 파일을 선택하거나 기보를 붙여넣습니다. FEN으로 독립 분석 보드를 시작할 수도 있습니다.
- Chess.com 공개 기록은 사용자 이름과 선택한 달로 조회합니다. 달을 비우면 API에서 가장 최근 월을 찾습니다.
- 방향키 또는 기보를 사용해 착수를 이동합니다. 기물을 옮기거나 엔진 후보를 누르면 변형을 탐색할 수 있습니다.
- 분석 깊이와 후보 수를 선택한 후 경기 전체 또는 현재 포지션을 분석합니다. 중단 후 같은 설정으로 다시 실행하면 완료된 위치를 재사용합니다.
- **통계**에서 백·흑 정확도, 평균 센티폰 손실, 등급 집계, 구간별 결과와 전환점을 확인합니다.

PGN, FEN, 최근 기록 및 엔진 캐시는 브라우저 안에서 처리합니다. Chess.com 가져오기를 사용할 때만 공개 API에 요청합니다. 브라우저 설정에 따라 로컬 저장소가 제한되면 최근 기록과 캐시가 저장되지 않을 수 있습니다.

### Chess.com 조회가 차단될 때

1. **경기 가져오기 → Chess.com**에서 사용자 이름과 경기 월을 입력합니다. 검색 전에도 **PGN 다운로드** 링크가 표시됩니다. 최근 월 자동 조회가 차단됐다면 월을 직접 선택합니다.
2. **PGN 다운로드**로 [Chess.com 공식 월별 PGN](https://www.chess.com/news/view/published-data-api)을 엽니다. Chess.com이 새 탭에서 브라우저 확인을 요청할 수 있습니다. 이미 저장한 PGN도 사용할 수 있습니다.
3. ChessLens에서 **PGN 파일 선택**을 누릅니다. 여러 경기가 있으면 선수 이름, 날짜(`YYYY-MM-DD`), 첫 수 등으로 검색해 원하는 경기를 선택합니다. Crazyhouse처럼 지원하지 않는 변형 체스는 목록에서 비활성화됩니다. 한 경기만 있으면 기보를 확인하고 **경기 열기**를 누릅니다.
4. **경기 리뷰**를 실행합니다. 다른 경기를 보려면 **경기 가져오기 → PGN**을 다시 엽니다. 목록은 새로고침하거나 **목록 비우기**를 누를 때까지 탭 메모리에만 남고, 최근 기록에는 실제로 연 경기만 저장됩니다.

ChessLens는 자체 착수 판정과 정확도 공식을 사용합니다. 이론 수순과 코치가 보여 주는 추천 수순의 근거는 [착수 판정 문서](docs/review-method.md)에 있습니다. 모듈 구성과 데이터 흐름은 [아키텍처](docs/architecture.md)에 있습니다.

## 빌드와 테스트

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run preview
```

브라우저 테스트는 `dist`를 `/ChessLens/` 이하에서 정적으로 제공합니다. 격리 헤더 없이 Worker가 WASM을 다운로드하고, 실제 메이트 평가와 MultiPV, 분석 재시작, IndexedDB 캐시를 확인합니다. Chess.com의 성공 응답 테스트는 공개 API 형식의 고정 응답을 사용합니다. API가 접속 지역에서 요청을 거부하면 Chess.com에서 내려받은 PGN 파일로 같은 경기를 열 수 있습니다.

## GitHub Pages

1. 이 디렉터리를 저장소 루트로 사용합니다.
2. 저장소 **Settings → Pages → Build and deployment**에서 소스로 **GitHub Actions**를 선택합니다.
3. `main` 브랜치에서 워크플로를 실행합니다. 빌드와 Chromium 테스트를 통과하면 Pages에 배포하고 게시된 URL에서 WASM 분석을 다시 확인합니다. 이어서 Chess.com의 실제 공개 월별 기록에서 한 경기를 열어 첫 수 이후의 포지션을 분석합니다.

Chess.com이 러너에 HTTP 403과 Cloudflare 브라우저 인증 요청을 함께 보내면 워크플로가 월별 PGN 링크와 파일 선택 버튼을 확인하고 실시간 API 검사를 건너뛰었다는 경고를 남깁니다. 별도 테스트는 배포된 사이트에서 403 응답을 재현하고 여러 경기 중 선택한 기보를 실제 Stockfish로 분석합니다.

워크플로는 각 배포에 대응하는 소스 묶음을 같은 사이트에 게시합니다. 별도 정적 호스트에 배포할 때는 `npm run build`와 `npm run package:source`를 순서대로 실행한 후 `dist`를 올립니다. 정적 호스트는 `.wasm`에 `application/wasm`을 사용해야 합니다. 상대 URL로 빌드돼 저장소 하위 경로와 사이트 루트를 모두 지원합니다. [GitHub Pages 공식 가이드](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## English

ChessLens reviews completed standard chess games, imports PGN and FEN, and analyzes independent variations using a local Stockfish worker. Run `npm ci` and `npm run dev` with Node.js 24 LTS. Use **Review game** to score the sample or an imported game, or **Analyze position** for the current board. Use the language switch to choose English or Korean. The [architecture](docs/architecture.md) describes data flow and deployment.

If Chess.com blocks archive requests, go to **Import game → Chess.com**, enter a username and month, and select **Download PGN**. Use **Choose PGN file** to load the saved file. Filter by player, date, or opening moves and select a game. Reopen the PGN tab to pick another game from the same file before refreshing the page.

## 라이선스

ChessLens 소스는 GPL-3.0-or-later입니다. Chessground, Stockfish 및 기타 의존성의 저작권과 소스는 [서드파티 고지](THIRD-PARTY-NOTICES.md)에 있습니다. [라이선스 전문](LICENSE)
