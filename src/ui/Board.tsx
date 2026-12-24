import { createElement, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import type { Square } from 'chess.js'
import { Chessground } from '@lichess-org/chessground'
import type { Api } from '@lichess-org/chessground/api'
import { renderResized } from '@lichess-org/chessground/render'
import { defaults } from '@lichess-org/chessground/state'
import type { Dests, Key } from '@lichess-org/chessground/types'
import { copy, gradeName, gradeSymbols, scoreLabel, scoreValue } from './copy'
import type { BoardView, Language, Promotion, Side } from './types'
import '@lichess-org/chessground/assets/chessground.base.css'
import '@lichess-org/chessground/assets/chessground.cburnett.css'

interface BoardProps {
  board: BoardView
  orientation: Side
  language: Language
  showArrow: boolean
  onMove: (from: Square, to: Square, promotion?: Promotion) => void
}

interface PendingPromotion {
  fen: string
  from: Square
  to: Square
}

const promotionPieces = {
  q: { role: 'queen', label: 'queen' }, r: { role: 'rook', label: 'rook' },
  b: { role: 'bishop', label: 'bishop' }, n: { role: 'knight', label: 'knight' },
} as const

function moveSquares(uci?: string): [Square, Square] | undefined {
  if (!uci || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return undefined
  return [uci.slice(0, 2) as Square, uci.slice(2, 4) as Square]
}

function badgePosition(square: Square, orientation: Side) {
  const file = square.charCodeAt(0) - 'a'.charCodeAt(0)
  const rank = Number(square[1]) - 1
  const x = orientation === 'w' ? file : 7 - file
  const y = orientation === 'w' ? 7 - rank : rank
  return { transform: `translate(${x * 100}%, ${y * 100}%)` }
}

function EvalBar({ board, orientation, language }: Pick<BoardProps, 'board' | 'orientation' | 'language'>) {
  const { score } = board
  const label = scoreLabel(score)
  const cp = score ? scoreValue(score, 2000) : 0
  const white = Math.max(5, Math.min(95, 50 + Math.tanh(cp / 390) * 50))
  const whiteAtBottom = orientation === 'w'
  const labelAtBottom = cp >= 0 ? whiteAtBottom : !whiteAtBottom
  const t = copy[language]

  return (
    <div className="cl-eval" role="img" aria-label={`${t.evaluation} (${t.evalPerspective}): ${label}`}>
      <span className={`cl-eval-white ${whiteAtBottom ? 'cl-eval-white-bottom' : 'cl-eval-white-top'}`} style={{ height: `${white}%` }} />
      <span className="cl-eval-mid" />
      <span className={`cl-eval-number ${labelAtBottom ? 'cl-eval-number-bottom' : 'cl-eval-number-top'} ${cp >= 0 ? 'cl-eval-number-white' : ''}`}>{label}</span>
    </div>
  )
}

export function Board({ board, orientation, language, showArrow, onMove }: BoardProps) {
  const element = useRef<HTMLDivElement>(null)
  const api = useRef<Api | null>(null)
  const action = useRef(onMove)
  const [pending, setPending] = useState<PendingPromotion | null>(null)
  const promotion = pending?.fen === board.fen ? pending : null
  const t = copy[language]
  const position = useMemo(() => new Chess(board.fen), [board.fen])
  const color = position.turn() === 'w' ? 'white' : 'black'
  const lastMove = moveSquares(board.lastMove)

  useLayoutEffect(() => { action.current = onMove }, [onMove])

  useLayoutEffect(() => {
    const ground = element.current
    const shell = ground?.parentElement
    if (!ground || !shell) return

    // Chessground observes its wrapper. The pixel-rounded board may finish resizing later.
    const observer = new ResizeObserver(([entry]) => {
      const state = api.current?.state
      if (!state || entry.target !== state.dom.elements.board || !entry.contentRect.width) return
      shell.style.setProperty('--cl-square', `${entry.contentRect.width / 8}px`)
      state.dom.bounds.clear()
      renderResized(state)
    })
    const instance = Chessground(ground, {
      events: {
        insert({ board }) {
          // Changing orientation replaces the board element.
          observer.disconnect()
          observer.observe(board)
        },
      },
      coordinates: true,
      ranksPosition: 'left',
      animation: { enabled: !window.matchMedia('(prefers-reduced-motion: reduce)').matches, duration: 175 },
      premovable: { enabled: false },
      draggable: { enabled: true, showGhost: true },
      selectable: { enabled: true },
      disableContextMenu: true,
      drawable: {
        enabled: false,
        visible: true,
        brushes: {
          ...defaults().drawable.brushes,
          engine: { key: 'engine', color: '#f7b955', opacity: 0.92, lineWidth: 11 },
        },
      },
    })
    api.current = instance
    return () => {
      observer.disconnect()
      instance.destroy()
      api.current = null
    }
  }, [])

  useLayoutEffect(() => {
    const moves = position.moves({ verbose: true })
    const destinations: Dests = new Map()
    for (const move of moves) {
      const squares = destinations.get(move.from) ?? []
      if (!squares.includes(move.to)) squares.push(move.to)
      destinations.set(move.from, squares)
    }
    const bestMove = showArrow && moves.some((move) => move.lan === board.bestMove) ? moveSquares(board.bestMove) : undefined
    const instance = api.current
    instance?.set({
      fen: board.fen,
      turnColor: color,
      orientation: orientation === 'w' ? 'white' : 'black',
      check: position.inCheck(),
      lastMove: moveSquares(board.lastMove),
      movable: {
        free: false,
        color,
        showDests: true,
        dests: promotion ? new Map() : destinations,
        rookCastle: false,
        events: {
          after(orig: Key, dest: Key) {
            const move = moves.find(({ from, to }) => from === orig && to === dest)
            if (!move || move.promotion) {
              api.current?.set({ fen: board.fen, lastMove: moveSquares(board.lastMove), check: position.inCheck() })
            }
            if (!move) return
            if (move.promotion) setPending({ fen: board.fen, from: move.from, to: move.to })
            else action.current(move.from, move.to)
          },
        },
      },
    })
    instance?.setAutoShapes(bestMove ? [{ orig: bestMove[0], dest: bestMove[1], brush: 'engine' }] : [])
  }, [position, orientation, showArrow, board.fen, board.lastMove, board.bestMove, color, promotion])

  const grade = board.grade

  return (
    <div className="cl-board-row">
      <EvalBar board={board} orientation={orientation} language={language} />
      <div className="cl-board-shell" role="group" aria-label={t.chessboard}>
        <div className="cl-board-ground" ref={element} />
        {grade && lastMove && (
          <div className="cl-board-badge-anchor" style={badgePosition(lastMove[1], orientation)}>
            <span role="img" className="cl-grade cl-board-badge" data-grade={grade} aria-label={gradeName(language, grade)} title={gradeName(language, grade)}>{gradeSymbols[grade]}</span>
          </div>
        )}
        {promotion && (
          <div className="cl-promotion-overlay">
            <div className="cl-promotion" role="dialog" aria-label={t.selectPromotion} onKeyDown={(event) => {
              if (event.key === 'Escape') { event.preventDefault(); setPending(null) }
            }}>
              <h3>{t.selectPromotion}</h3>
              <div className="cg-wrap cl-promotion-pieces">
                {(Object.keys(promotionPieces) as Promotion[]).map((choice) => {
                  const { role, label } = promotionPieces[choice]
                  return (
                    <button key={choice} type="button" autoFocus={choice === 'q'} aria-label={t[label]} title={t[label]} onClick={() => {
                      setPending(null)
                      onMove(promotion.from, promotion.to, choice)
                    }}>
                      {createElement('piece', { className: `${color} ${role}`, 'aria-hidden': true })}
                    </button>
                  )
                })}
              </div>
              <button type="button" className="cl-btn cl-btn-quiet" onClick={() => setPending(null)}>{t.cancel}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
