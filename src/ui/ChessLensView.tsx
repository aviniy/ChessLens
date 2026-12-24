import { useEffect, useState } from 'react'
import { ArrowDownUp, ArrowUpRight, ChevronLeft, ChevronRight, ChessKnight, Clock, Focus, GitBranch, Languages, Plus, SkipBack, SkipForward } from 'lucide-react'
import { AnalysisPanel } from './AnalysisPanel'
import { Board } from './Board'
import { EvaluationChart } from './EvaluationChart'
import { ImportDialog } from './ImportDialog'
import type { DialogTab } from './ImportDialog'
import type { PgnCollection } from './PgnPicker'
import { copy } from './copy'
import type { ChessLensViewProps, Language, PlayerView, Side } from './types'
import './theme.css'

const legalBase = import.meta.env.BASE_URL

function PlayerBar({ player, side, turn, language, result }: {
  player: PlayerView | undefined; side: Side; turn: Side; language: Language; result?: string
}) {
  const t = copy[language]
  const name = player?.name || t[side === 'w' ? 'white' : 'black']

  return (
    <div className="cl-player" data-side={side}>
      <div className="cl-player-icon"><ChessKnight aria-hidden="true" /></div>
      <div className="cl-player-text"><strong title={name}>{name}</strong>{player?.rating && <span>{player.rating}</span>}</div>
      {turn === side && <span className="cl-player-turn"><i aria-hidden="true" />{t[side === 'w' ? 'white' : 'black']} {t.toMove}</span>}
      {result && result !== '*' && <span className="cl-result">{result}</span>}
    </div>
  )
}

