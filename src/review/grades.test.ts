import { describe, expect, it } from 'vitest';
import { classifyMove, moveAccuracy, moveLoss, scoreCp, winChance } from './grades';
import type { Grade, GradeEvidence } from './grades';

const baseline: GradeEvidence = {
  isBest: false, isBook: false, isSacrifice: false, hasMissedTactic: false,
  bestChance: 55, playedChance: 55, secondLoss: null, lossCp: 0, winChanceLoss: 0,
  bestMates: false, playedMates: false, bestGetsMated: false, playedGetsMated: false,
};

describe('move classification', () => {
  it.each<[Grade, Partial<GradeEvidence>]>([
    ['book', { isBook: true, isBest: true }],
    ['brilliant', { isBest: true, isSacrifice: true, secondLoss: { lossCp: 115, winChanceLoss: 10 } }],
    ['great', { isBest: true, secondLoss: { lossCp: 75, winChanceLoss: 7.5 } }],
    ['best', { isBest: true }],
    ['excellent', { lossCp: 30, winChanceLoss: 3 }],
    ['good', { lossCp: 35, winChanceLoss: 4 }],
    ['inaccuracy', { lossCp: 48, winChanceLoss: 5 }],
    ['mistake', { lossCp: 110, winChanceLoss: 12 }],
    ['blunder', { lossCp: 250, winChanceLoss: 24 }],
    ['miss', { bestMates: true, playedMates: false, winChanceLoss: 13 }],
  ])('assigns %s', (grade, evidence) => {
    expect(classifyMove({ ...baseline, ...evidence })).toBe(grade);
  });

  it('withholds Brilliant when the sacrificed material lacks evaluation support', () => {
    expect(classifyMove({
      ...baseline, isSacrifice: true, bestChance: 69, playedChance: 49,
      lossCp: 190, winChanceLoss: 20, secondLoss: { lossCp: 100, winChanceLoss: 9 },
    })).toBe('mistake');
    expect(classifyMove({ ...baseline, isSacrifice: true, isBest: true })).toBe('best');
  });

  it('flags a lost tactical advantage backed by a concrete motif', () => {
    expect(classifyMove({
      ...baseline, hasMissedTactic: true, bestChance: 69, playedChance: 51,
      lossCp: 145, winChanceLoss: 18,
    })).toBe('miss');
  });

  it('requires a book move to keep a comparable position', () => {
    expect(classifyMove({
      ...baseline, isBook: true, lossCp: 120, winChanceLoss: 12,
    })).toBe('mistake');
  });
});

describe('win chance and accuracy', () => {
  it('mirrors White evaluations for the moving side', () => {
    const whiteLoss = moveLoss({ cp: 200 }, { cp: 0 }, 'w');
    expect(whiteLoss.lossCp).toBe(200);
    expect(whiteLoss.winChanceLoss).toBeCloseTo(23.10585786);
    expect(moveLoss({ cp: -200 }, { cp: 0 }, 'b')).toEqual(whiteLoss);
    expect(moveLoss({ cp: -10 }, { cp: -50 }, 'b')).toEqual({ lossCp: 0, winChanceLoss: 0 });
  });

  it('preserves terminal winner and values any retained forced mate equally', () => {
    expect(winChance({ mate: 0, winner: 'b' }, 'b')).toBe(100);
    expect(scoreCp({ mate: 0, winner: 'b' })).toBe(-1500);
    expect(winChance({ mate: 2 }, 'b')).toBe(0);
    expect(moveLoss({ mate: 1 }, { mate: 3 }, 'w')).toEqual({ lossCp: 0, winChanceLoss: 0 });
    expect(moveLoss({ mate: 1 }, { cp: 0 }, 'w')).toEqual({ lossCp: 1500, winChanceLoss: 50 });
  });

  it('maps chance loss to a bounded accuracy score', () => {
    expect(moveAccuracy(0)).toBe(100);
    expect(moveAccuracy(24)).toBeCloseTo(36.78794412);
    expect(moveAccuracy(50)).toBeLessThan(moveAccuracy(24));
    expect(moveAccuracy(-1)).toBe(100);
  });
});
