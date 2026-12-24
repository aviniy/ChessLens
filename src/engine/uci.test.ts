import { describe, expect, it } from 'vitest'
import { parseBestMove, parseUciInfo } from './uci'

describe('Stockfish UCI output', () => {
  it('normalizes centipawns to White and retains the ranked principal variation', () => {
    const message = 'info depth 14 seldepth 18 multipv 2 score cp 36 nodes 2000 pv e7e5 g1f3'
    expect(parseUciInfo(message, 'b')).toEqual({
      depth: 14,
      multipv: 2,
      score: { cp: -36 },
      pv: ['e7e5', 'g1f3'],
    })
  })

  it('distinguishes a forced mate for Black from a finished checkmate by White', () => {
    const forced = 'info depth 6 multipv 1 score mate 1 nodes 500 pv d8h4'
    expect(parseUciInfo(forced, 'b')?.score).toEqual({ mate: -1 })
    expect(parseUciInfo('info depth 0 score mate 0', 'b')).toEqual({
      depth: 0,
      multipv: 1,
      score: { mate: 0, winner: 'w' },
      pv: [],
    })
    expect(parseUciInfo('info depth 0 score mate 0', 'w')?.score).toEqual({ mate: 0, winner: 'b' })
    expect(parseUciInfo('info depth 0 score cp 0', 'b')?.score).toEqual({ cp: 0 })
  })

  it('ignores score bounds and malformed lines', () => {
    expect(parseUciInfo('info depth 10 score cp 300 lowerbound pv h7h8q', 'w')).toBeNull()
    expect(parseUciInfo('info depth 10 score cp 300 pv h9h8q', 'w')).toBeNull()
    expect(parseUciInfo('info depth 10 score cp 300', 'w')).toBeNull()
  })

  it('recognizes searches with no legal root move', () => {
    expect(parseBestMove('bestmove e7e8q ponder d4d5')).toBe('e7e8q')
    expect(parseBestMove('bestmove (none)')).toBeNull()
    expect(parseBestMove('bestmove 0000')).toBeNull()
    expect(parseBestMove('info string regardless')).toBeUndefined()
  })
})
