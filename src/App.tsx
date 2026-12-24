import { useEffect, useMemo, useRef, useState } from 'react'
import type { Square } from 'chess.js'
import { fetchArchive, latestArchiveMonth } from './data/chesscom'
import type { ArchiveGame } from './data/chesscom'
import { analysisCache, loadRecent, rememberGame } from './data/storage'
import type { RecentGame } from './data/storage'
import { StockfishEngine } from './engine/stockfish'
import type { PositionAnalysis } from './engine/types'
import { demoGame } from './game/demo'
import { moveFromBoard, positionAt, readFen, readPgn, replayLine } from './game/game'
import type { Game, GameMove } from './game/game'
import { coachText, loadOpeningBook, PHASES, reviewGame } from './review'
import type { OpeningBook } from './review'
import { ChessLensView } from './ui/ChessLensView'
import type { ChessLensViewProps, CoachView, EngineView, Language, MoveView, Promotion } from './ui/types'

interface Branch {
  id: string
  root: number
  moves: GameMove[]
}

interface BranchCursor {
  id: string
  ply: number
}

type JobState = Pick<EngineView, 'status' | 'total' | 'completed' | 'currentDepth'> & { error?: string }
type ArchiveState = Omit<ChessLensViewProps['archive'], 'games'> & { games: ArchiveGame[] }

const errors: Record<string, Record<Language, string>> = {
  'invalid-pgn': { en: 'This PGN could not be read. Check the headers and move notation.', ko: 'PGN을 읽을 수 없습니다. 태그와 착수 표기를 확인해 주세요.' },
  'pgn-size': { en: 'Enter a PGN of up to one million characters.', ko: '100만 자 이하의 PGN을 입력해 주세요.' },
  'unsupported-variant': { en: 'Import a standard chess game.', ko: '표준 체스 경기를 불러와 주세요.' },
  'no-moves': { en: 'The PGN contains no moves. Use FEN to load a single position.', ko: 'PGN에 착수가 없습니다. 단일 포지션은 FEN으로 불러오세요.' },
  'invalid-fen': { en: 'This FEN does not describe a valid board. Check all six fields.', ko: '올바른 FEN이 아닙니다. 여섯 필드를 모두 확인해 주세요.' },
  'archive-invalid-username': { en: 'Enter a Chess.com username.', ko: 'Chess.com 사용자 이름을 입력해 주세요.' },
  'archive-invalid-month': { en: 'Enter an archive month in YYYY-MM format.', ko: '조회할 달을 YYYY-MM 형식으로 입력해 주세요.' },
  'archive-not-found': { en: 'No public archive was found for that player or month.', ko: '해당 사용자 또는 월의 공개 기록을 찾을 수 없습니다.' },
  'archive-forbidden': { en: 'Chess.com blocked the request (403). You can still import a PGN.', ko: 'Chess.com이 조회 요청을 차단했습니다(403). PGN 파일로 경기를 불러올 수 있습니다.' },
  'archive-rate-limited': { en: 'Chess.com is limiting requests. Try again shortly.', ko: 'Chess.com 요청 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.' },
  'archive-request-failed': { en: 'The public archive could not be loaded. You can still import a PGN.', ko: '공개 기록을 불러올 수 없습니다. PGN을 직접 불러올 수 있습니다.' },
  'engine-failed': { en: 'Stockfish could not finish the analysis. Try restarting or reducing the depth.', ko: 'Stockfish가 분석을 완료하지 못했습니다. 다시 시작하거나 분석 깊이를 낮춰 보세요.' },
}

function errorCode(error: unknown, fallback: string) {
  return error instanceof Error && Object.hasOwn(errors, error.message) ? error.message : fallback
}

function initialLanguage(): Language {
  try {
    const preference = localStorage.getItem('chesslens.language')
    if (preference === 'ko' || preference === 'en') return preference
  } catch {
    // The browser locale remains available when storage is restricted.
  }
  return navigator.language.toLowerCase().startsWith('ko') ? 'ko' : 'en'
}

function moveView(move: GameMove, ply: number): MoveView {
  return { ply, san: move.san, number: move.number, side: move.color }
}

function positionKey(root: number, line: readonly GameMove[]) {
  return `${root}/${line.map((move) => move.uci).join(' ')}`
}

