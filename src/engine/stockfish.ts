import { Chess, DEFAULT_POSITION } from 'chess.js'
import { version as STOCKFISH_VERSION } from 'stockfish/package.json'
import type { EngineLine, EngineOptions, PositionAnalysis, PositionAnalysisCache } from './types'
import { parseBestMove, parseUciInfo, UCI_MOVE } from './uci'

export { STOCKFISH_VERSION }
const ENGINE_CACHE_VERSION = `stockfish-${STOCKFISH_VERSION}-lite-single-v1`
const START_TIMEOUT_MS = 45_000
const SEARCH_TIMEOUT_MS = 180_000

function positionOrigin(fen: string): string {
  return fen === DEFAULT_POSITION ? 'startpos' : `fen ${fen}`
}

function enginePosition(fen: string, history: EngineOptions['history']) {
  const board = new Chess(fen)
  const currentFen = board.fen()
  if (!history) return { board, command: `position ${positionOrigin(currentFen)}` }

  const replay = new Chess(history.initialFen)
  const origin = positionOrigin(replay.fen())
  for (const move of history.moves) {
    if (!UCI_MOVE.test(move)) throw new Error(`Invalid UCI move in game history: ${move}`)
    replay.move(move)
  }
  if (replay.fen() !== currentFen) throw new Error('The game history does not reach the requested position.')

  const moves = history.moves.length > 0 ? ` moves ${history.moves.join(' ')}` : ''
  return { board, command: `position ${origin}${moves}` }
}

function matchingOutput<T>(
  worker: Worker,
  commands: readonly string[],
  signal: AbortSignal,
  timeout: number,
  accept: (line: string) => T | undefined,
): Promise<T> {
  signal.throwIfAborted()

  return new Promise((resolve, reject) => {
    let timer = startTimer()

    function startTimer() {
      return setTimeout(() => fail(new Error('Stockfish stopped responding. Try a lower analysis depth.')), timeout)
    }

    function cleanup() {
      clearTimeout(timer)
      worker.removeEventListener('message', message)
      worker.removeEventListener('error', workerError)
      worker.removeEventListener('messageerror', messageError)
      signal.removeEventListener('abort', abort)
    }

    function fail(error: unknown) {
      cleanup()
      reject(error)
    }

    function abort() {
      fail(signal.reason)
    }

    function workerError(event: ErrorEvent) {
      event.preventDefault()
      fail(new Error(event.message || 'Could not run the Stockfish worker.'))
    }

    function messageError() {
      fail(new Error('Could not read the Stockfish worker response.'))
    }

    function message(event: MessageEvent<unknown>) {
      if (typeof event.data !== 'string') return
      clearTimeout(timer)
      timer = startTimer()

      try {
        for (const rawLine of event.data.split(/\r?\n/)) {
          const line = rawLine.trim()
          if (line.startsWith('info string CRITICAL ERROR')) {
            throw new Error(line.split('Reason: ').at(-1) ?? line)
          }
          const result = accept(line)
          if (result !== undefined) {
            cleanup()
            resolve(result)
            return
          }
        }
      } catch (error) {
        fail(error)
      }
    }

    signal.addEventListener('abort', abort, { once: true })
    worker.addEventListener('message', message)
    worker.addEventListener('error', workerError)
    worker.addEventListener('messageerror', messageError)
    try {
      for (const command of commands) worker.postMessage(command)
    } catch (error) {
      fail(error)
    }
  })
}

async function searchPosition(
  worker: Worker,
  board: Chess,
  position: string,
  options: EngineOptions,
  signal: AbortSignal,
): Promise<PositionAnalysis> {
  const iterations = new Map<number, Map<number, EngineLine>>()
  const expectedPv = Math.max(1, Math.min(options.multiPv, board.moves().length))
  let reportedDepth = 0

  const bestMove = await matchingOutput(worker, [position, `go depth ${options.depth}`], signal, SEARCH_TIMEOUT_MS, (output) => {
    const info = parseUciInfo(output, board.turn())
    if (info) {
      const iteration = iterations.get(info.depth) ?? new Map<number, EngineLine>()
      iteration.set(info.multipv, info)
      iterations.set(info.depth, iteration)
      if (info.multipv === 1 && info.depth > reportedDepth) {
        reportedDepth = info.depth
        options.onDepth?.(reportedDepth)
      }
    }
    return parseBestMove(output)
  })

  const complete = [...iterations.values()].reverse().find((iteration) => {
    const primary = iteration.get(1)
    return primary && (primary.pv[0] ?? null) === bestMove && iteration.size >= expectedPv
  })
  if (!complete) throw new Error('Stockfish did not return a complete analysis for this position.')

  const lines = [...complete.values()].sort((a, b) => a.multipv - b.multipv)
  return { fen: board.fen(), lines, depth: lines[0].depth, bestMove }
}

export class StockfishEngine {
  private worker: Worker | null = null
  private requests = new AbortController()
  private queue = Promise.resolve()

  constructor(private readonly cache?: PositionAnalysisCache) {}

  analyze(fen: string, options: EngineOptions): Promise<PositionAnalysis> {
    const pending = this.requests.signal
    const signal = options.signal ? AbortSignal.any([pending, options.signal]) : pending
    const result = this.queue.then(() => this.evaluate(fen, options, signal))
    this.queue = result.then(() => undefined, () => undefined)
    return result
  }

  stop(): void {
    this.requests.abort()
    this.requests = new AbortController()
    this.closeWorker()
  }

  dispose(): void {
    this.stop()
  }

  private closeWorker(): void {
    this.worker?.terminate()
    this.worker = null
  }

  private async evaluate(fen: string, options: EngineOptions, signal: AbortSignal): Promise<PositionAnalysis> {
    signal.throwIfAborted()

    if (!Number.isInteger(options.depth) || options.depth < 1 || options.depth > 30) {
      throw new Error('Analysis depth must be a whole number from 1 to 30.')
    }
    if (!Number.isInteger(options.multiPv) || options.multiPv < 1 || options.multiPv > 5) {
      throw new Error('The number of lines must be a whole number from 1 to 5.')
    }

    const { board, command } = enginePosition(fen, options.history)
    const key = JSON.stringify([ENGINE_CACHE_VERSION, options.depth, options.multiPv, command])
    const cached = await this.cache?.get(key).catch(() => undefined)
    signal.throwIfAborted()
    if (cached) {
      options.onDepth?.(cached.depth)
      return cached
    }

    let analysis: PositionAnalysis
    try {
      if (!this.worker) {
        const script = `${import.meta.env.BASE_URL}engine/stockfish-${STOCKFISH_VERSION}/stockfish.js`
        this.worker = new Worker(script)
        await matchingOutput(this.worker, ['uci'], signal, START_TIMEOUT_MS, (line) => line === 'uciok' || undefined)
      }

      const setup = [`setoption name MultiPV value ${options.multiPv}`, 'ucinewgame', 'isready']
      await matchingOutput(this.worker, setup, signal, START_TIMEOUT_MS, (line) => line === 'readyok' || undefined)
      analysis = await searchPosition(this.worker, board, command, options, signal)
      signal.throwIfAborted()
    } catch (error) {
      this.closeWorker()
      throw error
    }

    await this.cache?.put(key, analysis).catch(() => undefined)
    signal.throwIfAborted()
    return analysis
  }
}
