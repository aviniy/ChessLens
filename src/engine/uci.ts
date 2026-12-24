import type { EngineLine, Score } from './types'

export const UCI_MOVE = /^[a-h][1-8][a-h][1-8][qrbn]?$/

export function parseUciInfo(line: string, turn: 'w' | 'b'): EngineLine | null {
  if (!line.startsWith('info ') || /\b(?:lowerbound|upperbound)\b/.test(line)) return null

  const depthMatch = /\bdepth (\d+)\b/.exec(line)
  const scoreMatch = /\bscore (cp|mate) (-?\d+)\b/.exec(line)
  if (!depthMatch || !scoreMatch) return null

  const depth = Number(depthMatch[1])
  const multipv = Number(/\bmultipv (\d+)\b/.exec(line)?.[1] ?? 1)
  const pv = /\bpv (.+)$/.exec(line)?.[1]?.trim().split(/\s+/) ?? []
  if (pv.some((move) => !UCI_MOVE.test(move)) || (depth > 0 && pv.length === 0)) return null

  const rootValue = Number(scoreMatch[2])
  const whiteValue = rootValue === 0 || turn === 'w' ? rootValue : -rootValue
  let score: Score
  if (scoreMatch[1] === 'cp') score = { cp: whiteValue }
  else if (rootValue === 0) score = { mate: 0, winner: turn === 'w' ? 'b' : 'w' }
  else score = { mate: whiteValue }

  return { depth, multipv, score, pv }
}

export function parseBestMove(line: string): string | null | undefined {
  const move = /^bestmove (\S+)/.exec(line)?.[1]
  if (move === '0000' || move === '(none)') return null
  return move && UCI_MOVE.test(move) ? move : undefined
}