export function App() {
  const [language, setLanguage] = useState(initialLanguage)
  const [game, setGame] = useState(demoGame)
  const [ply, setPly] = useState(18)
  const [branches, setBranches] = useState<Branch[]>([])
  const [branchCursor, setBranchCursor] = useState<BranchCursor>()
  const [recent, setRecent] = useState<RecentGame[]>([])
  const [archive, setArchive] = useState<ArchiveState>({ games: [], loading: false })
  const [importError, setImportError] = useState<string>()
  const [depth, setDepth] = useState(10)
  const [multiPv, setMultiPv] = useState(3)
  const [job, setJob] = useState<JobState>({ status: 'idle' })
  const [positions, setPositions] = useState<Array<PositionAnalysis | undefined>>([])
  const [singlePositions, setSinglePositions] = useState<Record<string, PositionAnalysis>>({})
  const [openingBook, setOpeningBook] = useState<OpeningBook>()
  const [engine] = useState(() => new StockfishEngine(analysisCache))
  const engineJob = useRef<AbortController | undefined>(undefined)
  const archiveJob = useRef<AbortController | undefined>(undefined)
  const gameSearchOptions = useRef('')

  useEffect(() => {
    let active = true
    void loadRecent().then((entries) => { if (active) setRecent(entries) }).catch(() => undefined)
    void loadOpeningBook().then((book) => { if (active) setOpeningBook(book) }).catch(() => undefined)
    return () => {
      active = false
      engineJob.current?.abort()
      archiveJob.current?.abort()
      engine.dispose()
    }
  }, [engine])

  useEffect(() => {
    document.documentElement.lang = language
    try {
      localStorage.setItem('chesslens.language', language)
    } catch {
      // Language still applies to the current session.
    }
  }, [language])

  const review = useMemo(() => reviewGame(game, positions, { openingBook }), [game, openingBook, positions])
  const mainMoves = useMemo(() => game.moves.map((move, index) => ({
    ...moveView(move, index + 1), grade: review.moves[index]?.grade,
  })), [game, review.moves])
  const branch = branches.find((entry) => entry.id === branchCursor?.id)
  const variation = branch?.moves.slice(0, branchCursor?.ply) ?? []
  const root = branch?.root ?? ply
  const lastMove = variation.at(-1) ?? game.moves[root - 1]
  const fen = variation.at(-1)?.fenAfter ?? positionAt(game, root)
  const key = positionKey(root, variation)
  const position = singlePositions[key] ?? (variation.length ? undefined : positions[root])
  const score = position?.lines[0]?.score
  const selectedReview = branch ? undefined : review.moves[ply - 1]
  const localized = (code?: string) => code ? errors[code]?.[language] ?? code : undefined
  const label = (en: string, ko: string) => language === 'ko' ? ko : en
  const playerName = (name: string, side: 'w' | 'b') => name || (side === 'w' ? label('White', '백') : label('Black', '흑'))
  const players = {
    w: { ...game.players.w, name: playerName(game.players.w.name, 'w') },
    b: { ...game.players.b, name: playerName(game.players.b.name, 'b') },
  }
  const lines = useMemo(() => (position?.lines ?? []).flatMap((line) => {
    if (!line.pv.length) return []
    const played = replayLine(fen, line.pv)
    return played ? [{ score: line.score, uci: line.pv, san: played.map((move) => move.san) }] : []
  }), [fen, position])

  const coach: CoachView | null = selectedReview ? {
    summary: coachText(selectedReview.coach.observations[0], language),
    observations: selectedReview.coach.observations.slice(1).map((observation) => coachText(observation, language)),
    lossCp: selectedReview.lossCp,
    chance: { best: selectedReview.bestChance, played: selectedReview.playedChance },
    lines: selectedReview.coach.lines.map((line) => ({
      label: line.kind === 'best' ? label('Engine recommendation', '엔진 추천 수순') : label('Played continuation', '실전 착수 이후 수순'),
      fromPly: ply - 1,
      uci: line.moves.map((move) => move.uci),
      san: line.moves.map((move) => move.san),
    })),
  } : null

  function stop() {
    engineJob.current?.abort()
    engineJob.current = undefined
    engine.stop()
    setJob((current) => current.status === 'running' ? { ...current, status: 'stopped' } : current)
  }

  function openGame(next: Game, cursor = 0) {
    stop()
    gameSearchOptions.current = ''
    setGame(next)
    setPly(cursor)
    setBranches([])
    setBranchCursor(undefined)
    setPositions([])
    setSinglePositions({})
    setJob({ status: 'idle' })
    setImportError(undefined)
    if (next !== demoGame) void rememberGame(next).then(setRecent).catch(() => undefined)
  }

  function importGame(text: string, kind: 'pgn' | 'fen', item?: ArchiveGame): Promise<boolean> {
    try {
      const next = kind === 'pgn' ? readPgn(text) : readFen(text)
      if (item) {
        next.players = {
          w: { name: item.white, rating: item.whiteRating ?? next.players.w.rating },
          b: { name: item.black, rating: item.blackRating ?? next.players.b.rating },
        }
        next.date = item.date
      }
      openGame(next)
      return Promise.resolve(true)
    } catch (error) {
      setImportError(errorCode(error, kind === 'pgn' ? 'invalid-pgn' : 'invalid-fen'))
      return Promise.resolve(false)
    }
  }

  async function searchArchive(username: string, month?: string) {
    archiveJob.current?.abort()
    const controller = new AbortController()
    archiveJob.current = controller
    const { signal } = controller
    const query = { username, month }
    let resolvedMonth = month
    setArchive({ ...query, games: [], loading: true })
    try {
      if (!month) {
        resolvedMonth = await latestArchiveMonth(username, signal)
        if (signal.aborted) return
        setArchive({ ...query, resolvedMonth, games: [], loading: true })
      }
      const games = resolvedMonth ? await fetchArchive(username, resolvedMonth, signal) : []
      if (!signal.aborted) setArchive({ ...query, resolvedMonth, games, loading: false })
    } catch (error) {
      if (!signal.aborted) setArchive({
        ...query, resolvedMonth, games: [], loading: false, error: errorCode(error, 'archive-request-failed'),
      })
    }
  }

  function navigate(next: number) {
    setPly(Math.min(game.moves.length, Math.max(0, next)))
    setBranchCursor(undefined)
  }

  function selectBranch(id: string, cursor: number) {
    const selected = branches.find((entry) => entry.id === id)
    if (!selected) return
    setPly(selected.root)
    setBranchCursor({ id, ply: Math.min(selected.moves.length, Math.max(0, cursor)) })
  }

  function addBranch(start: number, moves: GameMove[], cursor: number, extend?: Branch) {
    if (extend) {
      setBranches((entries) => entries.map((entry) => entry.id === extend.id ? { ...entry, moves } : entry))
      setBranchCursor({ id: extend.id, ply: cursor })
      return
    }
    const identity = positionKey(start, moves)
    const existing = branches.find((entry) => positionKey(entry.root, entry.moves) === identity)
    const id = existing?.id ?? crypto.randomUUID()
    if (!existing) setBranches((entries) => [...entries, { id, root: start, moves }])
    setPly(start)
    setBranchCursor({ id, ply: cursor })
  }

  function playMove(from: Square, to: Square, promotion?: Promotion) {
    const move = moveFromBoard(fen, from, to, promotion)
    if (!move) return
    if (!branch && game.moves[ply]?.uci === move.uci) {
      navigate(ply + 1)
      return
    }
    if (branch?.moves[variation.length]?.uci === move.uci) {
      selectBranch(branch.id, variation.length + 1)
      return
    }
    const extend = branch?.moves.length === variation.length ? branch : undefined
    addBranch(root, [...variation, move], variation.length + 1, extend)
  }

  function playLine(uci: string[], fromPly?: number) {
    const start = fromPly ?? root
    const prefix = fromPly === undefined ? variation : []
    const next = replayLine(fromPly === undefined ? fen : positionAt(game, start), uci)
    if (next?.length) addBranch(start, [...prefix, ...next], prefix.length + 1)
  }

  async function analyze(scope: 'game' | 'position') {
    if (engineJob.current) return
    const isGame = scope === 'game' && game.moves.length > 0
    const total = isGame ? game.moves.length + 1 : 1
    const controller = new AbortController()
    engineJob.current = controller
    const active = () => engineJob.current === controller && !controller.signal.aborted
    setJob({ status: 'running', total, completed: 0, currentDepth: 0 })
    const settings = `${depth}:${multiPv}`
    const previous = isGame && gameSearchOptions.current === settings ? positions : []
    if (isGame) {
      gameSearchOptions.current = settings
      setPositions(previous)
      setSinglePositions({})
    }

    const history: string[] = isGame ? [] : [...game.moves.slice(0, root), ...variation].map((move) => move.uci)
    try {
      for (let index = 0; index < total; index++) {
        if (isGame && index > 0) history.push(game.moves[index - 1].uci)
        setJob({ status: 'running', total, completed: index, currentDepth: 0 })
        const result = previous[index] ?? await engine.analyze(isGame ? positionAt(game, index) : fen, {
          depth,
          multiPv,
          history: { initialFen: game.initialFen, moves: [...history] },
          signal: controller.signal,
          onDepth: (currentDepth) => {
            if (active()) setJob({ status: 'running', total, completed: index, currentDepth })
          },
        })
        if (!active()) return
        if (isGame) {
          setPositions((current) => {
            const updated = [...current]
            updated[index] = result
            return updated
          })
        } else {
          setSinglePositions((current) => ({ ...current, [key]: result }))
        }
        setJob({ status: 'running', total, completed: index + 1, currentDepth: result.depth })
      }
      setJob({ status: 'complete', total, completed: total, currentDepth: depth })
    } catch {
      if (active()) setJob({ status: 'error', total, error: 'engine-failed' })
    } finally {
      if (engineJob.current === controller) engineJob.current = undefined
    }
  }

  const reviewed = review.moves.some(Boolean)
  const chart = review.graph.flatMap((point) => {
    const pointScore = point.score ?? singlePositions[positionKey(point.ply, [])]?.lines[0]?.score
    const move = mainMoves[point.ply - 1]
    if (!pointScore) return []
    return [{
      ply: point.ply, score: pointScore, grade: move?.grade,
      label: move ? `${move.number}${move.side === 'w' ? '.' : '…'} ${move.san}` : label('Start', '시작'),
    }]
  })
  const branchLabel = (entry: Branch) => {
    const first = entry.moves[0]
    return `${first.number}${first.color === 'w' ? '.' : '…'} ${entry.moves.slice(0, 3).map((move) => move.san).join(' ')}`
  }
  const highlights = (items: typeof review.turningPoints) =>
    items.map(({ index, lossCp }) => ({ ...mainMoves[index], lossCp }))

  return <ChessLensView
    language={language}
    onLanguage={setLanguage}
    game={{
      title: game === demoGame ? label('The Opera Game', '오페라 게임') : game.title,
      players, moves: mainMoves, result: game.result, opening: review.opening ?? game.opening, demo: game === demoGame,
    }}
    ply={ply}
    board={{
      fen, score, lastMove: lastMove?.uci, bestMove: position?.bestMove ?? undefined, grade: selectedReview?.grade,
      variation: branch && branchCursor ? { label: branchLabel(branch), moves: branch.moves.map((move, index) => moveView(move, index + 1)), ply: branchCursor.ply } : undefined,
    }}
    variations={branches.map((entry) => ({ id: entry.id, label: branchLabel(entry) }))}
    engine={{ ...job, error: localized(job.error), depth, multiPv, lines }}
    coach={coach}
    stats={reviewed ? {
      players: review.players,
      phases: PHASES.map((phase) => ({
        phase,
        w: review.players.w.phases[phase].accuracy,
        b: review.players.b.phases[phase].accuracy,
        details: { w: review.players.w.phases[phase], b: review.players.b.phases[phase] },
      })),
      keyMoves: highlights(review.turningPoints),
      majorMistakes: highlights(review.majorMistakes),
    } : null}
    chart={chart}
    recent={recent.map(({ id, game: item }) => ({
      id, white: playerName(item.players.w.name, 'w'), black: playerName(item.players.b.name, 'b'), result: item.result, date: item.date,
    }))}
    archive={{ ...archive, error: localized(archive.error) }}
    importError={localized(importError)}
    onImportPgn={(text) => importGame(text, 'pgn')}
    onImportFen={(text) => importGame(text, 'fen')}
    onSearchArchive={searchArchive}
    onImportArchive={(id) => {
      const item = archive.games.find((entry) => entry.id === id)
      return item ? importGame(item.pgn, 'pgn', item) : Promise.resolve(false)
    }}
    onOpenRecent={(id) => {
      const item = recent.find((entry) => entry.id === id)
      if (item) openGame(item.game)
      return Promise.resolve(!!item)
    }}
    onOpenDemo={() => openGame(demoGame, 18)}
    onNavigate={navigate}
    onNavigateVariation={(next) => { if (branch) selectBranch(branch.id, next) }}
    onExitVariation={() => setBranchCursor(undefined)}
    onOpenVariation={(id) => selectBranch(id, branches.find((entry) => entry.id === id)?.moves.length ?? 0)}
    onMove={playMove}
    onPlayLine={playLine}
    onDepth={setDepth}
    onMultiPv={setMultiPv}
    onAnalyze={(scope) => void analyze(scope)}
    onStop={stop}
  />
}
