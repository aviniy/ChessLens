import type { ReactElement } from 'react'
import { gradeName } from './copy'
import type { Grade, Language } from './types'

// All marks share a 20-unit square, independent of the browser's text baseline.
function punctuation(x: number, question = false) {
  return (
    <g transform={`translate(${x} 0)`}>
      {question
        ? <path d="M-2.35 7.1C-2.15 4.3 2.4 4.2 2.4 7.05C2.4 9.1 0 9 0 11" strokeWidth="2" />
        : <path d="M0 5.5V11" strokeWidth="2.35" />}
      <circle cy="14.5" r="1.25" fill="currentColor" stroke="none" />
    </g>
  )
}

const marks: Record<Grade, ReactElement> = {
  brilliant: <>{punctuation(7.5)}{punctuation(12.5)}</>,
  great: punctuation(10),
  best: <path d="M10 3.2 12 7.6 16.9 8.2 13.3 11.6 14.3 16.3 10 13.9 5.7 16.3 6.7 11.6 3.1 8.2 8 7.6Z" fill="currentColor" stroke="none" />,
  excellent: <path d="M4.8 10.3 8.4 14 15.2 6" />,
  good: <circle cx="10" cy="10" r="2.6" fill="currentColor" stroke="none" />,
  book: <path d="M10 6.3Q7.1 4.4 4 5.5V14Q7.1 12.9 10 14.8Q12.9 12.9 16 14V5.5Q12.9 4.4 10 6.3V14.8" strokeWidth="1.65" />,
  inaccuracy: <>{punctuation(7.6, true)}{punctuation(14.5)}</>,
  mistake: punctuation(10, true),
  blunder: <>{punctuation(6.15, true)}{punctuation(13.85, true)}</>,
  miss: <path d="M6.2 6.2 13.8 13.8M13.8 6.2 6.2 13.8" />,
}

export function GradeBadge({ grade, language, onBoard = false, decorative = false }: {
  grade: Grade; language: Language; onBoard?: boolean; decorative?: boolean
}) {
  const label = gradeName(language, grade)
  return (
    <span className={onBoard ? 'cl-grade cl-board-badge' : 'cl-grade'} data-grade={grade}
      role="img" aria-label={label} title={label} aria-hidden={decorative || undefined}>
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round"
        strokeLinejoin="round" aria-hidden="true">
        {marks[grade]}
      </svg>
    </span>
  )
}
