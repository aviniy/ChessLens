import { Chess, DEFAULT_POSITION } from 'chess.js';
import type { Color } from 'chess.js';
import type { EngineLine, PositionAnalysis, Score } from '../engine/types';
import { ruleBasedCoach } from './coach';
import type { CoachReport, MoveCoach } from './coach';
import { GRADES, classifyMove, mateWinner, moveAccuracy, moveLoss, scoreCp, winChance } from './grades';
import type { Grade, Locale } from './grades';
import { identifyOpening } from './openings';
import type { Opening, OpeningBook } from './openings';
import { PIECE_VALUES, inspectVariation, verifyVariation } from './tactics';

export { GRADE_SYMBOLS, GRADES, gradeLabel, scoreCp, winChance } from './grades';
export { coachText, ruleBasedCoach } from './coach';
export type { CoachInput, CoachLine, CoachObservation, CoachReport, MoveCoach } from './coach';
export type { Grade, Locale } from './grades';
export { loadOpeningBook } from './openings';
export type { Opening, OpeningBook } from './openings';

export type Phase = 'opening' | 'middlegame' | 'endgame';
export const PHASES: Phase[] = ['opening', 'middlegame', 'endgame'];
const PHASE_LABELS: Record<Phase, Record<Locale, string>> = {
  opening: { en: 'Opening', ko: '오프닝' },
  middlegame: { en: 'Middlegame', ko: '미들게임' },
  endgame: { en: 'Endgame', ko: '엔드게임' },
};

export function phaseLabel(phase: Phase, locale: Locale) {
  return PHASE_LABELS[phase][locale];
}

export interface ReviewGameInput {
  initialFen: string;
  moves: readonly ReviewMoveInput[];
}

export interface ReviewMoveInput {
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  color: Color;
}

export interface MoveReview {
  index: number;
  san: string;
  color: Color;
  grade: Grade;
  lossCp: number;
  winChanceLoss: number;
  bestChance: number;
  playedChance: number;
  beforeCp: number;
  afterCp: number;
  bestMove: string | null;
  phase: Phase;
  accuracy: number;
  coach: CoachReport;
}

export interface PhaseStats {
  accuracy: number | null;
  averageCentipawnLoss: number | null;
  moveCount: number;
}

export interface PlayerStats extends PhaseStats {
  counts: Record<Grade, number>;
  phases: Record<Phase, PhaseStats>;
}

export interface GraphPoint {
  ply: number;
  score: Score | null;
  cp: number | null;
}

export interface GameReview {
  moves: (MoveReview | null)[];
  players: Record<Color, PlayerStats>;
  opening: Opening | null;
  turningPoints: MoveReview[];
  graph: GraphPoint[];
  majorMistakes: MoveReview[];
}

function firstLine(position?: PositionAnalysis | null): EngineLine | undefined {
  return position?.lines.find((line) => line.multipv === 1);
}

function positionMatches(position: PositionAnalysis | null | undefined, fen: string) {
  return position?.fen === fen;
}

function reviewMove(
  move: ReviewMoveInput,
  before: PositionAnalysis,
  after: PositionAnalysis,
  index: number,
  phase: Phase,
  isBook: boolean,
  coach: MoveCoach,
): MoveReview | null {
  const best = firstLine(before);
  const following = firstLine(after);
  if (!best || !following) return null;

  const { color, fenBefore, uci } = move;
  const bestLine = verifyVariation(fenBefore, best.pv);
  const isBest = bestLine?.moves[0].uci === uci;
  const atRoot = before.lines.find((line) => line.depth === best.depth && line.pv[0] === uci);
  const playedAtRoot = atRoot && (atRoot === best ? bestLine : verifyVariation(fenBefore, atRoot.pv));
  const playedLine = playedAtRoot || verifyVariation(fenBefore, [uci, ...following.pv]);
  if (!bestLine || !playedLine) return null;

  const playedScore = playedAtRoot && atRoot ? atRoot.score : following.score;
  const loss = moveLoss(best.score, playedScore, color);
  const bestChance = winChance(best.score, color);
  const playedChance = winChance(playedScore, color);
  const bestTactics = inspectVariation(bestLine);
  const playedTactics = isBest ? bestTactics : inspectVariation(playedLine);
  const second = before.lines.find((line) => line.multipv === 2 && line.depth === best.depth);
  const secondLoss = second && verifyVariation(fenBefore, second.pv.slice(0, 1))
    ? moveLoss(best.score, second.score, color) : null;
  const sacrificeQualified = playedTactics.sacrificed !== null && playedChance >= 55
    && loss.lossCp <= 25 && loss.winChanceLoss < 2.5;
  const hasMissedTactic = !isBest && bestTactics.motifs.some((motif) =>
    !playedTactics.motifs.some((played) => played.kind === motif.kind));
  const rival = color === 'w' ? 'b' : 'w';
  const grade = classifyMove({
    ...loss, isBest, isBook, isSacrifice: sacrificeQualified, hasMissedTactic,
    bestChance, playedChance, secondLoss,
    bestMates: mateWinner(best.score) === color,
    playedMates: mateWinner(playedScore) === color,
    bestGetsMated: mateWinner(best.score) === rival,
    playedGetsMated: mateWinner(playedScore) === rival,
  });

  return {
    index, san: move.san, color, grade, ...loss, phase, bestChance, playedChance,
    beforeCp: scoreCp(best.score), afterCp: scoreCp(following.score),
    bestMove: bestLine.moves[0].uci,
    accuracy: moveAccuracy(loss.winChanceLoss),
    coach: coach.explain({
      mover: color, grade, loss, bestScore: best.score, playedScore, best: bestLine, played: playedLine,
      bestTactics, playedTactics, sacrificeQualified,
    }),
  };
}

