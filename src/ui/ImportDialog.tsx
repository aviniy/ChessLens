import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { DEFAULT_POSITION } from 'chess.js'
import { ArrowUpRight, Clock, FileText, Globe2, Grid2X2, Upload, X } from 'lucide-react'
import { copy } from './copy'
import type { ChessLensViewProps, Language, LibraryGameView } from './types'

export type DialogTab = 'pgn' | 'fen' | 'archive' | 'recent'

interface DialogProps extends Pick<ChessLensViewProps,
  'language' | 'recent' | 'archive' | 'importError' | 'onImportPgn' | 'onImportFen' |
  'onSearchArchive' | 'onImportArchive' | 'onOpenRecent' | 'onOpenDemo'> {
  tab: DialogTab
  onTab: (tab: DialogTab) => void
  onClose: () => void
}

function gameDate(value: string, language: Language): string {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return value
  return date.toLocaleDateString(language, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
}

function GameList({ games, language, busy, onOpen }: {
  games: LibraryGameView[]; language: Language; busy: boolean; onOpen: (id: string) => void
}) {
  return (
    <ul className="cl-library">
      {games.map((game) => (
        <li key={game.id}>
          <button type="button" disabled={busy} onClick={() => onOpen(game.id)}>
            <FileText aria-hidden="true" />
            <span>
              <strong>{game.white} <span>·</span> {game.black}</strong>
              {game.date && <small>{gameDate(game.date, language)}</small>}
            </span>
            {game.result && <span className="cl-library-result">{game.result}</span>}
            <ArrowUpRight aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  )
}

export function ImportDialog({ tab, onTab, onClose, language, recent, archive, importError,
  onImportPgn, onImportFen, onSearchArchive, onImportArchive, onOpenRecent, onOpenDemo }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [pgn, setPgn] = useState('')
  const [fen, setFen] = useState('')
  const [username, setUsername] = useState('')
  const [month, setMonth] = useState('')
  const [busy, setBusy] = useState(false)
  const [searched, setSearched] = useState(false)
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const t = copy[language]

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  async function open(action: () => Promise<boolean>) {
    setError('')
    setBusy(true)
    try {
      if (await action()) onClose()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      setBusy(false)
    }
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!username.trim()) return
    setSearched(true)
    onSearchArchive(username.trim(), month || undefined)
  }

  const tabs = [
    { value: 'pgn', label: t.pgnText, icon: FileText }, { value: 'fen', label: t.fen, icon: Grid2X2 },
    { value: 'archive', label: t.chessCom, icon: Globe2 }, { value: 'recent', label: t.history, icon: Clock },
  ] as const

  return (
    <dialog className="cl-dialog" ref={dialog} aria-labelledby="cl-import-title" onCancel={onClose} onClick={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <div className="cl-dialog-inner">
        <header className="cl-dialog-header">
          <div><h2 id="cl-import-title">{t.importGame}</h2><p>{t.importHint}</p></div>
          <button type="button" className="cl-btn cl-btn-icon" onClick={onClose} aria-label={t.close}><X aria-hidden="true" /></button>
        </header>
        <div className="cl-dialog-tabs" role="group" aria-label={t.importGame}>
          {tabs.map(({ value, label, icon: Icon }) => (
            <button key={value} type="button" aria-pressed={tab === value} onClick={() => { onTab(value); setError('') }}><Icon aria-hidden="true" />{label}</button>
          ))}
        </div>

        {tab === 'pgn' && (
          <form className="cl-import-form" onSubmit={(event) => { event.preventDefault(); void open(() => onImportPgn(pgn)) }}>
            <label htmlFor="cl-pgn-input">{t.pgnLabel}</label>
            <textarea id="cl-pgn-input" rows={7} placeholder={t.pgnPlaceholder} value={pgn} onChange={(event) => setPgn(event.target.value)} />
            <div className="cl-form-actions">
              <label className="cl-btn cl-btn-secondary cl-upload" title={fileName || t.upload}>
                <Upload aria-hidden="true" /><span>{fileName || t.upload}</span>
                <input type="file" accept=".pgn,text/plain,application/x-chess-pgn" aria-label={t.upload} onChange={async (event) => {
                  const input = event.currentTarget
                  const file = input.files?.[0]
                  if (!file) return
                  setError('')
                  try { setPgn(await file.text()); setFileName(file.name) }
                  catch { setError(t.fileError) }
                  finally { input.value = '' }
                }} />
              </label>
              <button type="submit" className="cl-btn cl-btn-primary" disabled={busy || !pgn.trim()}>{t.openGame}</button>
            </div>
          </form>
        )}

        {tab === 'fen' && (
          <form className="cl-import-form" onSubmit={(event) => { event.preventDefault(); void open(() => onImportFen(fen)) }}>
            <label htmlFor="cl-fen-input">{t.positionLabel}</label>
            <textarea id="cl-fen-input" rows={3} placeholder={t.positionPlaceholder} value={fen} onChange={(event) => setFen(event.target.value)} />
            <div className="cl-form-actions">
              <button type="button" className="cl-btn cl-btn-secondary" disabled={busy} onClick={() => void open(() => onImportFen(DEFAULT_POSITION))}>{t.startPosition}</button>
              <button type="submit" className="cl-btn cl-btn-primary" disabled={busy || !fen.trim()}>{t.openPosition}</button>
            </div>
          </form>
        )}

        {tab === 'archive' && (
          <div className="cl-archive-content">
            <small className="cl-archive-notice">{t.archiveNotice}</small>
            <form className="cl-import-form" onSubmit={search}>
              <div className="cl-form-columns">
                <div><label htmlFor="cl-username">{t.username}</label><input id="cl-username" type="text" value={username} placeholder="username" autoComplete="off" onChange={(event) => setUsername(event.target.value)} /></div>
                <div><label htmlFor="cl-month">{t.month}</label><input id="cl-month" type="month" value={month} onChange={(event) => setMonth(event.target.value)} /></div>
              </div>
              <div className="cl-form-actions cl-archive-actions">
                <small>{t.monthsHint}</small>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={!username.trim() || archive.loading || busy}>{t.findGames}</button>
              </div>
            </form>
            {archive.error && <p className="cl-error" role="alert">{archive.error}</p>}
            {archive.loading && <p className="cl-empty" role="status">{t.loading}</p>}
            {!archive.error && !archive.loading && <>
              {archive.games.length > 0
                ? <GameList games={archive.games} language={language} busy={busy} onOpen={(id) => void open(() => onImportArchive(id))} />
                : <p className="cl-empty">{searched ? t.abortSearch : t.noArchive}</p>}
            </>}
          </div>
        )}

        {tab === 'recent' && (recent.length > 0
          ? <GameList games={recent} language={language} busy={busy} onOpen={(id) => void open(() => onOpenRecent(id))} />
          : <p className="cl-empty">{t.noRecent}</p>)}

        {(error || importError) && <p className="cl-error" role="alert">{error || importError}</p>}
        <footer className="cl-dialog-footer">
          <button type="button" className="cl-btn cl-btn-quiet" disabled={busy} onClick={() => { onOpenDemo(); onClose() }}>{t.loadDemo}<ArrowUpRight aria-hidden="true" /></button>
        </footer>
      </div>
    </dialog>
  )
}
