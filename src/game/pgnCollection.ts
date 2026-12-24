import { isStandardVariant } from './game'

export interface PgnEntry {
  id: string
  pgn: string
  white: string
  black: string
  whiteRating?: number
  blackRating?: number
  date?: string
  time?: string
  timeControl?: string
  result?: string
  event?: string
  preview?: string
  unsupportedVariant?: string
}

const results = new Set(['1-0', '0-1', '1/2-1/2', '*'])

function rating(value?: string) {
  const number = Number(value)
  return Number.isInteger(number) && number > 0 ? number : undefined
}

// Index the collection without constructing chess boards. Only the selected PGN goes to readPgn.
export function splitPgnCollection(input: string): PgnEntry[] {
  const games: PgnEntry[] = []
  const headers = new Map<string, string>()
  const preview: string[] = []
  let start: number | undefined
  let movetext = false
  let variationDepth = 0
  let marker: string | undefined

  function finish(end: number) {
    if (start === undefined) return
    const date = headers.get('UTCDate') ?? headers.get('Date')
    const result = marker ?? headers.get('Result')
    const variant = headers.get('Variant')
    games.push({
      id: String(games.length + 1),
      pgn: input.slice(start, end).trim(),
      white: headers.get('White') ?? '',
      black: headers.get('Black') ?? '',
      whiteRating: rating(headers.get('WhiteElo')),
      blackRating: rating(headers.get('BlackElo')),
      date: date?.replace(/^(\d{4})\.(\d{2})\.(\d{2})$/, '$1-$2-$3'),
      time: headers.get('UTCTime') ?? headers.get('StartTime') ?? headers.get('Time'),
      timeControl: headers.get('TimeControl'),
      result: result === '*' ? undefined : result,
      event: headers.get('Event'),
      unsupportedVariant: isStandardVariant(variant) ? undefined : variant,
      preview: preview.join(' ') || undefined,
    })
    start = undefined
    headers.clear()
    preview.length = 0
    movetext = false
    variationDepth = 0
    marker = undefined
  }

  // Consume whole tags and comments to avoid confusing their contents with new games.
  const tokens = /^%[^\r\n]*|;[^\r\n]*|\[\s*(\w+)\s+"((?:[^"\\\r\n]|\\.)*)"\s*\]|[^\s()[\]{};]+|\S/gm
  const lastBrace = input.lastIndexOf('}')
  let match: RegExpExecArray | null
  while ((match = tokens.exec(input))) {
    const [token, tag, raw] = match
    if (token.startsWith(';') || token.startsWith('%')) continue
    if (token === '{') {
      // Never rescan the entire remainder for each unclosed brace in a malformed file.
      if (match.index < lastBrace) tokens.lastIndex = input.indexOf('}', tokens.lastIndex) + 1
      continue
    }
    // A new header also recovers after an incomplete movetext missing its result.
    if (marker || (tag && (movetext || headers.has(tag)))) finish(match.index)
    start ??= match.index
    if (tag) {
      const value = raw.trim().replace(/\\(["\\])/g, '$1')
      if (value && value !== '?') headers.set(tag, value)
      continue
    }
    movetext = true
    if (token === '(') variationDepth++
    if (token === ')') variationDepth = Math.max(0, variationDepth - 1)
    if (variationDepth || token === ')') continue
    if (results.has(token)) {
      marker = token
    } else if (preview.length < 6) {
      const move = token.replace(/^\d+\.+/, '').replace(/\$\d+$/, '')
      if (move.length <= 12 && /^[a-hKQRBNO0]/.test(move)) preview.push(move)
    }
  }
  finish(input.length)
  return games
}