function phasesFor(game: ReviewGameInput, bookPlies: number): Phase[] {
  const standardStart = game.initialFen.split(' ').slice(0, 4).join(' ')
    === DEFAULT_POSITION.split(' ').slice(0, 4).join(' ');
  let reachedEndgame = false;
  return game.moves.map((move, index) => {
    const board = new Chess(move.fenBefore).board();
    let nonPawnMaterial = 0;
    let queens = 0;
    for (const piece of board.flat()) {
      if (!piece || piece.type === 'p') continue;
      nonPawnMaterial += PIECE_VALUES[piece.type];
      if (piece.type === 'q') queens += 1;
    }
    reachedEndgame ||= nonPawnMaterial <= 2600 || (queens === 0 && nonPawnMaterial <= 3600);
    if (reachedEndgame) return 'endgame';
    if (standardStart && (index < 20 || index < bookPlies)) return 'opening';
    return 'middlegame';
  });
}

interface MoveResult {
  before: PositionAnalysis;
  after: PositionAnalysis;
  review: MoveReview | null;
}

interface PreparedReview {
  opening: Opening | null;
  openingBook?: OpeningBook;
  bookPlies: number;
  phases: Phase[];
  results: (MoveResult | undefined)[];
}

const prepared = new WeakMap<ReviewGameInput, PreparedReview>();

function prepareGame(game: ReviewGameInput, openingBook?: OpeningBook): PreparedReview {
  const existing = prepared.get(game);
  if (existing && existing.openingBook === openingBook) return existing;
  const { opening, bookPlies } = identifyOpening(game.initialFen, game.moves, openingBook);
  const value: PreparedReview = { opening, openingBook, bookPlies, phases: phasesFor(game, bookPlies), results: [] };
  prepared.set(game, value);
  return value;
}

function phaseStats(moves: readonly MoveReview[]): PhaseStats {
  const moveCount = moves.length;
  if (!moveCount) return { moveCount, accuracy: null, averageCentipawnLoss: null };
  return {
    moveCount,
    accuracy: moves.reduce((sum, move) => sum + move.accuracy, 0) / moveCount,
    averageCentipawnLoss: moves.reduce((sum, move) => sum + move.lossCp, 0) / moveCount,
  };
}

function playerStats(moves: readonly MoveReview[]): PlayerStats {
  const counts = Object.fromEntries(GRADES.map((grade) => [grade, 0])) as Record<Grade, number>;
  for (const move of moves) counts[move.grade] += 1;
  return {
    ...phaseStats(moves),
    counts,
    phases: {
      opening: phaseStats(moves.filter((move) => move.phase === 'opening')),
      middlegame: phaseStats(moves.filter((move) => move.phase === 'middlegame')),
      endgame: phaseStats(moves.filter((move) => move.phase === 'endgame')),
    },
  };
}

export function reviewGame(
  game: ReviewGameInput,
  positions: readonly (PositionAnalysis | null | undefined)[],
  { coach = ruleBasedCoach, openingBook }: { coach?: MoveCoach; openingBook?: OpeningBook } = {},
): GameReview {
  const { opening, bookPlies, phases, results } = prepareGame(game, openingBook);
  const moves = game.moves.map((move, index) => {
    const before = positions[index];
    const after = positions[index + 1];
    if (!before || !positionMatches(before, move.fenBefore)
      || !after || !positionMatches(after, move.fenAfter)) return null;

    const previous = results[index];
    if (coach === ruleBasedCoach && previous?.before === before && previous.after === after) {
      return previous.review;
    }
    const review = reviewMove(move, before, after, index, phases[index], index < bookPlies, coach);
    if (coach === ruleBasedCoach) results[index] = { before, after, review };
    return review;
  });
  const graph = [game.initialFen, ...game.moves.map((move) => move.fenAfter)].map((fen, ply) => {
    const analysis = positions[ply];
    const score = positionMatches(analysis, fen) ? firstLine(analysis)?.score ?? null : null;
    return { ply, score, cp: score === null ? null : scoreCp(score) };
  });
  const reviewed = moves.filter((move): move is MoveReview => move !== null);
  const ranked = [...reviewed].sort((a, b) => b.winChanceLoss - a.winChanceLoss || b.lossCp - a.lossCp);
  return {
    moves, opening, graph,
    players: {
      w: playerStats(reviewed.filter((move) => move.color === 'w')),
      b: playerStats(reviewed.filter((move) => move.color === 'b')),
    },
    majorMistakes: ranked.filter(({ grade }) => grade === 'mistake' || grade === 'blunder' || grade === 'miss'),
    turningPoints: ranked.filter((move) => move.winChanceLoss >= 12
      || (move.beforeCp * move.afterCp < 0 && move.winChanceLoss >= 8)).slice(0, 6),
  };
}
