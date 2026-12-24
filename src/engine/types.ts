export type Score = { cp: number } | { mate: number; winner?: 'w' | 'b' }

export interface EngineLine {
  depth: number
  multipv: number
  score: Score
  pv: string[]
}

export interface PositionAnalysis {
  fen: string
  lines: EngineLine[]
  depth: number
  bestMove: string | null
}

export interface EngineOptions {
  depth: number
  multiPv: number
  history?: { initialFen: string; moves: readonly string[] }
  signal?: AbortSignal
  onDepth?: (depth: number) => void
}

export interface PositionAnalysisCache {
  get(key: string): Promise<PositionAnalysis | undefined>
  put(key: string, analysis: PositionAnalysis): Promise<void>
}
