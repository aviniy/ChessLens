import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = join(root, 'dist', 'source')
const packageVersion = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
if (packageVersion.dependencies['@lichess-org/chessground'] !== '10.5.0' || packageVersion.devDependencies.stockfish !== '19.0.2') {
  throw new Error('Update the corresponding-source revisions when upgrading Chessground or Stockfish.')
}

const tempRoot = resolve(tmpdir())
const staging = await mkdtemp(join(tempRoot, 'chesslens-source-'))
const project = join(staging, 'ChessLens')
const entries = [
  '.github', '.gitignore', 'docs', 'e2e', 'index.html', 'LICENSE', 'package-lock.json',
  'package.json', 'playwright.config.ts', 'public', 'README.md', 'scripts', 'src',
  'THIRD-PARTY-NOTICES.md', 'tsconfig.json', 'vite.config.ts',
]

async function download(url, destination, digest) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) })
  if (!response.ok) throw new Error(`Could not download ${url} (HTTP ${response.status}).`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (digest && createHash('sha256').update(bytes).digest('hex') !== digest) {
    throw new Error(`Unexpected checksum for ${url}.`)
  }
  await writeFile(destination, bytes)
}

try {
  const vendor = join(project, 'vendor-source')
  await mkdir(vendor, { recursive: true })
  await mkdir(output, { recursive: true })
  await Promise.all(entries.map((file) => cp(join(root, file), join(project, file), {
    recursive: true,
    filter: (source) => resolve(source) !== resolve(root, 'public', 'engine'),
  })))
  await Promise.all([
    download('https://codeload.github.com/lichess-org/chessground/tar.gz/b4f605018e1043640c917e82a74b214cb58e4a05', join(vendor, 'chessground-10.5.0.tar.gz')),
    download('https://codeload.github.com/nmrugg/stockfish.js/tar.gz/6ab3d63f7fe06d609b113f1caff2eac039542843', join(vendor, 'stockfish.js-19.0.2.tar.gz')),
    download('https://tests.stockfishchess.org/api/nn/nn-61e7af4bb97d.nnue', join(vendor, 'nn-61e7af4bb97d.nnue'),
      '61e7af4bb97d51eeeb25d322916f86513b5cd3a827ce189c98c6e31946f99e5b'),
  ])
  execFileSync('tar', ['-czf', join(output, 'ChessLens-source.tar.gz'), '-C', staging, 'ChessLens'], { stdio: 'inherit' })
} finally {
  if (resolve(staging).startsWith(tempRoot + sep)) await rm(staging, { recursive: true, force: true })
}
