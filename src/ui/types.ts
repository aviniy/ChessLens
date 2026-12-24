import type { Square } from 'chess.js'
import type { Score } from '../engine/types'
import type { Grade, Phase } from '../review'

export type { Score, Grade, Phase }

export type Language = 'en' | 'ko'
export type Side = 'w' | 'b'
export type Promotion = 'q' | 'r' | 'b' | 'n'

export interface PlayerView {
  name: string
  rating?: number | string
}

export interface MoveView {
  ply: number
  number: number
  san: string
  side: Side
  grade?: Grade
}

export interface GameView {
  title?: string
  players: Record<Side, PlayerView>
  moves: MoveView[]
  result?: string
  opening?: { name: string; eco?: string }
  demo?: boolean
}

export interface VariationView {
  label: string
  moves: MoveView[]
  ply: number
}

export interface BoardView {
  fen: string
  lastMove?: string
  bestMove?: string
  grade?: Grade
  score?: Score
  variation?: VariationView
}

export interface EngineLineView {
  score?: Score
  san: string[]
  uci: string[]
}

export interface EngineView {
  status: 'idle' | 'running' | 'complete' | 'stopped' | 'error'
  error?: string
  depth: number
  multiPv: number
  completed?: number
  total?: number
  currentDepth?: number
  lines: EngineLineView[]
}

export interface CoachView {
  summary: string
  observations?: string[]
  lines?: Array<EngineLineView & { label: string; fromPly: number }>
  lossCp?: number
  chance?: { best: number; played: number }
}

export interface PlayerStatsView {
  accuracy: number | null
  averageCentipawnLoss: number | null
  counts: Partial<Record<Grade, number>>
}

export interface StatsView {
  players: Record<Side, PlayerStatsView>
  phases: Array<{
    phase: Phase
    w: number | null
    b: number | null
    details?: Record<Side, { moveCount: number; averageCentipawnLoss: number | null }>
  }>
  keyMoves: Array<MoveView & { lossCp?: number }>
  majorMistakes?: Array<MoveView & { lossCp?: number }>
}

export interface ChartPointView {
  ply: number
  score: Score
  label: string
  grade?: Grade
}

export interface LibraryGameView {
  id: string
  white: string
  black: string
  result?: string
  date?: string
}

export interface ChessLensViewProps {
  language: Language
  onLanguage: (language: Language) => void
  game: GameView | null
  board: BoardView
  variations?: Array<{ id: string; label: string }>
  ply: number
  engine: EngineView
  coach: CoachView | null
  stats: StatsView | null
  chart: ChartPointView[]
  recent: LibraryGameView[]
  archive: {
    games: LibraryGameView[]
    loading: boolean
    error?: string
    username?: string
    month?: string
    resolvedMonth?: string
  }
  importError?: string
  onImportPgn: (text: string) => Promise<boolean>
  onImportFen: (text: string) => Promise<boolean>
  onSearchArchive: (username: string, month?: string) => void
  onImportArchive: (id: string) => Promise<boolean>
  onOpenRecent: (id: string) => Promise<boolean>
  onOpenDemo: () => void
  onNavigate: (ply: number) => void
  onNavigateVariation: (ply: number) => void
  onExitVariation: () => void
  onOpenVariation?: (id: string) => void
  onMove: (from: Square, to: Square, promotion?: Promotion) => void
  onPlayLine: (moves: string[], fromPly?: number) => void
  onDepth: (depth: number) => void
  onMultiPv: (lines: number) => void
  onAnalyze: (scope: 'game' | 'position') => void
  onStop: () => void
}
