const archiveBase = 'https://api.chess.com/pub/player/'
const standardResults = new Set(['1-0', '0-1', '1/2-1/2'])
const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/

export interface ArchiveGame {
  id: string
  white: string
  black: string
  whiteRating?: number
  blackRating?: number
  result: string
  date: string
  pgn: string
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : undefined
}

function parseGame(item: unknown): (ArchiveGame & { end: number }) | undefined {
  const game = record(item)
  if (!game || game.rules !== 'chess' || typeof game.url !== 'string' || typeof game.pgn !== 'string') return
  const end = game.end_time
  if (typeof end !== 'number' || !Number.isFinite(end) || end <= 0 || end > Date.now() / 1000) return
  const result = game.pgn.match(/^\[Result "([^"]+)"\]/m)?.[1]
  const white = record(game.white)
  const black = record(game.black)
  if (!result || !standardResults.has(result) || typeof white?.username !== 'string' || typeof black?.username !== 'string') return
  return {
    id: game.url, white: white.username, black: black.username, pgn: game.pgn, result, end,
    whiteRating: typeof white.rating === 'number' ? white.rating : undefined,
    blackRating: typeof black.rating === 'number' ? black.rating : undefined,
    date: new Date(end * 1000).toISOString().slice(0, 10),
  }
}

async function json(url: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
  const response = await fetch(url, { signal, credentials: 'omit' })
  if (response.status === 404) throw new Error('archive-not-found')
  if (response.status === 429) throw new Error('archive-rate-limited')
  if (!response.ok) throw new Error('archive-request-failed')
  const value = record(await response.json())
  if (!value) throw new Error('archive-request-failed')
  return value
}

export async function fetchArchive(username: string, month?: string, signal?: AbortSignal): Promise<ArchiveGame[]> {
  const name = username.trim().toLowerCase()
  if (!/^[a-z0-9_-]{1,40}$/.test(name)) throw new Error('archive-invalid-username')
  const base = `${archiveBase}${name}/games/`
  let selected = month
  if (selected && !monthPattern.test(selected)) throw new Error('archive-invalid-month')
  if (!selected) {
    const { archives } = await json(`${base}archives`, signal)
    if (!Array.isArray(archives)) throw new Error('archive-request-failed')
    const latest = archives.at(-1)
    if (latest === undefined) return []
    if (typeof latest !== 'string' || !latest.toLowerCase().startsWith(base)) throw new Error('archive-request-failed')
    selected = latest.slice(base.length).replace('/', '-')
    if (!monthPattern.test(selected)) throw new Error('archive-request-failed')
  }
  const { games } = await json(base + selected.replace('-', '/'), signal)
  if (!Array.isArray(games)) throw new Error('archive-request-failed')
  return games.map(parseGame)
    .filter((game) => game !== undefined)
    .sort((a, b) => b.end - a.end)
    .map(({ end: _end, ...game }) => game)
}