export function ChessLensView(props: ChessLensViewProps) {
  const [orientation, setOrientation] = useState<Side>('w')
  const [showArrow, setShowArrow] = useState(true)
  const [dialog, setDialog] = useState<DialogTab | null>(null)
  const [collection, setCollection] = useState<PgnCollection>()
  const { game, board, ply, language, onLanguage, chart, onNavigate, onNavigateVariation, onExitVariation } = props
  const t = copy[language]
  const variation = board.variation
  const gameLength = game?.moves.length ?? 0
  const selected = variation?.ply ?? ply
  const end = variation?.moves.length ?? gameLength
  const navigate = variation ? onNavigateVariation : onNavigate
  const top = orientation === 'w' ? 'b' : 'w'
  const turn = board.fen.split(' ')[1] === 'b' ? 'b' : 'w'

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented || dialog) return
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], [role="dialog"]')) return
      if (!(event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'Home' || event.key === 'End')) return
      if (!end) return
      event.preventDefault()
      if (event.key === 'Home') navigate(0)
      else if (event.key === 'End') navigate(end)
      else navigate(Math.max(0, Math.min(selected + (event.key === 'ArrowRight' ? 1 : -1), end)))
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selected, end, navigate, dialog])

  return (
    <div className="cl-app min-h-dvh">
      <header className="cl-topbar">
        <div className="cl-topbar-inner">
          <div className="cl-brand"><div className="cl-brand-mark"><Focus aria-hidden="true" /><i /></div><span>Chess<span>Lens</span></span></div>
          <div className="cl-top-actions">
            <button className="cl-btn cl-btn-quiet cl-history" type="button" onClick={() => setDialog('recent')} aria-label={t.history} title={t.history}><Clock aria-hidden="true" /><span>{t.history}</span></button>
            <button className="cl-btn cl-btn-quiet cl-lang" type="button" onClick={() => onLanguage(language === 'en' ? 'ko' : 'en')} aria-label={language === 'en' ? '한국어로 전환' : 'Switch to English'} title={language === 'en' ? '한국어로 전환' : 'Switch to English'}><Languages aria-hidden="true" /><span>{language === 'en' ? '한국어' : 'EN'}</span></button>
            <button className="cl-btn cl-btn-primary" type="button" onClick={() => setDialog('pgn')}><Plus aria-hidden="true" />{t.importGame}</button>
          </div>
        </div>
      </header>

      <main className="cl-content">
        <header className="cl-workspace-header">
          <div>
            <h1>{game?.title || (gameLength ? t.analysis : t.analysisBoard)}</h1>
            <div className="cl-workspace-detail">
              {game?.opening?.eco && <span className="cl-eco">{game.opening.eco}</span>}
              {game?.opening?.name ? <span>{game.opening.name}</span> : !gameLength && <span>{t.noOpening}</span>}
              {game?.demo && <span className="cl-sample">{t.sample}</span>}
            </div>
          </div>
          {!game?.demo && <button className="cl-btn cl-btn-quiet cl-demo" type="button" onClick={props.onOpenDemo}>{t.loadDemo}<ArrowUpRight aria-hidden="true" /></button>}
        </header>

        <div className="cl-workspace">
          <div className="cl-left">
            <section className="cl-card cl-board-card" aria-label={t.analysisBoard}>
              <PlayerBar player={game?.players[top]} side={top} turn={turn} language={language} result={game?.result} />
              <Board board={board} orientation={orientation} language={language} showArrow={showArrow} onMove={props.onMove} />
              <PlayerBar player={game?.players[orientation]} side={orientation} turn={turn} language={language} />
              {variation && <div className="cl-variation-bar"><span><GitBranch aria-hidden="true" />{variation.label}</span><button type="button" className="cl-btn cl-btn-quiet" onClick={onExitVariation}>{t.backToGame}</button></div>}
              <div className="cl-board-controls">
                <div className="cl-board-tools">
                  <button type="button" className="cl-btn cl-btn-icon" aria-label={t.flip} title={t.flip} onClick={() => setOrientation(top)}><ArrowDownUp aria-hidden="true" /></button>
                  <button type="button" className="cl-btn cl-btn-icon" aria-label={t.bestArrow} aria-pressed={showArrow} title={t.bestArrow} onClick={() => setShowArrow((show) => !show)}><ArrowUpRight aria-hidden="true" /></button>
                </div>
                <div className="cl-navigation" role="group" aria-label={t.moves}>
                  <button type="button" className="cl-btn cl-btn-icon" aria-label={t.first} title={t.first} disabled={selected === 0} onClick={() => navigate(0)}><SkipBack aria-hidden="true" /></button>
                  <button type="button" className="cl-btn cl-btn-icon" aria-label={t.previous} title={t.previous} disabled={selected === 0} onClick={() => navigate(selected - 1)}><ChevronLeft aria-hidden="true" /></button>
                  <span className="cl-ply-count" title={t.keyboard}><b>{selected}</b><span>/</span>{end}</span>
                  <button type="button" className="cl-btn cl-btn-icon" aria-label={t.next} title={t.next} disabled={selected === end} onClick={() => navigate(selected + 1)}><ChevronRight aria-hidden="true" /></button>
                  <button type="button" className="cl-btn cl-btn-icon" aria-label={t.last} title={t.last} disabled={selected === end} onClick={() => navigate(end)}><SkipForward aria-hidden="true" /></button>
                </div>
                <span className="cl-keyboard" aria-label={t.keyboard}><kbd>←</kbd><kbd>→</kbd></span>
              </div>
            </section>
            <EvaluationChart points={chart} selected={ply} lastPly={gameLength} language={language} onNavigate={onNavigate} />
          </div>
          <AnalysisPanel {...props} />
        </div>
      </main>

      <footer className="cl-footer">
        <span>ChessLens</span>
        <div><a href={`${legalBase}source/ChessLens-source.tar.gz`}>{t.exportSource}</a><a href={`${legalBase}licenses/THIRD-PARTY-NOTICES.md`}>{t.licenses}</a></div>
      </footer>
      {dialog && <ImportDialog {...props} tab={dialog} onTab={setDialog} onClose={() => setDialog(null)}
        collection={collection} onCollection={setCollection} />}
    </div>
  )
}
