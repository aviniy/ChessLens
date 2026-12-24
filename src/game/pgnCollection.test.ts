import { describe, expect, it } from 'vitest'
import { readPgn } from './game'
import { splitPgnCollection } from './pgnCollection'

const first = [
  '[Event "Live Chess"]',
  '[Site "Chess.com"]',
  '[Date "2024.05.01"]',
  '[White "Ada"]',
  '[Black "Lin"]',
  '[WhiteElo "1420"]',
  '[BlackElo "1391"]',
  '[Result "1-0"]',
  '[UTCTime "15:13:55"]',
  '[TimeControl "180+2"]',
  '',
  '1. e4 {[%clk 0:03:01]} 1... e5 {[%clk 0:02:59]} 2. Nf3 Nc6 1-0',
].join('\r\n')

const second = [
  '[Event "Live Chess"]',
  '[White "Lin"]',
  '[Black "Ada"]',
  '[Result "0-1"]',
  '[StartTime "16:14:21"]',
  '',
  '1.f3 e5 2.g4 Qh4# 0-1',
].join('\n')

describe('PGN collection index', () => {
  it('keeps the original Chess.com games in file order with separate clocks and ratings', () => {
    const entries = splitPgnCollection('\uFEFF' + first + '\r\n\r\n' + second + '\n')
    expect(entries).toHaveLength(2)
    expect(entries[0]).toMatchObject({
      id: '1', pgn: first, event: 'Live Chess', white: 'Ada', black: 'Lin', result: '1-0',
      date: '2024-05-01', time: '15:13:55', timeControl: '180+2',
      whiteRating: 1420, blackRating: 1391, preview: 'e4 e5 Nf3 Nc6',
    })
    expect(entries[1]).toMatchObject({
      id: '2', pgn: second, white: 'Lin', black: 'Ada', result: '0-1',
      time: '16:14:21', preview: 'f3 e5 g4 Qh4#',
    })
    expect(entries[1].whiteRating).toBeUndefined()
    expect(readPgn(entries[1].pgn).moves.at(-1)?.san).toBe('Qh4#')
  })

  it('keeps comment text and excludes annotations and side lines from the mainline preview', () => {
    const commented = [
      '[White "A"]',
      '[Black "B"]',
      '',
      '1. e4 $1 {0-1',
      '',
      '[Event "Comment"]',
      '1. d4} (1. d4 d5 (1... Nf6)) e5 ; 1-0 [Event "again"]',
      '2.Nf3$2 Nc6 3. Bb5 a6 4. Ba4 1/2-1/2 {agreed}',
    ].join('\n')
    const entries = splitPgnCollection(commented + '\n' + first)
    expect(entries).toHaveLength(2)
    expect(entries[0]).toMatchObject({ pgn: commented, result: '1/2-1/2', preview: 'e4 e5 Nf3 Nc6 Bb5 a6' })
  })

  it('recognizes games with no Event tag, headerless games and unknown results', () => {
    const entries = splitPgnCollection('1. d4 Nf6 1-0\n\n1.c4 e5 *\n[White "S"]\n[Black "?"]\n\n1. e4 e5')
    expect(entries.map((entry) => entry.preview)).toEqual(['d4 Nf6', 'c4 e5', 'e4 e5'])
    expect(entries[1].result).toBeUndefined()
    expect(entries[2]).toMatchObject({ white: 'S', black: '' })
  })

  it('leaves invalid moves for selected-game validation and recovers at the next header', () => {
    const entries = splitPgnCollection('[Event "Broken"]\n\n1. e4 e5 2. Qxh8\n\n' + second)
    expect(entries).toHaveLength(2)
    expect(() => readPgn(entries[0].pgn)).toThrow()
    expect(readPgn(entries[1].pgn).players.w.name).toBe('Lin')
  })

  it('still indexes the next game after unclosed comments', () => {
    const entries = splitPgnCollection('[Event "Broken"]\n\n1. e4 {unfinished {text\n\n' + second)
    expect(entries).toHaveLength(2)
    expect(entries[1].pgn).toBe(second)
  })

  it('applies the single-game size limit only to the selected game', () => {
    const batch = (first + '\n\n').repeat(4500)
    expect(batch.length).toBeGreaterThan(1_000_000)
    const entries = splitPgnCollection(batch)
    expect(entries).toHaveLength(4500)
    expect(readPgn(entries[4499].pgn).moves).toHaveLength(4)
  })

  it('handles empty files and ignores PGN escape lines', () => {
    expect(splitPgnCollection('\uFEFF \r\n\t')).toEqual([])
    expect(splitPgnCollection('% Exported games\n' + first)).toHaveLength(1)
  })

  it('flags unsupported variants while preserving the original game numbers', () => {
    const entries = splitPgnCollection('[Variant "Crazyhouse"]\n' + first + '\n\n[Variant "Standard"]\n' + second)
    expect(entries[0]).toMatchObject({ id: '1', unsupportedVariant: 'Crazyhouse' })
    expect(entries[1].unsupportedVariant).toBeUndefined()
    expect(entries[1].id).toBe('2')
    expect(readPgn(entries[1].pgn).players.b.name).toBe('Ada')
  })
})
