import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, BarChart3, Boxes, ChartNoAxesColumnIncreasing, ChevronRight, Cpu, GitBranch, ListOrdered, ScanLine, Sparkles, Square } from 'lucide-react'
import { copy, gradeName, grades, gradeSymbols, percentLabel, phaseName, scoreLabel } from './copy'
import type { ChessLensViewProps, EngineLineView, Grade, Language, MoveView, StatsView } from './types'

type PanelProps = Pick<ChessLensViewProps,
  'board' | 'game' | 'ply' | 'language' | 'engine' | 'coach' | 'stats' | 'variations' | 'onOpenVariation' |
  'onDepth' | 'onMultiPv' | 'onAnalyze' | 'onStop' | 'onNavigate' | 'onNavigateVariation' | 'onPlayLine' | 'onExitVariation'>

export function GradeBadge({ grade, language }: { grade: Grade; language: Language }) {
  const label = gradeName(language, grade)
  return <span className="cl-grade" data-grade={grade} role="img" aria-label={label} title={label}>{gradeSymbols[grade]}</span>
}

function LineButton({ line, label, language, onPlay }: {
  line: EngineLineView; label?: string; language: Language; onPlay: () => void
}) {
  const t = copy[language]
  return (
    <button type="button" className="cl-engine-line" onClick={onPlay} disabled={line.uci.length === 0} title={`${t.playLine}: ${line.san.join(' ')}`}>
      <span className="cl-line-meta">{label || scoreLabel(line.score)}</span>
      <span className="cl-line-san">{line.san.join(' ')}</span>
      <ArrowUpRight aria-hidden="true" />
    </button>
  )
}

function EngineCard({ language, game, engine, onDepth, onMultiPv, onAnalyze, onStop }: Pick<PanelProps,
  'language' | 'game' | 'engine' | 'onDepth' | 'onMultiPv' | 'onAnalyze' | 'onStop'>) {
  const t = copy[language]
  const running = engine.status === 'running'
  const status = { idle: t.ready, running: t.live, complete: t.complete, stopped: t.stopped, error: t.failed }[engine.status]
  const total = engine.total ?? 0
  const completed = Math.min(total, engine.completed ?? 0)
  const currentDepth = engine.currentDepth ?? 0
  const progress = total === 1 && completed === 0
    ? Math.min(100, Math.round(currentDepth / engine.depth * 100))
    : total > 0 ? Math.round(completed / total * 100) : 0

  return (
    <section className="cl-engine-card">
      <div className="cl-engine-heading">
        <div className="cl-feature-icon"><Cpu aria-hidden="true" /></div>
        <div><h2>{t.engine}</h2><span>{t.inBrowser}</span></div>
        <span className="cl-engine-state" data-state={engine.status} role="status"><i aria-hidden="true" />{status}</span>
      </div>
      <div className="cl-engine-settings">
        <div className="cl-engine-setting"><label htmlFor="cl-depth">{t.depth}</label>
          <select id="cl-depth" disabled={running} value={engine.depth} onChange={(event) => onDepth(Number(event.target.value))}>
            {Array.from({ length: 11 }, (_, index) => index + 8).map((depth) => <option key={depth}>{depth}</option>)}
          </select>
        </div>
        <div className="cl-engine-setting"><label htmlFor="cl-engine-lines">{t.lines}</label>
          <select id="cl-engine-lines" disabled={running} value={engine.multiPv} onChange={(event) => onMultiPv(Number(event.target.value))}>
            {[1, 2, 3, 4, 5].map((lines) => <option key={lines}>{lines}</option>)}
          </select>
        </div>
      </div>
      {running
        ? <>
          <div className="cl-engine-progress">
            <progress aria-label={t.analysisProgress} className="cl-progress" max={100} {...(total > 0 ? { value: progress } : {})} />
            {total > 0 && <span>{completed}/{total} {t.analyzed}</span>}
            {currentDepth > 0 && <span>{t.depth} {currentDepth}/{engine.depth}</span>}
          </div>
          <button type="button" className="cl-btn cl-btn-secondary cl-stop" onClick={onStop}><Square aria-hidden="true" />{t.stop}</button>
        </>
        : <div className="cl-engine-actions">
          <button type="button" className="cl-btn cl-btn-primary" disabled={!game?.moves.length} onClick={() => onAnalyze('game')}><Sparkles aria-hidden="true" />{t.runGame}</button>
          <button type="button" className="cl-btn cl-btn-secondary" onClick={() => onAnalyze('position')}><ScanLine aria-hidden="true" />{t.runPosition}</button>
        </div>}
      {engine.error && <p className="cl-error" role="alert">{engine.error}</p>}
    </section>
  )
}

