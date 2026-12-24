import type { Color } from 'chess.js';
import type { Score } from '../engine/types';

export const GRADES = [
  'brilliant', 'great', 'best', 'excellent', 'good', 'book',
  'inaccuracy', 'mistake', 'blunder', 'miss',
] as const;

export type Grade = typeof GRADES[number];
export type Locale = 'en' | 'ko';

export const GRADE_SYMBOLS: Record<Grade, string> = {
  brilliant: '!!', great: '!', best: '★', excellent: '✓', good: '•', book: '▤',
  inaccuracy: '?!', mistake: '?', blunder: '??', miss: '×',
};

const LABELS: Record<Grade, Record<Locale, string>> = {
  brilliant: { en: 'Brilliant', ko: '탁월한 수' },
  great: { en: 'Great', ko: '훌륭한 수' },
  best: { en: 'Best', ko: '최선수' },
  excellent: { en: 'Excellent', ko: '뛰어난 수' },
  good: { en: 'Good', ko: '좋은 수' },
  book: { en: 'Book', ko: '정석' },
  inaccuracy: { en: 'Inaccuracy', ko: '부정확' },
  mistake: { en: 'Mistake', ko: '실수' },
  blunder: { en: 'Blunder', ko: '큰 실수' },
  miss: { en: 'Miss', ko: '기회 놓침' },
};

export function gradeLabel(grade: Grade, locale: Locale) {
  return LABELS[grade][locale];
}

const MATE_CAP = 1500;

export function mateWinner(score: Score): Color | null {
  if (!('mate' in score)) return null;
  return score.winner ?? (score.mate > 0 || Object.is(score.mate, 0) ? 'w' : 'b');
}

export function scoreCp(score: Score): number {
  if ('cp' in score) return score.cp;
  return mateWinner(score) === 'w' ? MATE_CAP : -MATE_CAP;
}

function moverCp(score: Score, mover: Color) {
  const bounded = Math.max(-MATE_CAP, Math.min(MATE_CAP, scoreCp(score)));
  return mover === 'w' ? bounded : -bounded;
}

// Draw-adjusted expected score, expressed as a percentage.
export function winChance(score: Score, mover: Color) {
  const mate = mateWinner(score);
  if (mate !== null) return mate === mover ? 100 : 0;
  return 100 / (1 + Math.exp(-moverCp(score, mover) / 200));
}

export interface MoveLoss {
  lossCp: number;
  winChanceLoss: number;
}

export function moveLoss(best: Score, played: Score, mover: Color): MoveLoss {
  return {
    lossCp: Math.max(0, moverCp(best, mover) - moverCp(played, mover)),
    winChanceLoss: Math.max(0, winChance(best, mover) - winChance(played, mover)),
  };
}

export function moveAccuracy(winChanceLoss: number) {
  return 100 * Math.exp(-Math.max(0, winChanceLoss) / 24);
}

export interface GradeEvidence extends MoveLoss {
  isBest: boolean;
  isBook: boolean;
  isSacrifice: boolean;
  hasMissedTactic: boolean;
  bestChance: number;
  playedChance: number;
  secondLoss: MoveLoss | null;
  bestMates: boolean;
  playedMates: boolean;
  bestGetsMated: boolean;
  playedGetsMated: boolean;
}

export function classifyMove(evidence: GradeEvidence): Grade {
  const {
    isBest, isBook, isSacrifice, hasMissedTactic, bestChance, playedChance, secondLoss,
    bestMates, playedMates, bestGetsMated, playedGetsMated, lossCp, winChanceLoss,
  } = evidence;
  if (isBook && lossCp <= 55 && winChanceLoss < 5) return 'book';

  const closeToBest = lossCp <= 25 && winChanceLoss < 2.5;
  const onlyGoodMove = secondLoss !== null && secondLoss.lossCp >= 75
    && secondLoss.winChanceLoss >= 7.5;
  if (isBest && closeToBest && isSacrifice && bestChance >= 55 && playedChance >= 55
    && (secondLoss?.lossCp ?? 0) >= 35 && (secondLoss?.winChanceLoss ?? 0) >= 3.5) {
    return 'brilliant';
  }
  if (isBest && closeToBest && onlyGoodMove && bestChance >= 35) return 'great';
  if (isBest || (lossCp <= 10 && winChanceLoss < 1)) return 'best';

  if ((bestMates && !playedMates && playedChance < 92)
    || (hasMissedTactic && bestChance >= 64 && winChanceLoss >= 14)) {
    return 'miss';
  }
  if ((playedGetsMated && !bestGetsMated && winChanceLoss >= 4) || winChanceLoss >= 24
    || (lossCp >= 300 && winChanceLoss >= 8)) return 'blunder';
  if (winChanceLoss >= 12 || (lossCp >= 150 && winChanceLoss >= 4)) return 'mistake';
  if (winChanceLoss >= 5 || (lossCp >= 65 && winChanceLoss >= 2)) return 'inaccuracy';
  if (lossCp <= 35 && winChanceLoss < 3.5) return 'excellent';
  return 'good';
}
