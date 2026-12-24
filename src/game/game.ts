import { Chess } from 'chess.js'
import type { Color, Move, PieceSymbol, Square } from 'chess.js'

export interface Player {
  name: string
  rating?: number
}

export interface GameMove {
  san: string
  uci: string
  fenBefore: string
  fenAfter: string
  color: Color
  number: number
}

export interface Game {
  kind: 'pgn' | 'fen'
  text: string
  initialFen: string
  moves: GameMove[]
  players: Record<Color, Player>
  title?: string
  date?: string
  result?: string
  opening?: { name: string; eco?: string }
}

export function gameMove(move: Move): GameMove {
  return {
    san: move.san,
    uci: move.lan,
    fenBefore: move.before,
    fenAfter: move.after,
    color: move.color,
    number: Number(move.before.split(' ')[5]),
  }
}

function tag(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed && trimmed !== '?' ? trimmed : undefined
}

function player(name: string | undefined, rating: string | undefined): Player {
  const elo = Number(rating)
  return { name: tag(name) ?? '', rating: Number.isInteger(elo) && elo > 0 ? elo : undefined }
}

export function isStandardVariant(value?: string): boolean {
  const variant = tag(value)?.toLowerCase()
  return !variant || variant === 'standard' || variant === 'chess'
}

export function readPgn(input: string): Game {
  const text = input.replace(/^\uFEFF/, '').trim()
  if (!text || text.length > 1_000_000) throw new Error('pgn-size')
  const chess = new Chess()
  chess.loadPgn(text)
  const headers = chess.getHeaders()
  if (!isStandardVariant(headers.Variant)) throw new Error('unsupported-variant')
  const moves = chess.history({ verbose: true }).map(gameMove)
  if (!moves.length) throw new Error('no-moves')
  const initialFen = readFen(moves[0].fenBefore).initialFen
  const opening = tag(headers.Opening)
  return {
    kind: 'pgn',
    text,
    initialFen,
    moves,
    title: tag(headers.Event),
    date: tag(headers.Date),
    result: headers.Result === '*' ? undefined : tag(headers.Result),
    players: { w: player(headers.White, headers.WhiteElo), b: player(headers.Black, headers.BlackElo) },
    opening: opening ? { name: opening, eco: tag(headers.ECO) } : undefined,
  }
}

export function readFen(input: string): Game {
  const text = input.trim().replace(/\s+/g, ' ')
  if (text.length > 160 || text.split(' ').length !== 6) throw new Error('invalid-fen')
  const chess = new Chess(text)
  const turn = chess.turn()
  const otherKing = chess.findPiece({ type: 'k', color: turn === 'w' ? 'b' : 'w' })[0]
  if (chess.isAttacked(otherKing, turn)) throw new Error('invalid-fen')
  return {
    kind: 'fen',
    text,
    initialFen: chess.fen(),
    moves: [],
    players: { w: { name: '' }, b: { name: '' } },
  }
}

export function moveFromBoard(fen: string, from: Square, to: Square, promotion?: PieceSymbol): GameMove | undefined {
  try {
    const chess = new Chess(fen)
    const move = chess.move({ from, to, promotion })
    return gameMove(move)
  } catch {
    return undefined
  }
}

export function replayUci(fen: string, uci: readonly string[]): Move[] | undefined {
  try {
    const chess = new Chess(fen)
    return uci.map((notation) => {
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(notation)) throw new Error('invalid-uci')
      const move = chess.move(notation, { strict: false })
      if (move.lan !== notation) throw new Error('invalid-uci')
      return move
    })
  } catch {
    return undefined
  }
}

export function replayLine(fen: string, uci: readonly string[]): GameMove[] | undefined {
  return replayUci(fen, uci)?.map(gameMove)
}

export function positionAt(game: Game, ply: number): string {
  return game.moves[ply - 1]?.fenAfter ?? game.initialFen
}
