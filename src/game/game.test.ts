import { Chess, DEFAULT_POSITION } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { demoGame } from './demo'
import { readFen, readPgn, moveFromBoard, positionAt, replayLine } from './game'

describe('chess input', () => {
  it('parses the game score and preserves historical move numbering', () => {
    expect(demoGame.moves).toHaveLength(33)
    expect(demoGame.moves[32]).toMatchObject({ number: 17, color: 'w', san: 'Rd8#', uci: 'd1d8' })
    expect(new Chess(positionAt(demoGame, 33)).isCheckmate()).toBe(true)
    const blackStart = readPgn('[SetUp "1"]\n[FEN "7k/8/8/8/8/8/8/K7 b - - 0 42"]\n\n42... Kh7 *')
    expect(blackStart.moves[0]).toMatchObject({ number: 42, color: 'b', san: 'Kh7' })
  })

  it('rejects illegal games, unsupported variants and invalid boards', () => {
    expect(() => readPgn('1. e4 e5 2. Qxh8')).toThrow()
    expect(() => readPgn('[Variant "Chess960"]\n\n1. e4 *')).toThrow('unsupported-variant')
    expect(() => readPgn('[White "Empty"]')).toThrow()
    expect(() => readFen('8/8/8/8/8/8/8/8 w - - 0 1')).toThrow()
    expect(() => readFen('4k3/8/4R3/8/8/8/8/K7 w - - 0 1')).toThrow()
  })

  it('validates entire UCI variations including promotion', () => {
    expect(replayLine(DEFAULT_POSITION, ['e2e4', 'c7c5'])?.map((move) => move.san)).toEqual(['e4', 'c5'])
    expect(replayLine(DEFAULT_POSITION, ['e2e4', 'e7e4'])).toBeUndefined()
    expect(moveFromBoard(DEFAULT_POSITION, 'e2', 'e5')).toBeUndefined()
    expect(replayLine('7k/P7/8/8/8/8/8/K7 w - - 0 1', ['a7a8n'])?.[0].san).toBe('a8=N')
  })
})
