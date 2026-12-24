import type { Color, PieceSymbol, Square } from 'chess.js';
import type { Score } from '../engine/types';
import { gradeLabel, mateWinner } from './grades';
import type { Grade, Locale, MoveLoss } from './grades';
import type { TacticalMotif, VariationMove, VariationTactics, VerifiedVariation } from './tactics';

export type CoachObservation = TacticalMotif
  | { kind: 'pieceSacrifice'; piece: PieceSymbol; square: Square }
  | { kind: 'pieceLoss'; centipawns: number }
  | { kind: 'mateThreat'; moves: number; againstMover: boolean }
  | { kind: 'missedTactic'; mate: boolean }
  | { kind: 'assessment'; grade: Grade; chanceLoss: number };

export interface CoachLine {
  kind: 'played' | 'best';
  moves: VariationMove[];
}

export interface CoachReport {
  observations: CoachObservation[];
  lines: CoachLine[];
}

export interface CoachInput {
  mover: Color;
  grade: Grade;
  loss: MoveLoss;
  bestScore: Score;
  playedScore: Score;
  played: VerifiedVariation | null;
  best: VerifiedVariation | null;
  playedTactics: VariationTactics;
  bestTactics: VariationTactics;
  sacrificeQualified: boolean;
}

export interface MoveCoach {
  explain(input: CoachInput): CoachReport;
}

export const ruleBasedCoach: MoveCoach = {
  explain({ mover, grade, loss, bestScore, playedScore, played, best, playedTactics,
    bestTactics, sacrificeQualified }) {
    const observations: CoachObservation[] = [];
    const lines: CoachLine[] = [];
    if (played) lines.push({ kind: 'played', moves: played.moves });
    if (best && best.moves[0].uci !== played?.moves[0].uci) {
      lines.push({ kind: 'best', moves: best.moves });
    }
    if (grade === 'miss') {
      const mate = mateWinner(bestScore) === mover && mateWinner(playedScore) !== mover;
      observations.push({ kind: 'missedTactic', mate });
      if (best && !mate) observations.push(...bestTactics.motifs.slice(0, 2));
    }
    if ('mate' in playedScore) {
      observations.push({
        kind: 'mateThreat',
        moves: played?.details[0].san.endsWith('#') ? 0 : Math.abs(playedScore.mate),
        againstMover: mateWinner(playedScore) !== mover,
      });
    }
    if (sacrificeQualified && playedTactics.sacrificed) {
      observations.push({ kind: 'pieceSacrifice', ...playedTactics.sacrificed });
    } else if (playedTactics.lostMaterial >= 180 && loss.winChanceLoss >= 5) {
      observations.push({ kind: 'pieceLoss', centipawns: playedTactics.lostMaterial });
    }
    if (grade !== 'miss') observations.push(...playedTactics.motifs.slice(0, 3));
    if (!observations.length) {
      observations.push({ kind: 'assessment', grade, chanceLoss: loss.winChanceLoss });
    }
    return { observations, lines };
  },
};

const PIECE_NAMES: Record<PieceSymbol, Record<Locale, string>> = {
  p: { en: 'pawn', ko: '폰' }, n: { en: 'knight', ko: '나이트' }, b: { en: 'bishop', ko: '비숍' },
  r: { en: 'rook', ko: '룩' }, q: { en: 'queen', ko: '퀸' }, k: { en: 'king', ko: '킹' },
};

export function coachText(observation: CoachObservation, locale: Locale): string {
  const korean = locale === 'ko';
  switch (observation.kind) {
    case 'fork': {
      const targets = observation.targets.join(', ');
      return korean
        ? `${observation.from}의 기물이 ${targets} 칸을 동시에 공격합니다.`
        : `The piece on ${observation.from} forks targets on ${targets}.`;
    }
    case 'pin':
      return korean
        ? `${observation.from}의 기물이 ${observation.back}의 더 중요한 기물을 겨냥해 ${observation.front}의 기물을 핀에 걸었습니다.`
        : `Pressure from ${observation.from} pins the piece on ${observation.front} against the more valuable piece on ${observation.back}.`;
    case 'skewer':
      return korean
        ? `${observation.from}에서 스큐어를 걸어 ${observation.front}의 기물이 물러나면 ${observation.back}의 기물이 노출됩니다.`
        : `The skewer from ${observation.from} exposes the piece on ${observation.back} if the piece on ${observation.front} moves.`;
    case 'discoveredAttack':
      return korean
        ? `이 수가 공격선을 열어 ${observation.from}의 기물이 ${observation.target}을 공격합니다.`
        : `This move uncovers an attack from ${observation.from} on ${observation.target}.`;
    case 'doubleCheck':
      return korean ? '두 기물이 동시에 체크를 겁니다.' : 'Two pieces give check at once.';
    case 'pieceSacrifice': {
      const piece = PIECE_NAMES[observation.piece][locale];
      return korean
        ? `엔진 수순에서 ${observation.square}의 ${piece} 기물을 내주고도 유리한 평가를 유지합니다.`
        : `The engine line gives up the ${piece} on ${observation.square} and still keeps the advantage.`;
    }
    case 'pieceLoss': {
      const pawns = (observation.centipawns / 100).toFixed(1);
      return korean
        ? `엔진 수순에서 기물 가치의 균형이 폰 ${pawns}개만큼 상대 쪽으로 기웁니다.`
        : `In the engine line, the material balance swings toward the opponent by about ${pawns} pawns.`;
    }
    case 'mateThreat':
      if (observation.moves === 0) return korean ? '체크메이트입니다.' : 'Checkmate.';
      if (observation.againstMover) return korean
        ? `상대에게 ${observation.moves}수 강제 메이트가 생깁니다.`
        : `The opponent has a forced mate in ${observation.moves}.`;
      return korean
        ? `엔진이 ${observation.moves}수 강제 메이트를 찾았습니다.`
        : `The engine finds a forced mate in ${observation.moves}.`;
    case 'missedTactic':
      if (observation.mate) return korean
        ? '엔진이 최선 수순에서 찾은 강제 메이트 기회를 놓쳤습니다.'
        : 'This move misses the forced mate in the engine’s best line.';
      return korean
        ? '엔진 최선 수순에서 더 강한 전술을 찾을 수 있습니다.'
        : 'The engine’s best line finds a stronger tactical opportunity.';
    case 'assessment': {
      const grade = gradeLabel(observation.grade, locale);
      if (observation.grade === 'book') return korean
        ? '알려진 오프닝 수순입니다.'
        : 'This move follows a documented opening line.';
      const loss = observation.chanceLoss.toFixed(1);
      return korean
        ? `${grade} · 최선수 대비 예상 득점률 하락 ${loss}%p`
        : `${grade} · Gives up ${loss} percentage points of expected score.`;
    }
  }
}