function CoachCard({ coach, current, language, onPlayLine }: Pick<PanelProps, 'coach' | 'language' | 'onPlayLine'> & { current?: MoveView }) {
  const t = copy[language]
  return (
    <section className="cl-coach-card">
      <header className="cl-section-header">
        <h2><ScanLine aria-hidden="true" />{t.coach}</h2>
        {current && <span className="cl-coach-grade">{current.san}{current.grade && <GradeBadge grade={current.grade} language={language} />}</span>}
      </header>
      {coach ? <>
        <p>{coach.summary}</p>
        {!!coach.observations?.length && <ul className="cl-observations">{coach.observations.map((note) => <li key={note}>{note}</li>)}</ul>}
        <div className="cl-coach-metrics">
          {coach.lossCp !== undefined && <span>{t.loss} <b>{Math.round(coach.lossCp)} cp</b></span>}
          {coach.chance && <span>{t.expectedScore} <b title={`${t.bestMove} → ${t.playedMove}`}>
            {percentLabel(coach.chance.best)} → {percentLabel(coach.chance.played)}
          </b></span>}
        </div>
        {coach.lines?.map((line) => <LineButton key={`${line.label}-${line.uci.join(' ')}`} line={line} label={line.label} language={language} onPlay={() => onPlayLine(line.uci, line.fromPly)} />)}
      </> : <p>{t.coachEmpty}</p>}
    </section>
  )
}

