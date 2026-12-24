import { writeFile } from 'node:fs/promises';
import { Chess } from 'chess.js';

const revision = '48a8c0e733facfdc9a3723fe882e51ec28014074';
const upstream = `https://raw.githubusercontent.com/lichess-org/chess-openings/${revision}`;
const files = await Promise.all([...'abcde'].map(async (volume) => {
  const response = await fetch(`${upstream}/${volume}.tsv`);
  if (!response.ok) throw new Error(`ECO volume ${volume}: HTTP ${response.status}`);
  return response.text();
}));

const rows = [];
for (const file of files) {
  for (const row of file.trim().split(/\r?\n/).slice(1)) {
    const [eco, name, pgn] = row.split('\t');
    const chess = new Chess();
    chess.loadPgn(pgn);
    const moves = chess.history({ verbose: true }).map((move) => move.lan).join(' ');
    const fen = chess.fen().split(' ').slice(0, 4).join(' ');
    rows.push([eco, name, moves, fen].join('\t'));
  }
}

const path = new URL('../src/review/openings.tsv', import.meta.url);
await writeFile(path, `eco\tname\tuci\tepd\n${rows.join('\n')}\n`);
console.log(`Wrote ${rows.length} openings from ${revision}.`);
