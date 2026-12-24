import { Chess } from 'chess.js';
import type { Color, Move, PieceSymbol, Square } from 'chess.js';
import { replayUci } from '../game/game';

export interface VariationMove {
  uci: string;
  san: string;
}

export interface VerifiedVariation {
  moves: VariationMove[];
  details: Move[];
}

const MAX_LINE_PLIES = 8;

export function verifyVariation(fen: string, uciMoves: readonly string[]): VerifiedVariation | null {
  if (uciMoves.length === 0) return null;
  const details = replayUci(fen, uciMoves.slice(0, MAX_LINE_PLIES));
  return details ? {
    details,
    moves: details.map((move) => ({ uci: move.lan, san: move.san })),
  } : null;
}

export const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100, n: 320, b: 330, r: 500, q: 900, k: 0,
};

export type TacticalMotif =
  | { kind: 'fork'; from: Square; targets: Square[] }
  | { kind: 'pin' | 'skewer'; from: Square; front: Square; back: Square }
  | { kind: 'discoveredAttack'; from: Square; target: Square }
  | { kind: 'doubleCheck' };

interface BoardPiece {
  square: Square;
  type: PieceSymbol;
  color: Color;
}

function boardPieces(board: Chess): BoardPiece[] {
  return board.board().flat().filter((piece): piece is BoardPiece => piece !== null);
}

export function materialBalance(board: Chess, color: Color): number {
  return boardPieces(board).reduce((balance, piece) => (
    balance + (piece.color === color ? 1 : -1) * PIECE_VALUES[piece.type]
  ), 0);
}

const DIAGONALS = [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const;
const ORTHOGONALS = [[-1, 0], [0, -1], [0, 1], [1, 0]] as const;

function rayPairs(board: Chess, origin: Square, type: PieceSymbol) {
  const directions = type === 'b' ? DIAGONALS : type === 'r' ? ORTHOGONALS
    : type === 'q' ? [...DIAGONALS, ...ORTHOGONALS] : [];
  const originFile = origin.charCodeAt(0);
  const originRank = Number(origin[1]);
  const pairs: [BoardPiece, BoardPiece][] = [];

  for (const [fileStep, rankStep] of directions) {
    const occupied: BoardPiece[] = [];
    for (let file = originFile + fileStep, rank = originRank + rankStep;
      file >= 97 && file <= 104 && rank >= 1 && rank <= 8;
      file += fileStep, rank += rankStep) {
      const square = `${String.fromCharCode(file)}${rank}` as Square;
      const piece = board.get(square);
      if (piece) occupied.push({ ...piece, square });
      if (occupied.length === 2) {
        pairs.push([occupied[0], occupied[1]]);
        break;
      }
    }
  }
  return pairs;
}

function isSlider(piece: BoardPiece) {
  return piece.type === 'b' || piece.type === 'r' || piece.type === 'q';
}

function rankPiece(piece: BoardPiece) {
  return piece.type === 'k' ? 10_000 : PIECE_VALUES[piece.type];
}

function previousSliderSquare(slider: BoardPiece, move: Move): Square | null {
  if (slider.square === move.to) return move.promotion ? null : move.from;
  const rank = move.to[1];
  if (move.isKingsideCastle() && slider.square === `f${rank}`) return `h${rank}` as Square;
  if (move.isQueensideCastle() && slider.square === `d${rank}`) return `a${rank}` as Square;
  return slider.square;
}

function lineMotifs(line: VerifiedVariation): TacticalMotif[] {
  const [move] = line.details;
  const before = new Chess(move.before);
  const after = new Chess(move.after);
  const opponent = after.turn();
  const targets = boardPieces(after).filter((piece) => piece.color === opponent);
  const ourSliders = boardPieces(after).filter((piece) => piece.color === move.color && isSlider(piece));
  const movedType = move.promotion ?? move.piece;
  const motifs: TacticalMotif[] = [];
  const king = targets.find((piece) => piece.type === 'k');
  if (king && after.attackers(king.square, move.color).length >= 2) motifs.push({ kind: 'doubleCheck' });

  const forkTargets = targets.filter((target) => target.type !== 'p'
    && after.attackers(target.square, move.color).includes(move.to)
    && (target.type === 'k' || rankPiece(target) > PIECE_VALUES[movedType]
      || !after.isAttacked(target.square, opponent)));
  if (forkTargets.length >= 2 && forkTargets.some((target) =>
    !before.attackers(target.square, move.color).includes(move.from))) {
    motifs.push({ kind: 'fork', from: move.to, targets: forkTargets.map((target) => target.square) });
  }

  for (const slider of ourSliders) {
    const previousSquare = previousSliderSquare(slider, move);
    const oldRays = previousSquare === null ? [] : rayPairs(before, previousSquare, slider.type);
    for (const [front, back] of rayPairs(after, slider.square, slider.type)) {
      if (front.color !== opponent || back.color !== opponent) continue;
      if (oldRays.some(([oldFront, oldBack]) => (
        oldFront.square === front.square && oldBack.square === back.square
      ))) continue;

      if (rankPiece(front) < rankPiece(back)) {
        motifs.push({ kind: 'pin', from: slider.square, front: front.square, back: back.square });
      } else if (rankPiece(front) > rankPiece(back) && front.type === 'k' && back.type !== 'p') {
        motifs.push({ kind: 'skewer', from: slider.square, front: front.square, back: back.square });
      } else if (rankPiece(front) > rankPiece(back) && line.details[1]?.from === front.square
        && line.details[2]?.from === slider.square && line.details[2].to === back.square
        && line.details[2].captured) {
        motifs.push({ kind: 'skewer', from: slider.square, front: front.square, back: back.square });
      }
    }
    if (slider.square !== previousSquare) continue;
    for (const [front, back] of oldRays) {
      if (front.square !== move.from || back.color !== opponent || back.type === 'p') continue;
      if (after.attackers(back.square, move.color).includes(slider.square)) {
        motifs.push({ kind: 'discoveredAttack', from: slider.square, target: back.square });
      }
    }
  }
  return motifs;
}

export interface VariationTactics {
  motifs: TacticalMotif[];
  sacrificed: { piece: PieceSymbol; square: Square } | null;
  lostMaterial: number;
}

export function inspectVariation(line: VerifiedVariation | null): VariationTactics {
  if (!line) return { motifs: [], sacrificed: null, lostMaterial: 0 };
  const [first, reply] = line.details;
  const prior = materialBalance(new Chess(first.before), first.color);
  const final = line.details.slice(0, 7).at(-1) ?? first;
  const lostMaterial = Math.max(0, prior - materialBalance(new Chess(final.after), first.color));
  const sacrificed = reply?.captured && reply.captured !== 'p' && reply.to === first.to
    && lostMaterial >= 180 ? { piece: reply.captured, square: reply.to } : null;
  return { motifs: lineMotifs(line), sacrificed, lostMaterial };
}
