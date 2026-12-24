import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { DEFAULT_POSITION } from 'chess.js'
import { ArrowUpRight, Clock, Download, FileText, Globe2, Grid2X2, X } from 'lucide-react'
import { monthlyPgnUrl } from '../data/chesscom'
import { splitPgnCollection } from '../game/pgnCollection'
import { PgnPicker, PgnUpload } from './PgnPicker'
import type { PgnCollection } from './PgnPicker'
import { copy } from './copy'
import type { ChessLensViewProps, Language, LibraryGameView } from './types'

export type DialogTab = 'pgn' | 'fen' | 'archive' | 'recent'

interface DialogProps extends Pick<ChessLensViewProps,
  'language' | 'recent' | 'archive' | 'importError' | 'onImportPgn' | 'onImportFen' |
  'onSearchArchive' | 'onImportArchive' | 'onOpenRecent' | 'onOpenDemo'> {
  tab: DialogTab
  collection?: PgnCollection
  onCollection: (collection?: PgnCollection) => void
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

export function ImportDialog({ tab, onTab, onClose, collection, onCollection, language, recent, archive, importError,
  onImportPgn, onImportFen, onSearchArchive, onImportArchive, onOpenRecent, onOpenDemo }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [pgn, setPgn] = useState('')
  const [fen, setFen] = useState('')
  const [username, setUsername] = useState(archive.username ?? '')
  const [month, setMonth] = useState(archive.month ?? '')
  const [busy, setBusy] = useState(false)
  const [showImportError, setShowImportError] = useState(false)
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const t = copy[language]
  const searched = username.trim() === archive.username && month === (archive.month ?? '')
  const downloadMonth = month || (searched ? archive.resolvedMonth : undefined)
  const downloadUrl = monthlyPgnUrl(username, downloadMonth)
  const message = error || (showImportError && importError)

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  function clearErrors() {
    setError('')
    setShowImportError(false)
  }

  async function open(action: () => Promise<boolean>) {
    clearErrors()
    setBusy(true)
    try {
      if (await action()) onClose()
      else setShowImportError(true)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      setBusy(false)
    }
  }

  function preparePgn(text: string, name?: string) {
    const entries = splitPgnCollection(text)
    if (entries.length === 0) {
      setError(t.emptyPgn)
      return
    }
    if (entries.length > 1) {
      setPgn('')
      setFileName('')
      onCollection({ entries, fileName: name })
    } else if (name) {
      onCollection(undefined)
      setPgn(entries[0].pgn)
      setFileName(name)
    } else {
      void open(() => onImportPgn(entries[0].pgn))
    }
  }

  async function readFile(file: File) {
    clearErrors()
    setBusy(true)
    try {
      const text = await file.text()
      if (!dialog.current) return
      onTab('pgn')
      preparePgn(text, file.name)
    } catch {
      setError(t.fileError)
    } finally {
      setBusy(false)
    }
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!username.trim()) return
    clearErrors()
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
            <button key={value} type="button" aria-pressed={tab === value} disabled={busy} onClick={() => { onTab(value); clearErrors() }}><Icon aria-hidden="true" />{label}</button>
          ))}
        </div>

        {message && <p className="cl-error" role="alert">{message}</p>}
        {tab === 'pgn' && (collection ? (
          <PgnPicker collection={collection} language={language} busy={busy} onFile={readFile}
            onSelect={(text) => void open(() => onImportPgn(text))}
            onClear={() => { clearErrors(); onCollection(undefined) }} />
        ) : (
          <form className="cl-import-form" onSubmit={(event) => { event.preventDefault(); clearErrors(); preparePgn(pgn) }}>
            <label htmlFor="cl-pgn-input">{t.pgnLabel}</label>
            <textarea id="cl-pgn-input" rows={7} placeholder={t.pgnPlaceholder} value={pgn} onChange={(event) => { setPgn(event.target.value); setFileName(''); clearErrors() }} />
            <div className="cl-form-actions">
              <PgnUpload language={language} fileName={fileName} busy={busy} onFile={readFile} />
              <button type="submit" className="cl-btn cl-btn-primary" disabled={busy || !pgn.trim()}>{t.openGame}</button>
            </div>
          </form>
        ))}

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
                <div><label htmlFor="cl-month">{t.month}</label><input id="cl-month" type="month" placeholder="YYYY-MM" value={month} onChange={(event) => setMonth(event.target.value)} /></div>
              </div>
              <div className="cl-form-actions cl-archive-actions">
                <small>{t.monthsHint}</small>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={!username.trim() || (searched && archive.loading) || busy}>{t.findGames}</button>
              </div>
            </form>
            {searched && archive.error && <p className="cl-error" role="alert">{archive.error}</p>}
            <div className="cl-monthly-pgn">
              <small>{downloadUrl ? t.downloadHint : t.chooseMonth}</small>
              <div className="cl-form-actions">
                {downloadUrl && (
                  <a className="cl-btn cl-btn-secondary" href={downloadUrl} target="_blank" rel="noopener noreferrer">
                    <Download aria-hidden="true" />{t.downloadPgn} · {downloadMonth}
                  </a>
                )}
                <PgnUpload language={language} busy={busy} onFile={readFile} />
              </div>
            </div>
            {searched && archive.loading && <p className="cl-empty" role="status">{t.loading}</p>}
            {searched && !archive.error && !archive.loading && <>
              {archive.games.length > 0
                ? <GameList games={archive.games} language={language} busy={busy} onOpen={(id) => void open(() => onImportArchive(id))} />
                : <p className="cl-empty">{t.abortSearch}</p>}
            </>}
          </div>
        )}

        {tab === 'recent' && (recent.length > 0
          ? <GameList games={recent} language={language} busy={busy} onOpen={(id) => void open(() => onOpenRecent(id))} />
          : <p className="cl-empty">{t.noRecent}</p>)}

        <footer className="cl-dialog-footer">
          <button type="button" className="cl-btn cl-btn-quiet" disabled={busy} onClick={() => { onOpenDemo(); onClose() }}>{t.loadDemo}<ArrowUpRight aria-hidden="true" /></button>
        </footer>
      </div>
    </dialog>
  )
}
