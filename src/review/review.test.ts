import { Chess, DEFAULT_POSITION } from 'chess.js';
import { describe, expect, it } from 'vitest';
import type { EngineLine, PositionAnalysis, Score } from '../engine/types';
import { reviewGame } from './index';
import type { ReviewGameInput } from './index';
import { identifyOpening, parseOpeningBook } from './openings';
import openingData from './openings.tsv?raw';
import { inspectVariation, verifyVariation } from './tactics';

const openingBook = parseOpeningBook(openingData);

function game(initialFen: string, ...sanMoves: string[]): ReviewGameInput {
  const board = new Chess(initialFen);
  const moves = sanMoves.map((san) => {
    const move = board.move(san);
    return { san: move.san, color: move.color, uci: move.lan, fenBefore: move.before, fenAfter: move.after };
  });
  return { initialFen, moves };
}

function line(score: Score, pv: string[], multipv = 1): EngineLine {
  return { score, pv, multipv, depth: 12 };
}

function position(fen: string, ...lines: EngineLine[]): PositionAnalysis {
  return { fen, lines, depth: 12, bestMove: lines[0]?.pv[0] ?? null };
}

describe('game review', () => {
  it('aggregates evaluated moves and leaves unsearched graph values empty', () => {
    const played = game(DEFAULT_POSITION, 'e4', 'e5', 'Nf3', 'Nc6', 'Bb5');
    const initial = position(played.initialFen, line({ cp: 30 }, ['e2e4', 'e7e5']));
    const after = position(played.moves[0].fenAfter, line({ cp: 22 }, ['e7e5', 'g1f3']));
    expect(reviewGame(played, [initial, after]).opening).toBeNull();
    const report = reviewGame(played, [initial, after], { openingBook });
    expect(report.moves[0]).toMatchObject({ grade: 'book', bestMove: 'e2e4', accuracy: 100, phase: 'opening' });
    expect(report.moves.slice(1)).toEqual([null, null, null, null]);
    expect(report.players.w).toMatchObject({ accuracy: 100, averageCentipawnLoss: 0, moveCount: 1 });
    expect(report.players.b.accuracy).toBeNull();
    expect(report.graph.map((point) => point.cp)).toEqual([30, 22, null, null, null, null]);
    expect(report.opening?.name).toContain('Ruy Lopez');
  });

  it('uses a verified same-depth MultiPV entry for the played move', () => {
    const setup = new Chess();
    setup.move('e4');
    const played = game(setup.fen(), 'c5');
    const initial = position(played.initialFen,
      line({ cp: -5 }, ['e7e5']), line({ cp: 75 }, ['c7c5'], 2));
    const after = position(played.moves[0].fenAfter, line({ cp: 340 }, ['d2d4']));
    const report = reviewGame(played, [initial, after]);
    expect(report.moves[0]).toMatchObject({ grade: 'inaccuracy', lossCp: 80, beforeCp: -5, afterCp: 340 });
    expect(report.players.b.averageCentipawnLoss).toBe(80);
    expect(report.players.b.phases.middlegame.moveCount).toBe(1);
  });

  it('uses the verified continuation of the played position when a root candidate is invalid', () => {
    const setup = new Chess();
    setup.move('e4');
    const played = game(setup.fen(), 'c5');
    const initial = position(played.initialFen,
      line({ cp: 0 }, ['e7e5']), line({ cp: 30 }, ['c7c5', 'e2e4'], 2));
    const after = position(played.moves[0].fenAfter, line({ cp: 380 }, ['d2d4']));
    const report = reviewGame(played, [initial, after]);
    expect(report.moves[0]).toMatchObject({ grade: 'blunder', lossCp: 380 });
    expect(report.moves[0]?.coach.lines[0].moves.map(({ san }) => san)).toEqual(['c5', 'd4']);
    expect(report.turningPoints[0]?.index).toBe(0);
    expect(report.majorMistakes[0]?.index).toBe(0);
  });

  it('reports the last move with a terminal engine score', () => {
    const played = game('7k/5Q2/6K1/8/8/8/8/8 w - - 0 1', 'Qf8#');
    const initial = position(played.initialFen, line({ mate: 1 }, ['f7f8']));
    const after = position(played.moves[0].fenAfter, line({ mate: 0, winner: 'w' }, []));
    const report = reviewGame(played, [initial, after]);
    expect(report.moves[0]).toMatchObject({ grade: 'best', phase: 'endgame' });
    expect(report.moves[0]?.coach.observations).toContainEqual({
      kind: 'mateThreat', moves: 0, againstMover: false,
    });
  });

  it('recognizes a named transposition and does not report later repetitions as book', () => {
    const played = game(DEFAULT_POSITION, 'Nf3', 'd5', 'd4', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6');
    const opening = identifyOpening(played.initialFen, played.moves, openingBook);
    expect(opening.opening?.name.length).toBeGreaterThan(0);
    expect(opening.bookPlies).toBe(4);
  });
});

describe('verified tactical lines', () => {
  it('rejects illegal moves and detects discovered double check', () => {
    expect(verifyVariation(DEFAULT_POSITION, ['e2e5'])).toBeNull();
    expect(verifyVariation(DEFAULT_POSITION, ['e2e4q'])).toBeNull();
    const variation = verifyVariation('4k3/8/8/8/8/8/4B3/4R1K1 w - - 0 1', ['e2b5', 'e8f8']);
    expect(variation?.moves[0].san).toBe('Bb5+');
    expect(inspectVariation(variation).motifs).toEqual([
      { kind: 'doubleCheck' }, { kind: 'discoveredAttack', from: 'e1', target: 'e8' },
    ]);
  });

  it('recognizes a material concession when the engine reply takes the moved piece', () => {
    const variation = verifyVariation('4k3/8/8/3N4/8/8/8/R3K3 w - - 0 1', ['d5e7', 'e8e7']);
    expect(inspectVariation(variation)).toMatchObject({
      sacrificed: { piece: 'n', square: 'e7' }, lostMaterial: 320,
    });
  });

  it('identifies a fork against two targets', () => {
    const variation = verifyVariation('8/4k3/7r/8/3N4/8/8/4K3 w - - 0 1', ['d4f5']);
    expect(inspectVariation(variation).motifs).toContainEqual({
      kind: 'fork', from: 'f5', targets: ['e7', 'h6'],
    });
  });

  it('distinguishes a pin from a skewer', () => {
    const pin = verifyVariation('4k3/4n3/8/8/8/8/8/R5K1 w - - 0 1', ['a1e1']);
    expect(inspectVariation(pin).motifs).toContainEqual({
      kind: 'pin', from: 'e1', front: 'e7', back: 'e8',
    });
    const skewer = verifyVariation('4r3/8/4k3/8/8/8/8/R5K1 w - - 0 1', ['a1e1', 'e6f6', 'e1e8']);
    expect(inspectVariation(skewer).motifs).toContainEqual({
      kind: 'skewer', from: 'e1', front: 'e6', back: 'e8',
    });
  });
});
