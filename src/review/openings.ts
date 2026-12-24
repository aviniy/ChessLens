import { DEFAULT_POSITION } from 'chess.js';
import openingUrl from './openings.tsv?url';

export interface Opening {
  eco: string;
  name: string;
  ply: number;
}

interface OpeningMove {
  uci: string;
  fenAfter: string;
}

export interface OpeningBook {
  names: ReadonlyMap<string, Opening>;
  prefixes: ReadonlySet<string>;
}

function positionKey(fen: string) {
  return fen.split(' ').slice(0, 4).join(' ');
}

export function parseOpeningBook(text: string): OpeningBook {
  const names = new Map<string, Opening>();
  const prefixes = new Set<string>();
  const [header, ...rows] = text.trim().split(/\r?\n/);
  if (header !== 'eco\tname\tuci\tepd' || !rows.length) throw new Error('invalid-opening-data');

  for (const row of rows) {
    const [eco, name, path, position] = row.split('\t');
    if (!eco || !name || !path || !position) throw new Error('invalid-opening-data');
    const moves = path.split(' ');
    const ply = moves.length;
    const current = names.get(position);
    if (!current || ply < current.ply) names.set(position, { eco, name, ply });

    let prefix = '';
    for (const move of moves) {
      prefix = prefix ? `${prefix} ${move}` : move;
      prefixes.add(prefix);
    }
  }
  return { names, prefixes };
}

let openingRequest: Promise<OpeningBook> | undefined;

export function loadOpeningBook() {
  openingRequest ??= fetch(openingUrl)
    .then((response) => {
      if (!response.ok) throw new Error('opening-download-failed');
      return response.text();
    })
    .then(parseOpeningBook)
    .catch((error: unknown) => {
      openingRequest = undefined;
      throw error;
    });
  return openingRequest;
}

const startingKey = positionKey(DEFAULT_POSITION);

export function identifyOpening(initialFen: string, moves: readonly OpeningMove[], book?: OpeningBook) {
  let opening: Opening | null = null;
  let bookPlies = 0;
  if (!book || positionKey(initialFen) !== startingKey || moves.length === 0) return { opening, bookPlies };

  const { names, prefixes } = book;
  let prefix = '';

  for (const [index, move] of moves.entries()) {
    if (bookPlies === index) {
      prefix = prefix ? `${prefix} ${move.uci}` : move.uci;
      if (prefixes.has(prefix)) bookPlies += 1;
    }
    const match = names.get(positionKey(move.fenAfter));
    if (match && (opening === null || match.ply >= opening.ply)) opening = match;
  }
  return { opening, bookPlies };
}