function MoveList({ moves, active, language, onNavigate }: { moves: MoveView[]; active: number; language: Language; onNavigate: (ply: number) => void }) {
  const scroll = useRef<HTMLDivElement>(null)
  const selected = useRef<HTMLButtonElement>(null)
  const t = copy[language]
  const rows = new Map<number, { w?: MoveView; b?: MoveView }>()
  for (const move of moves) {
    const row = rows.get(move.number) ?? {}
    row[move.side] = move
    rows.set(move.number, row)
  }

  useEffect(() => {
    if (!selected.current || !scroll.current) return
    const container = scroll.current.getBoundingClientRect()
    const item = selected.current.getBoundingClientRect()
    const firstVisibleRow = container.top + (scroll.current.querySelector('thead')?.offsetHeight ?? 0)
    if (item.bottom > container.bottom) scroll.current.scrollTop += item.bottom - container.bottom
    else if (item.top < firstVisibleRow) scroll.current.scrollTop -= firstVisibleRow - item.top
  }, [active, moves])

  if (!moves.length) return <p className="cl-empty">{t.noMoves}</p>

  return (
    <div className="cl-move-list" ref={scroll}>
      <table aria-label={t.moves}>
        <thead><tr><th scope="col">#</th><th scope="col">{t.white}</th><th scope="col">{t.black}</th></tr></thead>
        <tbody>
          {Array.from(rows).map(([number, row]) => (
            <tr key={number}>
              <th scope="row">{number}.</th>
              {(['w', 'b'] as const).map((side) => {
                const move = row[side]
                return <td key={side}>{move && (
                  <button ref={active === move.ply ? selected : null} type="button" aria-current={active === move.ply ? 'step' : undefined} onClick={() => onNavigate(move.ply)}>
                    <span>{move.san}</span>{move.grade && <GradeBadge grade={move.grade} language={language} />}
                  </button>
                )}</td>
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Moments({ title, empty, items, language, onNavigate }: {
  title: string; empty: string; items: StatsView['keyMoves']; language: Language; onNavigate: (ply: number) => void
}) {
  return (
    <section className="cl-stat-section">
      <h3>{title}</h3>
      {items.length ? items.map((item) => (
        <button key={item.ply} type="button" className="cl-moment" onClick={() => onNavigate(item.ply)}>
          {item.grade && <GradeBadge grade={item.grade} language={language} />}
          <strong>{item.number}{item.side === 'b' ? '…' : '.'} {item.san}</strong>
          {item.lossCp !== undefined && <span>{Math.round(item.lossCp)} cp</span>}
          <ChevronRight aria-hidden="true" />
        </button>
      )) : <p className="cl-empty">{empty}</p>}
    </section>
  )
}

function Statistics({ stats, game, language, onNavigate }: Pick<PanelProps, 'stats' | 'game' | 'language' | 'onNavigate'>) {
  const t = copy[language]
  if (!stats) return <p className="cl-empty">{t.noStats}</p>
  return (
    <div className="cl-statistics">
      <div className="cl-stat-scores">
        {(['w', 'b'] as const).map((side) => {
          const player = stats.players[side]
          return <section key={side} aria-label={game?.players[side].name ?? t[side === 'w' ? 'white' : 'black']}>
            <h3 title={game?.players[side].name}>{game?.players[side].name ?? t[side === 'w' ? 'white' : 'black']}</h3>
            <div className="cl-accuracy-number">{percentLabel(player.accuracy)}</div>
            <span>{t.accuracy}</span>
            <small>{t.averageLoss} {player.averageCentipawnLoss === null ? '—' : `${player.averageCentipawnLoss.toFixed(1)} cp`}</small>
          </section>
        })}
      </div>
      <section className="cl-stat-section">
        <h3>{t.moveQuality}</h3>
        <table className="cl-stat-table">
          <thead><tr><th scope="col">{t.moves}</th><th scope="col">{t.white}</th><th scope="col">{t.black}</th></tr></thead>
          <tbody>{grades.map((grade) => <tr key={grade}>
            <th scope="row"><GradeBadge grade={grade} language={language} /> {gradeName(language, grade)}</th>
            <td>{stats.players.w.counts[grade] ?? 0}</td><td>{stats.players.b.counts[grade] ?? 0}</td>
          </tr>)}</tbody>
        </table>
      </section>
      <section className="cl-stat-section">
        <h3>{t.phasesAccuracy}</h3>
        <table className="cl-stat-table cl-phase-table">
          <thead><tr><th scope="col">{t.phases}</th><th scope="col">{t.white}</th><th scope="col">{t.black}</th></tr></thead>
          <tbody>{stats.phases.map(({ phase, w, b, details }) => <tr key={phase}>
            <th scope="row">{phaseName(language, phase)}</th>
            {(['w', 'b'] as const).map((side) => {
              const entry = details?.[side]
              return <td key={side}>
                {percentLabel(side === 'w' ? w : b)}
                {entry && entry.moveCount > 0 && <small title={t.averageLoss}>
                  {entry.moveCount} {t.moveCount}{entry.averageCentipawnLoss !== null && ` · ${entry.averageCentipawnLoss.toFixed(1)} cp`}
                </small>}
              </td>
            })}
          </tr>)}</tbody>
        </table>
      </section>
      <Moments title={t.turningPoints} empty={t.noKeyMoves} items={stats.keyMoves} language={language} onNavigate={onNavigate} />
      {stats.majorMistakes && <Moments title={t.majorMistakes} empty={t.noMistakes} items={stats.majorMistakes} language={language} onNavigate={onNavigate} />}
    </div>
  )
}

type AnalysisTab = 'review' | 'moves' | 'stats'

export function AnalysisPanel(props: PanelProps) {
  const [tab, setTab] = useState<AnalysisTab>('review')
  const { board, game, ply, language, coach, engine, variations, onNavigate, onNavigateVariation, onPlayLine } = props
  const t = copy[language]
  const variation = board.variation
  const moves = variation?.moves ?? game?.moves ?? []
  const active = variation?.ply ?? ply
  const current = variation ? undefined : moves.find((move) => move.ply === ply)
  const tabs = [{ id: 'review', icon: Boxes }, { id: 'moves', icon: ListOrdered }, { id: 'stats', icon: BarChart3 }] as const

  return (
    <aside className="cl-card cl-analysis-panel" aria-label={t.analysis}>
      <div className="cl-panel-tabs" role="group" aria-label={t.analysis}>
        {tabs.map(({ id, icon: Icon }) => (
          <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id)}><Icon aria-hidden="true" />{t[id]}</button>
        ))}
      </div>
      <div className="cl-panel-body">
        {(tab === 'review' || engine.status === 'running') && <EngineCard {...props} />}
        {tab === 'review' && <>
          <CoachCard coach={coach} current={current} language={language} onPlayLine={onPlayLine} />
          <section className="cl-lines-card">
            <header className="cl-section-header"><h2><ChartNoAxesColumnIncreasing aria-hidden="true" />{t.engineLines}</h2>{engine.lines.length > 0 && <span>{engine.lines.length}</span>}</header>
            {engine.lines.length
              ? engine.lines.map((line) => <LineButton key={line.uci.join(' ')} line={line} language={language} onPlay={() => onPlayLine(line.uci)} />)
              : <p className="cl-empty">{t.noEngineLines}</p>}
          </section>
          {moves.length > 0 && <section className="cl-review-moves">
            <header className="cl-section-header"><h2><ListOrdered aria-hidden="true" />{t.moves}</h2></header>
            <MoveList moves={moves} active={active} language={language} onNavigate={variation ? onNavigateVariation : onNavigate} />
          </section>}
        </>}
        {tab === 'moves' && <>
          {variation && <div className="cl-current-branch"><GitBranch aria-hidden="true" /><span>{variation.label}</span><button type="button" className="cl-btn cl-btn-quiet" onClick={props.onExitVariation}>{t.backToGame}</button></div>}
          <MoveList moves={moves} active={active} language={language} onNavigate={variation ? onNavigateVariation : onNavigate} />
          {!!variations?.length && props.onOpenVariation && <section className="cl-stat-section">
            <h3>{t.variation}</h3>
            {variations.map((entry) => <button key={entry.id} type="button" className="cl-moment" onClick={() => props.onOpenVariation?.(entry.id)}><GitBranch aria-hidden="true" /><strong>{entry.label}</strong><ChevronRight aria-hidden="true" /></button>)}
          </section>}
        </>}
        {tab === 'stats' && <Statistics {...props} />}
      </div>
    </aside>
  )
}
