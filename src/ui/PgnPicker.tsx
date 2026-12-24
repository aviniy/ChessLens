import { useMemo, useState } from 'react'
import { ArrowUpRight, Upload, X } from 'lucide-react'
import type { PgnEntry } from '../game/pgnCollection'
import { copy } from './copy'
import type { Language } from './types'

export interface PgnCollection {
  fileName?: string
  entries: PgnEntry[]
}

export function PgnUpload({ language, fileName, busy, onFile }: {
  language: Language; fileName?: string; busy: boolean; onFile: (file: File) => void
}) {
  const t = copy[language]
  return (
    <label className="cl-btn cl-btn-secondary cl-upload" title={fileName || t.upload}>
      <Upload aria-hidden="true" /><span>{fileName || t.upload}</span>
      <input type="file" accept=".pgn,text/plain,application/x-chess-pgn" aria-label={t.upload} disabled={busy} onChange={(event) => {
        const file = event.currentTarget.files?.[0]
        event.currentTarget.value = ''
        if (file) onFile(file)
      }} />
    </label>
  )
}

const pageSize = 50

export function PgnPicker({ collection, language, busy, onSelect, onClear, onFile }: {
  collection: PgnCollection; language: Language; busy: boolean
  onSelect: (pgn: string) => void; onClear: () => void; onFile: (file: File) => void
}) {
  const { entries, fileName } = collection
  const t = copy[language]
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(pageSize)
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return entries
    return entries.filter((game) => [
      game.white, game.black, game.date, game.time, game.result, game.event, game.preview, game.unsupportedVariant,
    ].join(' ').toLowerCase().includes(term))
  }, [entries, query])

  return (
    <section className="cl-import-form cl-picker" aria-label={t.pickGame}>
      <div className="cl-form-actions">
        <label htmlFor="cl-game-filter">{t.pickGame}</label>
        <small role="status">{t.gamesFound} · {matches.length} / {entries.length}</small>
      </div>
      {fileName && <small className="cl-collection-name" title={fileName}>{fileName}</small>}
      <input id="cl-game-filter" type="search" value={query} placeholder={t.filterGames} aria-label={t.filterGames}
        onChange={(event) => { setQuery(event.target.value); setLimit(pageSize) }} />
      {matches.length === 0 ? <p className="cl-empty">{t.noMatches}</p> : (
        <ul className="cl-library" key={query}>
          {matches.slice(0, limit).map((game) => {
            const white = game.white || t.white
            const black = game.black || t.black
            const details = [game.date, game.time, game.timeControl, game.event].filter(Boolean).join(' · ')
            return (
              <li key={game.id}>
                <button type="button" disabled={busy || !!game.unsupportedVariant} onClick={() => onSelect(game.pgn)}>
                  <small>#{game.id}</small>
                  <span>
                    <strong>{white}{game.whiteRating && ' (' + game.whiteRating + ')'} <span>·</span> {black}{game.blackRating && ' (' + game.blackRating + ')'}</strong>
                    {details && <small>{details}</small>}
                    {game.unsupportedVariant
                      ? <small>{game.unsupportedVariant} · {t.unsupported}</small>
                      : game.preview && <small>{game.preview}</small>}
                  </span>
                  <span className="cl-library-result">{game.result || t.unknownResult}</span>
                  <ArrowUpRight aria-hidden="true" />
                </button>
              </li>
            )
          })}
          {matches.length > limit && (
            <li><button type="button" disabled={busy} onClick={() => setLimit(limit + pageSize)}>{t.moreGames}</button></li>
          )}
        </ul>
      )}
      <div className="cl-form-actions">
        <PgnUpload language={language} busy={busy} onFile={(file) => { setQuery(''); setLimit(pageSize); onFile(file) }} />
        <button type="button" className="cl-btn cl-btn-quiet" disabled={busy} onClick={onClear}>
          <X aria-hidden="true" />{t.clearPgn}
        </button>
      </div>
    </section>
  )
}
